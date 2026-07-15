import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { pulseSurveyResponsesService } from '../services/pulseSurveyResponsesService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class PulseSurveyResponsesController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await pulseSurveyResponsesService.list(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'pulseSurveyResponses.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load responses')));
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await pulseSurveyResponsesService.getById(req.params.id as string, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Response not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'pulseSurveyResponses.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load response')));
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await pulseSurveyResponsesService.create(
        {
          surveyId: req.body.surveyId,
          userId: req.user!.userId,
          score: req.body.score,
          comment: req.body.comment ?? req.body.comments,
        },
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Response recorded', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to save response');
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await pulseSurveyResponsesService.update(req.params.id as string, req.body ?? {}, getDb(req));
      res.json({ success: true, message: 'Response updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update response';
      res.status(message === 'Response not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await pulseSurveyResponsesService.remove(id, getDb(req));
      res.json({ success: true, message: 'Response deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete response';
      res.status(message === 'Response not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const pulseSurveyResponsesController = new PulseSurveyResponsesController();
export default pulseSurveyResponsesController;
