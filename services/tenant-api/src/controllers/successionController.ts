import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { successionService } from '../services/successionService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Field-level read policy — maps the Role Builder's catalog field ids
   (rbac.ts, module "succession") to the wire keys successionService returns.
   The catalog marks `risk` sensitive; hiding it must strip every wire key
   carrying risk information (level/score/reason/mitigation), not just the
   derived label. */
const SUCCESSION_READ_MAP: Record<string, readonly string[]> = {
  role: ['role'],
  holder: ['holder'],
  successor: ['successor'],
  readiness: ['readiness'],
  risk: ['risk', 'riskLevel', 'riskScore', 'riskReason', 'mitigationSteps'],
};
// Structural / relational keys the UI needs regardless of field restrictions.
const SUCCESSION_READ_ALWAYS_KEEP = [
  'id', 'code', 'department', 'departmentId', 'holderEmployeeId',
  'candidateCount', 'lastReviewed', 'notes', 'createdAt', 'updatedAt', 'deletedAt',
] as const;

export class SuccessionController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await successionService.list(req.user!.workspaceId!, getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'succession', 'view'), SUCCESSION_READ_MAP);
      res.json({ success: true, data: filterFields(rows, rule, SUCCESSION_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'succession.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load succession plans')));
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await successionService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Succession plan not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'succession', 'view'), SUCCESSION_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, SUCCESSION_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'succession.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load succession plan')));
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await successionService.create(req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Key role created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create key role');
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await successionService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Key role updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update key role';
      res.status(message === 'Succession plan not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await successionService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Key role deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete key role';
      res.status(message === 'Succession plan not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  async duplicate(req: Request, res: Response): Promise<void> {
    try {
      const row = await successionService.duplicate(req.params.id as string, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Key role duplicated', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to duplicate key role');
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
      const count = await successionService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'succession.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }

  async pipelines(req: Request, res: Response): Promise<void> {
    try {
      const rows = await successionService.getPipelines(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'succession.pipelines', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load pipelines')));
    }
  }

  async risk(req: Request, res: Response): Promise<void> {
    try {
      const rows = await successionService.getRisk(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'succession.risk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load risk view')));
    }
  }

  async bench(req: Request, res: Response): Promise<void> {
    try {
      const board = await successionService.getBench(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: board });
    } catch (error) {
      logApiError(req, 'succession.bench', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load bench strength')));
    }
  }
}

const successionController = new SuccessionController();
export default successionController;
