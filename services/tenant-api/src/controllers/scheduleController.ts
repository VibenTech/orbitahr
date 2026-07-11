import type { Request, Response } from 'express';
import { scheduleService } from '../services/scheduleService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class ScheduleController {
  // GET /api/schedules
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await scheduleService.list({ search: firstString(req.query.search) }, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'schedules.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load shifts')));
    }
  }

  // GET /api/schedules/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await scheduleService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Shift not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'schedules.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load shift')));
    }
  }

  // POST /api/schedules
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await scheduleService.create(
        {
          name: body.name,
          startTime: body.startTime ?? body.start,
          endTime: body.endTime ?? body.end,
          color: body.color,
          recurrence: body.recurrence,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Shift created', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to create shift'));
    }
  }

  // PATCH/PUT /api/schedules/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await scheduleService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Shift updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update shift';
      res.status(message === 'Shift not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/schedules/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await scheduleService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Shift deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete shift';
      res.status(message === 'Shift not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/schedules/publish
  async publish(req: Request, res: Response): Promise<void> {
    try {
      const count = await scheduleService.publishAll(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Published ${count} shift(s)`, data: { count } });
    } catch (error) {
      logApiError(req, 'schedules.publish', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to publish shifts')));
    }
  }

  // POST /api/schedules/bulk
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
      const count = await scheduleService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'schedules.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const scheduleController = new ScheduleController();
export default scheduleController;
