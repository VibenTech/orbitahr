import type { Request, Response } from 'express';
import { overtimeService, type OvertimeViewer } from '../services/overtimeService';
import { auditService } from '../services/auditService';
import { resolveWidestScope } from '../utils/permissionScope';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

async function viewerFor(req: Request, action: string): Promise<OvertimeViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'overtime', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class OvertimeController {
  // GET /api/overtime
  async list(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const rows = await overtimeService.list(
        { employeeId: firstString(req.query.employeeId) ?? firstString(req.query.userId), status: firstString(req.query.status) },
        viewer,
        req.user!.workspaceId!,
        getDb(req),
      );
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'overtime.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load overtime requests')));
    }
  }

  // GET /api/overtime/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const viewer = await viewerFor(req, 'view');
      const row = await overtimeService.getById(req.params.id as string, viewer, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Overtime request not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'overtime.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load overtime request')));
    }
  }

  // POST /api/overtime
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await overtimeService.create(
        { employeeId: body.employeeId, date: body.date, hours: Number(body.hours), rate: body.rate, reason: body.reason },
        req.user!.employeeId ?? '',
        req.user!.workspaceId!,
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'Overtime', row.id, `${row.employeeName} logged ${row.hours}h overtime`)
        .catch(() => null);
      res.status(201).json({ success: true, message: 'Overtime logged', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to log overtime'));
    }
  }

  // PATCH/PUT /api/overtime/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const row = await overtimeService.update(id, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'Overtime', id, `${row.employeeName}'s overtime request → ${row.status}`)
        .catch(() => null);
      res.json({ success: true, message: 'Overtime request updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update overtime request';
      res.status(message === 'Overtime request not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/overtime/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await overtimeService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Overtime request deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete overtime request';
      res.status(message === 'Overtime request not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/overtime/bulk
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
      const count = await overtimeService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'overtime.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const overtimeController = new OvertimeController();
export default overtimeController;
