import type { Request, Response } from 'express';
import { workforceService } from '../services/workforceService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class WorkforceController {
  // GET /api/workforce
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await workforceService.listScenarios(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'workforce.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load workforce scenarios')));
    }
  }

  // GET /api/workforce/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await workforceService.getScenario(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Scenario not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'workforce.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load scenario')));
    }
  }

  // POST /api/workforce
  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await workforceService.createScenario(req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Scenario created', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to create scenario'));
    }
  }

  // PATCH/PUT /api/workforce/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await workforceService.updateScenario(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Scenario updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update scenario';
      res.status(message === 'Scenario not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/workforce/:id — soft delete
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await workforceService.softDeleteScenario(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Scenario deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete scenario';
      res.status(message === 'Scenario not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/workforce/:id/duplicate
  async duplicate(req: Request, res: Response): Promise<void> {
    try {
      const row = await workforceService.duplicateScenario(req.params.id as string, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Scenario duplicated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to duplicate scenario';
      res.status(message === 'Scenario not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/workforce/bulk — { ids, action }
  async bulk(req: Request, res: Response): Promise<void> {
    try {
      const ids = req.body?.ids;
      const action = req.body?.action;
      if (!Array.isArray(ids) || ids.length === 0 || ids.some((i: unknown) => typeof i !== 'string')) {
        res.status(400).json(errorResponse('ids must be a non-empty array of strings'));
        return;
      }
      if (!['delete', 'archive', 'restore', 'enable', 'disable'].includes(action)) {
        res.status(400).json(errorResponse('Invalid bulk action'));
        return;
      }
      const count = await workforceService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'workforce.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }

  // GET /api/workforce/overview
  async overview(req: Request, res: Response): Promise<void> {
    try {
      const data = await workforceService.getOverview(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data });
    } catch (error) {
      logApiError(req, 'workforce.overview', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load workforce overview')));
    }
  }

  // GET /api/workforce/headcount
  async headcount(req: Request, res: Response): Promise<void> {
    try {
      const data = await workforceService.getHeadcount(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data });
    } catch (error) {
      logApiError(req, 'workforce.headcount', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load headcount data')));
    }
  }

  // GET /api/workforce/capacity
  async capacity(req: Request, res: Response): Promise<void> {
    try {
      const data = await workforceService.getCapacity(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data });
    } catch (error) {
      logApiError(req, 'workforce.capacity', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load capacity data')));
    }
  }

  // GET /api/workforce/forecast
  async forecast(req: Request, res: Response): Promise<void> {
    try {
      const data = await workforceService.getForecast(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data });
    } catch (error) {
      logApiError(req, 'workforce.forecast', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load forecast data')));
    }
  }

  // GET /api/workforce/budget
  async budget(req: Request, res: Response): Promise<void> {
    try {
      const data = await workforceService.getBudget(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data });
    } catch (error) {
      logApiError(req, 'workforce.budget', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load budget data')));
    }
  }
}

const workforceController = new WorkforceController();
export default workforceController;
