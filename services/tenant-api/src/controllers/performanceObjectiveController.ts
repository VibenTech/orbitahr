import { canSeeSubject, performanceViewer } from '../utils/performanceScope';
import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { performanceObjectiveService } from '../services/performanceObjectiveService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { hasPermission } from '../utils/hasPermission';

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class PerformanceObjectiveController {
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await performanceObjectiveService.list(
        { cycleId: firstString(req.query.cycleId), ownerId: firstString(req.query.ownerId) },
        req.user!.workspaceId!,
        getDb(req),
      );
      const viewer = await performanceViewer(req);
      res.json({ success: true, data: viewer ? rows.filter((r) => canSeeSubject(viewer, r.ownerId)) : [] });
    } catch (error) {
      logApiError(req, 'performanceObjectives.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load objectives')));
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await performanceObjectiveService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      const viewer = row ? await performanceViewer(req) : null;
      if (!row || !viewer || !canSeeSubject(viewer, row.ownerId)) {
        res.status(404).json(errorResponse('Objective not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'performanceObjectives.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load objective')));
    }
  }

  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await performanceObjectiveService.create(
        {
          ownerId: body.ownerId,
          cycleId: body.cycleId || undefined,
          title: body.title,
          confidence: body.confidence,
          status: body.status,
          keyResults: body.keyResults,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Objective created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create objective');
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await performanceObjectiveService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Objective updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update objective';
      res.status(message === 'Objective not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/performance-objectives/:id/progress — the owner checks in on their own OKR.
  async updateProgress(req: Request, res: Response): Promise<void> {
    try {
      const db = getDb(req);
      const id = req.params.id as string;
      const existing = await performanceObjectiveService.getById(id, req.user!.workspaceId!, db);
      const viewer = existing ? await performanceViewer(req) : null;
      if (!existing || !viewer || !canSeeSubject(viewer, existing.ownerId)) {
        res.status(404).json(errorResponse('Objective not found'));
        return;
      }
      const isOwner = !!req.user!.employeeId && existing.ownerId === req.user!.employeeId;
      if (!isOwner && !req.user!.isSuperAdmin && !hasPermission(req.user!, 'performance:edit')) {
        res.status(403).json(errorResponse('Only the owner of this objective can update its progress'));
        return;
      }
      const body = req.body ?? {};
      const row = await performanceObjectiveService.updateProgress(
        id,
        { keyResults: body.keyResults, status: body.status, confidence: body.confidence },
        req.user!.workspaceId!,
        db,
      );
      res.json({ success: true, message: 'Progress updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update progress';
      res.status(message === 'Objective not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await performanceObjectiveService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Objective deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete objective';
      res.status(message === 'Objective not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  async duplicate(req: Request, res: Response): Promise<void> {
    try {
      const row = await performanceObjectiveService.duplicate(req.params.id as string, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Objective duplicated', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to duplicate objective');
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
      const count = await performanceObjectiveService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'performanceObjectives.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const performanceObjectiveController = new PerformanceObjectiveController();
export default performanceObjectiveController;
