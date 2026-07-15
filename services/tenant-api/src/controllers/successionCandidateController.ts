import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { successionCandidateService } from '../services/successionCandidateService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class SuccessionCandidateController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const planId = typeof req.query.planId === 'string' ? req.query.planId : undefined;
      const rows = await successionCandidateService.list(planId, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'successionCandidates.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load successors')));
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await successionCandidateService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Successor not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'successionCandidates.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load successor')));
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await successionCandidateService.create(req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Successor added', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to add successor');
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await successionCandidateService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Successor updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update successor';
      res.status(message === 'Successor not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await successionCandidateService.remove(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Successor removed', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to remove successor';
      res.status(message === 'Successor not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const successionCandidateController = new SuccessionCandidateController();
export default successionCandidateController;
