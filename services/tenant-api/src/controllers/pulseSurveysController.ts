import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { pulseSurveysService } from '../services/pulseSurveysService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Field-level read policy — maps the Role Builder's catalog field ids
   (rbac.ts, module "team-pulse") to wire keys. NOTE: the catalog's fields
   (score/sentiment/comments/etc.) describe per-response data; the survey
   list/detail rows here are survey metadata only, so this filtering is
   applied to the per-survey rows as instructed. Response-level answers and
   the aggregate summary (getSummary) are out of scope and untouched. */
const TEAM_PULSE_READ_MAP: Record<string, readonly string[]> = {
  score: ['score'],
  category: ['category'],
  sentiment: ['sentiment'],
  comments: ['comments'],
  department: ['department'],
};
// Structural keys the UI needs regardless of field restrictions.
const TEAM_PULSE_READ_ALWAYS_KEEP = [
  'id', 'title', 'name', 'audience', 'startsAt', 'endsAt', 'deadline',
  'isAnonymous', 'status', 'createdById', 'responsesCount',
] as const;

export class PulseSurveysController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await pulseSurveysService.list(req.user!.workspaceId!, getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'team-pulse', 'view'), TEAM_PULSE_READ_MAP);
      res.json({ success: true, data: filterFields(rows, rule, TEAM_PULSE_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'pulseSurveys.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load surveys')));
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await pulseSurveysService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Survey not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'team-pulse', 'view'), TEAM_PULSE_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, TEAM_PULSE_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'pulseSurveys.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load survey')));
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await pulseSurveysService.create(req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Survey created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create survey');
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await pulseSurveysService.update(req.params.id as string, req.user!.workspaceId!, req.body ?? {}, getDb(req));
      res.json({ success: true, message: 'Survey updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update survey';
      res.status(message === 'Survey not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await pulseSurveysService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Survey deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete survey';
      res.status(message === 'Survey not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  async duplicate(req: Request, res: Response): Promise<void> {
    try {
      const row = await pulseSurveysService.duplicate(req.params.id as string, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Survey duplicated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to duplicate survey';
      res.status(message === 'Survey not found' ? 404 : 400).json(errorResponse(message));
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
      const count = await pulseSurveysService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'pulseSurveys.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }

  async listMine(req: Request, res: Response): Promise<void> {
    try {
      const reader = { employeeId: req.user!.employeeId ?? null, departmentId: req.user!.departmentId ?? null };
      const rows = await pulseSurveysService.listOpenFor(reader, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'pulseSurveys.mine', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load surveys')));
    }
  }

  async getSummary(req: Request, res: Response): Promise<void> {
    try {
      const data = await pulseSurveysService.getSummary(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data });
    } catch (error) {
      logApiError(req, 'pulseSurveys.summary', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load summary stats')));
    }
  }
}

const pulseSurveysController = new PulseSurveysController();
export default pulseSurveysController;
