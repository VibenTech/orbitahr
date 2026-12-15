import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { leaveService, type LeaveViewer } from '../services/leaveService';
import { auditService } from '../services/auditService';
import { resolveWidestScope, type PermissionScope } from '../utils/permissionScope';
import { isDecidingOwnRequest } from '../utils/ownDecision';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { disallowedWriteFields, expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Field-level policy for the leave module — maps the Role Builder's catalog
   field ids (rbac.ts) to the wire keys leaveService returns/accepts. Fields the
   catalog marks sensitive (reason, document) can be excluded per-role and the
   exclusion now actually takes effect. `reason`/`document` are the whole point. */
const LEAVE_READ_MAP: Record<string, readonly string[]> = {
  type: ['type'],
  start_date: ['startDate'],
  end_date: ['endDate'],
  days: ['days'],
  reason: ['reason'],
  document: ['documentUrl'],
  status: ['status'],
};
const LEAVE_WRITE_MAP: Record<string, readonly string[]> = {
  type: ['leaveTypeId'],
  start_date: ['startDate'],
  end_date: ['endDate'],
  days: ['halfDay', 'isHalfDay'],
  reason: ['reason', 'notes'],
  document: ['documentUrl', 'attachmentUrl'],
  status: ['status'],
};
// Structural / relational keys the UI needs regardless of field restrictions.
const LEAVE_READ_ALWAYS_KEEP = [
  'id', 'employeeId', 'employeeName', 'leaveTypeId', 'color', 'isPaid', 'halfDay',
  'appliedDate', 'createdAt', 'updatedAt', 'deletedAt',
] as const;
// Keys a create/edit form always submits — never counted as a write violation.
const LEAVE_WRITE_ALWAYS_ALLOW = ['employeeId', 'leaveTypeId'] as const;

/** `granted` distinguishes "holds this action at some scope" from the read fallback to 'own'. */
async function viewerFor(req: Request, action: string): Promise<LeaveViewer & { granted: boolean }> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all', granted: true };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'leave', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own', granted: !!scope };
}

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

async function assertWriteScope(
  req: Request,
  action: string,
  targetEmployeeId: string | undefined,
): Promise<{ ok: true; scope: PermissionScope } | { ok: false; status: number; message: string }> {
  const user = req.user!;
  if (user.isSuperAdmin) return { ok: true, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'leave', action, getDb(req));
  if (!scope) return { ok: false, status: 403, message: 'Insufficient permissions' };
  if (scope === 'all') return { ok: true, scope };
  if (!targetEmployeeId || targetEmployeeId === user.employeeId) return { ok: true, scope };
  if (scope === 'team' || scope === 'department') {
    const target = await getDb(req).employee.findFirst({ where: { id: targetEmployeeId, workspaceId: user.workspaceId! }, select: { managerId: true, departmentId: true } });
    if (scope === 'team' && target?.managerId === user.employeeId) return { ok: true, scope };
    if (scope === 'department' && target?.departmentId && target.departmentId === user.departmentId) return { ok: true, scope };
  }
  return { ok: false, status: 403, message: 'Access denied: employee out of scope' };
}

