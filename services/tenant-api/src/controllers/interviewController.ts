import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { interviewService } from '../services/interviewService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Field-level read policy — maps the Role Builder's catalog field ids
   (rbac.ts, module "interviews") to the wire keys interviewService returns.
   `rating` is the catalog's sensitive field. Applied to the scheduled-
   interview list/detail only, not panels/templates. */
const INTERVIEW_READ_MAP: Record<string, readonly string[]> = {
  candidate: ['candidateName', 'candidateEmail'],
  role: ['role'],
  type: ['type'],
  date: ['scheduledAt'],
  interviewers: ['interviewers'],
  rating: ['rating'],
  status: ['status'],
};
// Structural keys the UI needs regardless of field restrictions.
const INTERVIEW_READ_ALWAYS_KEEP = [
  'id', 'jobId', 'applicationId', 'duration', 'location', 'meetingUrl',
  'recommendation', 'feedback', 'notes', 'interviewerId',
  'createdAt', 'updatedAt', 'deletedAt',
] as const;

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
      const rule = expandFieldRule(getFieldRule(req, 'interviews', 'view'), INTERVIEW_READ_MAP);
      res.json({ success: true, data: filterFields(rows, rule, INTERVIEW_READ_ALWAYS_KEEP) });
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
      const rule = expandFieldRule(getFieldRule(req, 'interviews', 'view'), INTERVIEW_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, INTERVIEW_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'interviews.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load interview')));
    }
  }

  // POST /api/interviews
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await interviewService.create(
        {
          jobId: body.jobId,
          applicationId: body.applicationId,
          candidateName: body.candidateName ?? body.candidate,
          candidateEmail: body.candidateEmail,
          role: body.role,
          type: body.type,
          scheduledAt: body.scheduledAt,
          date: body.date,
          time: body.time,
          duration: body.duration !== undefined ? Number(body.duration) : undefined,
          location: body.location,
          meetingUrl: body.meetingUrl,
          rating: body.rating,
          recommendation: body.recommendation,
          feedback: body.feedback,
          interviewerId: body.interviewerId,
          interviewers: body.interviewers,
          notes: body.notes,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Interview scheduled', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to schedule interview');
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

  /* ─── Panels Handlers ─────────────────────────────────────────────── */

  // GET /api/interviews/panels
  async listPanels(req: Request, res: Response): Promise<void> {
    try {
      const panels = await interviewService.listPanels(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: panels });
    } catch (error) {
      logApiError(req, 'interviews.listPanels', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load interview panels')));
    }
  }

  // GET /api/interviews/panels/:id
  async getPanel(req: Request, res: Response): Promise<void> {
    try {
      res.json({ success: true, data: await interviewService.getPanel(req.params.id as string, req.user!.workspaceId!, getDb(req)) });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Internal server error';
      res.status(message === 'Panel not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/interviews/panels
  async createPanel(req: Request, res: Response): Promise<void> {
    try {
      const panel = await interviewService.createPanel(req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Interview panel created', data: panel });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create panel');
    }
  }

  // PATCH/PUT /api/interviews/panels/:id
  async updatePanel(req: Request, res: Response): Promise<void> {
    try {
      const panel = await interviewService.updatePanel(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Interview panel updated', data: panel });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update panel';
      res.status(message === 'Panel not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/interviews/panels/:id
  async removePanel(req: Request, res: Response): Promise<void> {
    try {
      await interviewService.deletePanel(req.params.id as string, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Interview panel deleted', data: { id: req.params.id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete panel';
      res.status(message === 'Panel not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  /* ─── Templates Handlers ─────────────────────────────────────────── */

  // GET /api/interviews/templates
  async listTemplates(req: Request, res: Response): Promise<void> {
    try {
      const templates = await interviewService.listTemplates(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: templates });
    } catch (error) {
      logApiError(req, 'interviews.listTemplates', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load interview templates')));
    }
  }

  // GET /api/interviews/templates/:id
  async getTemplate(req: Request, res: Response): Promise<void> {
    try {
      res.json({ success: true, data: await interviewService.getTemplate(req.params.id as string, req.user!.workspaceId!, getDb(req)) });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Internal server error';
      res.status(message === 'Template not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/interviews/templates
  async createTemplate(req: Request, res: Response): Promise<void> {
    try {
      const template = await interviewService.createTemplate(req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Interview template created', data: template });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create template');
    }
  }

  // PATCH/PUT /api/interviews/templates/:id
  async updateTemplate(req: Request, res: Response): Promise<void> {
    try {
      const template = await interviewService.updateTemplate(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Interview template updated', data: template });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update template';
      res.status(message === 'Template not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/interviews/templates/:id
  async removeTemplate(req: Request, res: Response): Promise<void> {
    try {
      await interviewService.deleteTemplate(req.params.id as string, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Interview template deleted', data: { id: req.params.id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete template';
      res.status(message === 'Template not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const interviewController = new InterviewController();
export default interviewController;
