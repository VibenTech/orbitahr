import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { leaveBalanceService, type LeaveBalanceViewer } from '../services/leaveBalanceService';
import { resolveWidestScope } from '../utils/permissionScope';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

async function viewerFor(req: Request, action = 'view'): Promise<LeaveBalanceViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'leave', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

/**
 * Balance writes are `leave:edit`, and must respect the same own/team/department
 * narrowing the read path applies — the route guard only proves the actor holds
 * the permission at *some* scope, not that this employee is inside it.
 */
async function assertWriteScope(
  req: Request,
  targetEmployeeId: string | undefined,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const user = req.user!;
  if (user.isSuperAdmin) return { ok: true };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'leave', 'edit', getDb(req));
  if (!scope) return { ok: false, status: 403, message: 'Insufficient permissions' };
  if (scope === 'all') return { ok: true };
  if (!targetEmployeeId || targetEmployeeId === user.employeeId) return { ok: true };
  if (scope === 'team' || scope === 'department') {
    const target = await getDb(req).employee.findFirst({
      where: { id: targetEmployeeId, workspaceId: user.workspaceId! },
      select: { managerId: true, departmentId: true },
    });
    if (scope === 'team' && target?.managerId === user.employeeId) return { ok: true };
    if (scope === 'department' && target?.departmentId && target.departmentId === user.departmentId) return { ok: true };
  }
  return { ok: false, status: 403, message: 'Access denied: employee out of scope' };
}

export class LeaveBalanceController {
  // GET /api/employee-leave-balances
  async list(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req);
      const year = firstString(req.query.year);
      const rows = await leaveBalanceService.list(
        {
          employeeId: firstString(req.query.employeeId) ?? firstString(req.query.userId),
          leaveTypeId: firstString(req.query.leaveTypeId),
          year: year ? Number(year) : undefined,
        },
        viewer,
        req.user!.workspaceId!,
        getDb(req),
      );
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'leaveBalances.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load leave balances')));
    }
  }

  // GET /api/employee-leave-balances/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await leaveBalanceService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Leave balance not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'leaveBalances.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load leave balance')));
    }
  }

  // POST /api/employee-leave-balances — create or adjust (upsert by employee+type+year)
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const guard = await assertWriteScope(req, body.employeeId ?? body.userId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const row = await leaveBalanceService.upsert(
        {
          employeeId: body.employeeId ?? body.userId,
          leaveTypeId: body.leaveTypeId,
          year: body.year,
          allocated: body.allocated,
          used: body.used,
          carryOver: body.carryOver ?? body.carryForward,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Leave balance saved', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to save leave balance');
    }
  }

  // PATCH/PUT /api/employee-leave-balances/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await getDb(req).leaveBalance.findFirst({
        where: { id, workspaceId: req.user!.workspaceId! },
        select: { employeeId: true },
      });
      if (!existing) {
        res.status(404).json(errorResponse('Leave balance not found'));
        return;
      }
      const guard = await assertWriteScope(req, existing.employeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      const row = await leaveBalanceService.update(id, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Leave balance updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update leave balance';
      res.status(message === 'Leave balance not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/employee-leave-balances/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await getDb(req).leaveBalance.findFirst({
        where: { id, workspaceId: req.user!.workspaceId! },
        select: { employeeId: true },
      });
      if (!existing) {
        res.status(404).json(errorResponse('Leave balance not found'));
        return;
      }
      const guard = await assertWriteScope(req, existing.employeeId);
      if (!guard.ok) {
        res.status(guard.status).json(errorResponse(guard.message));
        return;
      }
      await leaveBalanceService.remove(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Leave balance removed', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to remove leave balance';
      res.status(message === 'Leave balance not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/employee-leave-balances/bulk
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
      // Narrow the batch to rows inside the actor's scope before touching anything.
      const viewer = await viewerFor(req, 'edit');
      const permitted = await leaveBalanceService.idsInScope(ids, viewer, req.user!.workspaceId!, getDb(req));
      if (permitted.length === 0) {
        res.status(403).json(errorResponse('Access denied: no selected records are in your scope'));
        return;
      }
      const count = await leaveBalanceService.bulkAction(permitted, action, req.user!.workspaceId!, getDb(req));
      const skipped = ids.length - permitted.length;
      res.json({
        success: true,
        message: skipped > 0 ? `Bulk ${action} complete — ${skipped} out of scope and skipped` : `Bulk ${action} complete`,
        data: { count, skipped },
      });
    } catch (error) {
      logApiError(req, 'leaveBalances.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const leaveBalanceController = new LeaveBalanceController();
export default leaveBalanceController;