export class LeaveController {
  // GET /api/leave
  async list(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const limit = firstString(req.query.limit);
      const offset = firstString(req.query.offset);
      const result = await leaveService.list(
        {
          employeeId: firstString(req.query.employeeId) ?? firstString(req.query.userId),
          status: firstString(req.query.status),
          leaveTypeId: firstString(req.query.leaveTypeId),
          limit: limit ? Number(limit) : undefined,
          offset: offset ? Number(offset) : undefined,
        },
        viewer,
        req.user!.workspaceId!,
        getDb(req),
      );
      const rule = expandFieldRule(getFieldRule(req, 'leave', 'view'), LEAVE_READ_MAP);
      res.json({
        success: true,
        data: filterFields(result.items, rule, LEAVE_READ_ALWAYS_KEEP),
        pagination: {
          total: result.total,
          limit: result.limit,
          offset: result.offset,
          returned: result.items.length,
        },
      });
    } catch (error) {
      logApiError(req, 'leave.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load leave requests')));
    }
  }

  // GET /api/leave/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const row = await leaveService.getById(req.params.id as string, viewer, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Leave request not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'leave', 'view'), LEAVE_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, LEAVE_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'leave.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load leave request')));
    }
  }

  // POST /api/leave
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const targetEmployeeId = body.employeeId as string | undefined;
      const guard = await assertWriteScope(req, 'create', targetEmployeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const writeRule = expandFieldRule(getFieldRule(req, 'leave', 'create'), LEAVE_WRITE_MAP);
      const violations = disallowedWriteFields(body, writeRule, LEAVE_WRITE_ALWAYS_ALLOW);
      if (violations.length > 0) {
        res.status(403).json(errorResponse(`Not permitted to set: ${violations.join(', ')}`));
        return;
      }
      const row = await leaveService.create(
        {
          employeeId: targetEmployeeId,
          leaveTypeId: body.leaveTypeId,
          startDate: body.startDate,
          endDate: body.endDate,
          halfDay: body.halfDay ?? body.isHalfDay,
          reason: body.reason ?? body.notes,
          documentUrl: body.documentUrl ?? body.attachmentUrl,
        },
        req.user!.employeeId ?? '',
        req.user!.workspaceId!,
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'LeaveRequest', row.id, `${row.employeeName} requested ${row.type}`)
        .catch(() => null);
      res.status(201).json({ success: true, message: 'Leave request submitted', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to submit leave request');
    }
  }

  // PATCH/PUT /api/leave/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const body = req.body ?? {};
      const isStatusChange = typeof body.status === 'string';
      const action = isStatusChange ? 'approve' : 'edit';

      const existing = await getDb(req).leaveRequest.findFirst({ where: { id, workspaceId: req.user!.workspaceId! }, select: { employeeId: true, status: true } });
      if (!existing) {
        res.status(404).json(errorResponse('Leave request not found'));
        return;
      }
      const guard = await assertWriteScope(req, action, existing.employeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      // A manager (or narrower) scope can only act while the request is still
      // awaiting the manager stage — once it's moved to HR review, only 'all'
      // scope (HR/Admin) may act. Block here so the client gets an explicit
      // 403 instead of the service's generic error.
      const targetStatus = body.status?.toLowerCase?.();
      const isDecision = targetStatus === 'approved' || targetStatus === 'rejected';
      if (isDecision && isDecidingOwnRequest(req.user!, existing.employeeId)) {
        res.status(403).json(errorResponse('You cannot approve or reject your own leave request'));
        return;
      }
      if (isStatusChange && guard.scope !== 'all' && existing.status === 'PENDING_HR' && isDecision) {
        res.status(403).json(errorResponse('This request has already moved to HR review — only HR can act on it now'));
        return;
      }

      const row = await leaveService.update(id, body, req.user!.workspaceId!, req.user!.employeeId ?? null, guard.scope, getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), isStatusChange ? 'Update' : 'Update', 'LeaveRequest', id, `${row.employeeName}'s ${row.type} request → ${row.status}`)
        .catch(() => null);
      res.json({ success: true, message: 'Leave request updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update leave request';
      res.status(message === 'Leave request not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/leave/:id/cancel
  async cancel(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await getDb(req).leaveRequest.findFirst({ where: { id, workspaceId: req.user!.workspaceId! }, select: { employeeId: true } });
      if (!existing) {
        res.status(404).json(errorResponse('Leave request not found'));
        return;
      }
      // Self-service: the requester may cancel their own leave with the same
      // `leave:create` grant they used to file it (the route already accepts
      // create OR edit). Anyone else needs `leave:edit` covering the employee.
      // Previously only `edit` was checked, so employees could never cancel.
      const isOwn = !!req.user!.employeeId && existing.employeeId === req.user!.employeeId;
      const guard = isOwn
        ? await assertWriteScope(req, 'create', existing.employeeId)
        : await assertWriteScope(req, 'edit', existing.employeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const mayEditLeave = req.user!.isSuperAdmin || !!req.userPermissions?.includes('leave:edit');
      const row = await leaveService.cancel(id, isOwn && !mayEditLeave, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Leave request cancelled', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to cancel leave request';
      res.status(message === 'Leave request not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/leave/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await getDb(req).leaveRequest.findFirst({
        where: { id, workspaceId: req.user!.workspaceId! },
        select: { employeeId: true },
      });
      if (!existing) {
        res.status(404).json(errorResponse('Leave request not found'));
        return;
      }
      const guard = await assertWriteScope(req, 'delete', existing.employeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      await leaveService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Leave request deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete leave request';
      res.status(message === 'Leave request not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/leave/bulk
  async bulk(req: Request, res: Response): Promise<void> {
    try {
      const ids = req.body?.ids;
      const action = req.body?.action;
      if (!Array.isArray(ids) || ids.length === 0 || ids.some((i: unknown) => typeof i !== 'string')) {
        res.status(400).json(errorResponse('ids must be a non-empty array of strings'));
        return;
      }
      if (!['delete', 'archive', 'restore'].includes(action)) {
        res.status(400).json(errorResponse('action must be delete, archive or restore'));
        return;
      }
      // Archiving/restoring is an edit-grade action; only a hard delete needs leave:delete.
      const viewer = await viewerFor(req, action === 'delete' ? 'delete' : 'edit');
      if (!viewer.granted) {
        res.status(403).json(errorResponse('Insufficient permissions'));
        return;
      }
      // Narrow the batch to the rows this actor's scope actually covers, so a
      // team/department-scoped role can't reach workspace-wide via /bulk.
      const permitted = await leaveService.idsInScope(ids, viewer, req.user!.workspaceId!, getDb(req));
      if (permitted.length === 0) {
        res.status(403).json(errorResponse('Access denied: no selected records are in your scope'));
        return;
      }
      const count = await leaveService.bulkAction(permitted, action, req.user!.workspaceId!, getDb(req));
      const skipped = ids.length - permitted.length;
      res.json({
        success: true,
        message: skipped > 0 ? `Bulk ${action} complete — ${skipped} out of scope and skipped` : `Bulk ${action} complete`,
        data: { count, skipped },
      });
    } catch (error) {
      logApiError(req, 'leave.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const leaveController = new LeaveController();
export default leaveController;
