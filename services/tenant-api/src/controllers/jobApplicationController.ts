import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { jobApplicationService } from '../services/jobApplicationService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class JobApplicationController {
  // GET /api/job-applications
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await jobApplicationService.list(
        { jobId: firstString(req.query.jobId), stage: firstString(req.query.stage), search: firstString(req.query.search) },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'jobApplications.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load candidates')));
    }
  }

  // GET /api/job-applications/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await jobApplicationService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Application not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'jobApplications.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load candidate')));
    }
  }

  // POST /api/job-applications
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await jobApplicationService.create(
        {
          jobId: body.jobId,
          candidateName: body.candidateName,
          candidateEmail: body.candidateEmail,
          candidatePhone: body.candidatePhone,
          source: body.source,
          resumeUrl: body.resumeUrl,
          coverLetter: body.coverLetter,
          stage: body.stage,
          score: body.score !== undefined ? Number(body.score) : undefined,
          notes: body.notes,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Candidate added', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to add candidate');
    }
  }

  // PATCH/PUT /api/job-applications/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await jobApplicationService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Candidate updated', data: row });
    } catch (error) {
      const isNotFound = error instanceof Error && error.message === 'Application not found';
      const msg = isNotFound ? error.message : publicServerErrorMessage(error, 'Failed to update candidate');
      res.status(isNotFound ? 404 : 400).json(errorResponse(msg));
    }
  }

  // DELETE /api/job-applications/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await jobApplicationService.remove(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Candidate removed', data: { id } });
    } catch (error) {
      const isNotFound = error instanceof Error && error.message === 'Application not found';
      const msg = isNotFound ? error.message : publicServerErrorMessage(error, 'Failed to remove candidate');
      res.status(isNotFound ? 404 : 400).json(errorResponse(msg));
    }
  }

  // POST /api/job-applications/bulk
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
      const count = await jobApplicationService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'jobApplications.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const jobApplicationController = new JobApplicationController();
export default jobApplicationController;
