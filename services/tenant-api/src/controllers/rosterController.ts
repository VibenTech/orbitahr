import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { rosterService } from '../services/rosterService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class RosterController {
  // GET /api/rosters
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await rosterService.list({ search: firstString(req.query.search) }, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'rosters.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load rosters')));
    }
  }

  // GET /api/rosters/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await rosterService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Roster not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'rosters.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load roster')));
    }
  }

  // POST /api/rosters
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await rosterService.create(
        {
          name: body.name,
          departmentId: body.departmentId || undefined,
          employeeIds: Array.isArray(body.employeeIds) ? body.employeeIds : undefined,
          scheduleIds: Array.isArray(body.scheduleIds) ? body.scheduleIds : undefined,
          isActive: body.isActive,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Roster created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create roster');
    }
  }

  // PATCH/PUT /api/rosters/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await rosterService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Roster updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update roster';
      res.status(message === 'Roster not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/rosters/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await rosterService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Roster deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete roster';
      res.status(message === 'Roster not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/rosters/bulk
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
      const count = await rosterService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'rosters.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }

  // POST /api/rosters/:id/apply
  async apply(req: Request, res: Response): Promise<void> {
    try {
      const startDate = typeof req.body?.startDate === 'string' ? req.body.startDate : undefined;
      const result = await rosterService.apply(req.params.id as string, req.user!.workspaceId!, getDb(req), startDate);
      res.json({
        success: true,
        message: `Applied — ${result.createdCount} assignment(s) created${result.skippedCount ? `, ${result.skippedCount} already existed` : ''}`,
        data: result,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to apply roster';
      res.status(message === 'Roster not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const rosterController = new RosterController();
export default rosterController;
