import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { isDetailEdit, leaveEncashmentService, type EncashmentViewer } from '../services/leaveEncashmentService';
import { auditService } from '../services/auditService';
import { resolveWidestScope } from '../utils/permissionScope';
import { isDecidingOwnRequest } from '../utils/ownDecision';
import { hasPermission } from '../utils/hasPermission';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Read-side field-level policy for the leave-encashment module — maps the Role
   Builder's catalog field ids (rbac.ts) to the wire keys
   leaveEncashmentService returns. `rate` and `amount` are marked sensitive, so
   excluding them in a role now strips the monetary fields from the response. */
const ENCASHMENT_READ_MAP: Record<string, readonly string[]> = {
  employee: ['employeeName'],
  leave_type: ['leaveType', 'leaveTypeColor'],
  days: ['days'],
  rate: ['ratePerDay'],
  amount: ['amount'],
  status: ['status'],
};
// Structural / relational keys the UI needs regardless of field restrictions.
const ENCASHMENT_READ_ALWAYS_KEEP = [
  'id', 'employeeId', 'employeeName', 'departmentId', 'leaveTypeId', 'currencySymbol', 'notes',
  'rejectionReason', 'requestedDate', 'createdAt', 'updatedAt', 'deletedAt',
] as const;

async function viewerFor(req: Request, action: string): Promise<EncashmentViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'leave-encashment', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

/**
 * Approving or rejecting pays someone (or doesn't), so each request must be
 * inside the actor's `leave-encashment:approve` scope and belong to someone else.
 */
async function decidableIds(req: Request, ids: string[]): Promise<{ inScope: string[]; decidable: string[] }> {
  const db = getDb(req);
  const workspaceId = req.user!.workspaceId!;
  const inScope = await leaveEncashmentService.idsInScope(ids, await viewerFor(req, 'approve'), workspaceId, db);
  const rows = await db.leaveEncashment.findMany({ where: { id: { in: inScope }, workspaceId }, select: { id: true, employeeId: true } });
  return { inScope, decidable: rows.filter((r) => !isDecidingOwnRequest(req.user!, r.employeeId)).map((r) => r.id) };
}

/** Sends the refusal and returns false when the actor may not decide this request. */
async function assertCanDecide(req: Request, res: Response, id: string): Promise<boolean> {
  const { inScope, decidable } = await decidableIds(req, [id]);
  if (decidable.length > 0) return true;
  if (inScope.length > 0) res.status(403).json(errorResponse('You cannot approve or reject your own encashment request'));
  else res.status(404).json(errorResponse('Encashment request not found'));
  return false;
}

