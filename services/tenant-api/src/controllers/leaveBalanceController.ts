import type { Request, Response } from 'express';
import { leaveBalanceService, type LeaveBalanceViewer } from '../services/leaveBalanceService';
import { resolveWidestScope } from '../utils/permissionScope';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

async function viewerFor(req: Request): Promise<LeaveBalanceViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'leave', 'view', getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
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
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to save leave balance'));
    }
  }

  // PATCH/PUT /api/employee-leave-balances/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await leaveBalanceService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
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
      const count = await leaveBalanceService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'leaveBalances.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const leaveBalanceController = new LeaveBalanceController();
export default leaveBalanceController;
