import { canSeeReview, canSeeSubject, performanceViewer } from '../utils/performanceScope';
import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { performanceReviewService } from '../services/performanceReviewService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Read-side field-level policy for the performance module — maps the Role
   Builder's catalog field ids (rbac.ts) to the wire keys
   performanceReviewService returns. `score`, `feedback` and `rating` are
   marked sensitive; excluding them in a role now strips them from the
   response. (`okrs`/`rating` have no distinct wire key, so they're omitted.) */
const PERFORMANCE_READ_MAP: Record<string, readonly string[]> = {
  score: ['score'],
  review_cycle: ['cycleName'],
  feedback: ['comments'],
  reviewer: ['reviewerId', 'reviewerName'],
};
// Structural / relational keys the UI needs regardless of field restrictions.
const PERFORMANCE_READ_ALWAYS_KEEP = [
  'id', 'employeeId', 'employeeName', 'cycleId', 'templateId', 'templateName',
  'type', 'status', 'dueDate', 'submittedAt', 'createdAt', 'updatedAt', 'deletedAt',
] as const;

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class PerformanceReviewController {
  // GET /api/performance-reviews
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await performanceReviewService.list(
        {
          search: firstString(req.query.search),
          status: firstString(req.query.status),
          type: firstString(req.query.type),
          cycleId: firstString(req.query.cycleId),
          employeeId: firstString(req.query.employeeId),
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      const viewer = await performanceViewer(req);
      const visible = viewer ? rows.filter((r) => canSeeReview(viewer, r)) : [];
      const rule = expandFieldRule(getFieldRule(req, 'performance', 'view'), PERFORMANCE_READ_MAP);
      res.json({ success: true, data: filterFields(visible, rule, PERFORMANCE_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'performanceReviews.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load reviews')));
    }
  }

  // GET /api/performance-reviews/stats
  async stats(req: Request, res: Response): Promise<void> {
    try {
      const data = await performanceReviewService.stats(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data });
    } catch (error) {
      logApiError(req, 'performanceReviews.stats', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load stats')));
    }
  }

  // GET /api/performance-reviews/export
  async exportCsv(req: Request, res: Response): Promise<void> {
    try {
      const csv = await performanceReviewService.exportCsv(
        {
          search: firstString(req.query.search),
          status: firstString(req.query.status),
          type: firstString(req.query.type),
          cycleId: firstString(req.query.cycleId),
          employeeId: firstString(req.query.employeeId),
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      const stamp = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="performance-reviews-${stamp}.csv"`);
      res.send(csv);
    } catch (error) {
      logApiError(req, 'performanceReviews.export', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to export reviews')));
    }
  }

  // GET /api/performance-reviews/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await performanceReviewService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      const viewer = row ? await performanceViewer(req) : null;
      if (!row || !viewer || !canSeeReview(viewer, row)) {
        res.status(404).json(errorResponse('Review not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'performance', 'view'), PERFORMANCE_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, PERFORMANCE_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'performanceReviews.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load review')));
    }
  }

  // POST /api/performance-reviews
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await performanceReviewService.create(
        {
          employeeId: body.employeeId,
          reviewerId: body.reviewerId || undefined,
          cycleId: body.cycleId,
          templateId: body.templateId || undefined,
          type: body.type,
          status: body.status,
          score: body.score !== undefined && body.score !== '' ? Number(body.score) : undefined,
          dueDate: body.dueDate,
          comments: body.comments,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Review created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create review');
    }
  }

  // PATCH/PUT /api/performance-reviews/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await performanceReviewService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Review updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update review';
      res.status(message === 'Review not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/performance-reviews/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await performanceReviewService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Review deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete review';
      res.status(message === 'Review not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/performance-reviews/:id/duplicate
  async duplicate(req: Request, res: Response): Promise<void> {
    try {
      const row = await performanceReviewService.duplicate(req.params.id as string, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Review duplicated', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to duplicate review');
    }
  }

  // POST /api/performance-reviews/bulk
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
      const count = await performanceReviewService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'performanceReviews.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const performanceReviewController = new PerformanceReviewController();
export default performanceReviewController;