export class LeaveEncashmentController {
  // GET /api/leave-encashment
  async list(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const rows = await leaveEncashmentService.list(
        {
          employeeId: typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined,
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
        },
        viewer,
        req.user!.workspaceId!,
        getDb(req),
      );
      const rule = expandFieldRule(getFieldRule(req, 'leave-encashment', 'view'), ENCASHMENT_READ_MAP);
      res.json({ success: true, data: filterFields(rows, rule, ENCASHMENT_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'leave-encashment.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load leave encashment requests')));
    }
  }

  // GET /api/leave-encashment/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const row = await leaveEncashmentService.getById(req.params.id as string, viewer, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Encashment request not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'leave-encashment', 'view'), ENCASHMENT_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, ENCASHMENT_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'leave-encashment.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load encashment request')));
    }
  }

  // POST /api/leave-encashment
  async create(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const body = req.body ?? {};
      const db = getDb(req);

      if (body.employeeId && body.employeeId !== user.employeeId && !user.isSuperAdmin) {
        const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'leave-encashment', 'create', db);
        if (!scope || scope === 'own') {
          res.status(403).json(errorResponse('You can only create encashment requests for yourself'));
          return;
        }

        const targetEmp = await db.employee.findUnique({
          where: { id: body.employeeId },
          select: { id: true, managerId: true, departmentId: true, workspaceId: true },
        });

        if (!targetEmp || targetEmp.workspaceId !== user.workspaceId) {
          res.status(404).json(errorResponse('Target employee not found'));
          return;
        }

        if (scope === 'team' && targetEmp.managerId !== user.employeeId && targetEmp.id !== user.employeeId) {
          res.status(403).json(errorResponse('Access denied: Target employee is not in your direct team'));
          return;
        }

        if (scope === 'department' && targetEmp.departmentId !== user.departmentId && targetEmp.id !== user.employeeId) {
          res.status(403).json(errorResponse('Access denied: Target employee is not in your department'));
          return;
        }
      }

      const row = await leaveEncashmentService.create(
        {
          employeeId: body.employeeId,
          leaveTypeId: body.leaveTypeId,
          days: Number(body.days),
          notes: typeof body.notes === 'string' ? body.notes : undefined,
          requestedDate: typeof body.requestedDate === 'string' ? body.requestedDate : undefined,
        },
        user.employeeId ?? '',
        user.workspaceId!,
        db,
      );
      auditService
        .log(db, auditService.fromReq(req), 'Create', 'LeaveEncashment', row.id, `Requested encashment: ${row.days} day(s)`)
        .catch((err) => logApiError(req, 'auditService.log.create', err));
      res.status(201).json({ success: true, message: 'Encashment request created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create encashment request');
    }
  }

  // PATCH/PUT /api/leave-encashment/:id — generic status-change entry point
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const db = getDb(req);
      // Correcting a request is `edit`; deciding or archiving one is `approve`.
      if (isDetailEdit(req.body ?? {})) {
        const allowed = hasPermission(req.user!, 'leave-encashment:edit');
        if (!allowed) { res.status(403).json(errorResponse('You do not have permission to change this request')); return; }
        const inScope = await leaveEncashmentService.idsInScope([id], await viewerFor(req, 'edit'), req.user!.workspaceId!, db);
        if (inScope.length === 0) { res.status(404).json(errorResponse('Encashment request not found')); return; }
      } else {
        if (!hasPermission(req.user!, 'leave-encashment:approve')) { res.status(403).json(errorResponse('You do not have permission to decide this request')); return; }
        if (!(await assertCanDecide(req, res, id))) return;
      }
      const row = await leaveEncashmentService.update(id, req.body ?? {}, req.user!.workspaceId!, db);
      auditService
        .log(db, auditService.fromReq(req), 'Update', 'LeaveEncashment', id, isDetailEdit(req.body ?? {}) ? `Encashment changed to ${row.days} day(s)` : `Encashment set to ${row.status}`)
        .catch((err) => logApiError(req, 'auditService.log.update', err));
      res.json({ success: true, message: 'Encashment request updated', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to update encashment request');
    }
  }

  // POST /api/leave-encashment/:id/approve | reject
  async transition(req: Request, res: Response, next: 'APPROVED' | 'REJECTED'): Promise<void> {
    try {
      const id = req.params.id as string;
      const db = getDb(req);
      if (!(await assertCanDecide(req, res, id))) return;
      const row = await leaveEncashmentService.transitionStatus(id, next, req.user!.workspaceId!, db);
      auditService
        .log(db, auditService.fromReq(req), 'Update', 'LeaveEncashment', id, `Encashment ${next.toLowerCase()}`)
        .catch((err) => logApiError(req, 'auditService.log.transition', err));
      res.json({ success: true, message: `Encashment request ${next.toLowerCase()}`, data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to update encashment status');
    }
  }

  // POST /api/leave-encashment/:id/cancel — self-service, PENDING only
  async cancel(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await leaveEncashmentService.cancel(id, req.user!.employeeId ?? '', req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Encashment request cancelled', data: { id } });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to cancel encashment request');
    }
  }

  // DELETE /api/leave-encashment/:id — HR/Admin hard-soft delete
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const viewer = await viewerFor(req, 'delete');
      const permitted = await leaveEncashmentService.idsInScope([id], viewer, req.user!.workspaceId!, getDb(req));
      if (permitted.length === 0) {
        res.status(403).json(errorResponse('Access denied: encashment request out of scope'));
        return;
      }
      await leaveEncashmentService.bulkAction(permitted, 'delete', req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Encashment request deleted', data: { id } });
    } catch (error) {
      logApiError(req, 'leave-encashment.remove', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to delete encashment request')));
    }
  }

  // POST /api/leave-encashment/bulk — { ids, action }
  async bulk(req: Request, res: Response): Promise<void> {
    try {
      const ids = req.body?.ids;
      const action = req.body?.action;
      if (!Array.isArray(ids) || ids.length === 0 || ids.some((i: unknown) => typeof i !== 'string')) {
        res.status(400).json(errorResponse('ids must be a non-empty array of strings'));
        return;
      }
      const allowedActions = ['delete', 'archive', 'restore', 'approve', 'reject'];
      if (!allowedActions.includes(action)) {
        res.status(400).json(errorResponse('action must be delete, archive, restore, approve or reject'));
        return;
      }
      
      const requiredPermissionAction = ['approve', 'reject'].includes(action)
        ? 'approve'
        : action === 'delete'
        ? 'delete'
        : 'edit';
      const permitted = requiredPermissionAction === 'approve'
        ? (await decidableIds(req, ids)).decidable
        : await leaveEncashmentService.idsInScope(ids, await viewerFor(req, requiredPermissionAction), req.user!.workspaceId!, getDb(req));
      if (permitted.length === 0) {
        res.status(403).json(errorResponse('Access denied: no selected records are in your scope'));
        return;
      }
      const count = await leaveEncashmentService.bulkAction(permitted, action as 'delete' | 'archive' | 'restore' | 'approve' | 'reject', req.user!.workspaceId!, getDb(req));
      const skipped = ids.length - permitted.length;
      res.json({
        success: true,
        message: skipped > 0 ? `Bulk ${action} complete — ${skipped} out of scope and skipped` : `Bulk ${action} complete`,
        data: { count, skipped },
      });
    } catch (error) {
      logApiError(req, 'leave-encashment.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const leaveEncashmentController = new LeaveEncashmentController();
export default leaveEncashmentController;
