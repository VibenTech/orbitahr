import type { Request, Response } from 'express';
import { performanceCycleService } from '../services/performanceCycleService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class PerformanceCycleController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await performanceCycleService.list(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'performanceCycles.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load cycles')));
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await performanceCycleService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Cycle not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'performanceCycles.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load cycle')));
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await performanceCycleService.create(
        { name: body.name, type: body.type, status: body.status, startDate: body.startDate, endDate: body.endDate },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Cycle created', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to create cycle'));
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await performanceCycleService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Cycle updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update cycle';
      res.status(message === 'Cycle not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await performanceCycleService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Cycle deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete cycle';
      res.status(message === 'Cycle not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  async duplicate(req: Request, res: Response): Promise<void> {
    try {
      const row = await performanceCycleService.duplicate(req.params.id as string, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Cycle duplicated', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to duplicate cycle'));
    }
  }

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
      const count = await performanceCycleService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'performanceCycles.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const performanceCycleController = new PerformanceCycleController();
export default performanceCycleController;
