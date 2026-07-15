import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { holidayService } from '../services/holidayService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class HolidayController {
  // GET /api/public-holidays
  async list(req: Request, res: Response): Promise<void> {
    try {
      const year = firstString(req.query.year);
      const rows = await holidayService.list(
        { year: year ? Number(year) : undefined, search: firstString(req.query.search) },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'holidays.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load holidays')));
    }
  }

  // GET /api/public-holidays/upcoming
  async upcoming(req: Request, res: Response): Promise<void> {
    try {
      const limit = firstString(req.query.limit);
      const rows = await holidayService.getUpcoming(limit ? Number(limit) : 5, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'holidays.upcoming', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load upcoming holidays')));
    }
  }

  // GET /api/public-holidays/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await holidayService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Holiday not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'holidays.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load holiday')));
    }
  }

  // POST /api/public-holidays
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await holidayService.create(
        { name: body.name, date: body.date, region: body.region, type: body.type },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Holiday created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create holiday');
    }
  }

  // PATCH/PUT /api/public-holidays/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await holidayService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Holiday updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update holiday';
      res.status(message === 'Holiday not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/public-holidays/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await holidayService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Holiday deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete holiday';
      res.status(message === 'Holiday not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/public-holidays/bulk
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
      const count = await holidayService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'holidays.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const holidayController = new HolidayController();
export default holidayController;
