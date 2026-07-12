import type { Request, Response } from 'express';
import { interviewService } from '../services/interviewService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class InterviewController {
  // GET /api/interviews
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await interviewService.list(
        { jobId: firstString(req.query.jobId), applicationId: firstString(req.query.applicationId) },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'interviews.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load interviews')));
    }
  }

  // GET /api/interviews/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await interviewService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Interview not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'interviews.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load interview')));
    }
  }

  // POST /api/interviews
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      // The date field is a full ISO datetime string (from a calendar picker's toISOString());
      // take just its Y-M-D portion before combining with the separate free-text time field.
      const datePart = typeof body.date === 'string' ? body.date.slice(0, 10) : undefined;
      const timePart = typeof body.time === 'string' && body.time.trim() ? body.time.trim() : '09:00';
      const scheduledAt = body.scheduledAt ?? (datePart ? `${datePart}T${timePart}` : undefined);
      const row = await interviewService.create(
        {
          jobId: body.jobId,
          applicationId: body.applicationId,
          candidateName: body.candidateName ?? body.candidate,
          candidateEmail: body.candidateEmail,
          role: body.role,
          type: body.type,
          scheduledAt,
          duration: body.duration !== undefined ? Number(body.duration) : undefined,
          interviewers: body.interviewers,
          notes: body.notes,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Interview scheduled', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to schedule interview'));
    }
  }

  // PATCH/PUT /api/interviews/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await interviewService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Interview updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update interview';
      res.status(message === 'Interview not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/interviews/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await interviewService.remove(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Interview deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete interview';
      res.status(message === 'Interview not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/interviews/bulk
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
      const count = await interviewService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'interviews.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const interviewController = new InterviewController();
export default interviewController;
