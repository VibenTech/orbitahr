import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { jobService } from '../services/jobService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Field-level read policy for the job module — maps the Role Builder's catalog
   field ids (rbac.ts) to the wire keys jobService returns. `salary_range` is the
   sensitive field; mapping it to salaryMin/salaryMax lets a role exclude it. */
const JOB_READ_MAP: Record<string, readonly string[]> = {
  title: ['title'],
  department: ['department', 'departmentId'],
  location: ['location'],
  openings: ['openings'],
  salary_range: ['salaryMin', 'salaryMax'],
  applicants: ['applicants'],
  status: ['status'],
};
// Structural keys the UI needs regardless of field restrictions.
const JOB_READ_ALWAYS_KEEP = [
  'id', 'description', 'type', 'level', 'experienceLevel', 'skills', 'isRemote',
  'deadline', 'hiringManagerId', 'hiringManager', 'createdById', 'postedDate',
  'createdAt', 'updatedAt', 'deletedAt',
] as const;

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class JobController {
  // GET /api/jobs
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await jobService.list(
        { search: firstString(req.query.search), status: firstString(req.query.status) },
        req.user!.workspaceId!,
        getDb(req),
      );
      const rule = expandFieldRule(getFieldRule(req, 'job', 'view'), JOB_READ_MAP);
      res.json({ success: true, data: filterFields(rows, rule, JOB_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'jobs.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load jobs')));
    }
  }

  // GET /api/jobs/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await jobService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Job not found'));
        return;
      }
      const rule = expandFieldRule(getFieldRule(req, 'job', 'view'), JOB_READ_MAP);
      res.json({ success: true, data: filterFields(row, rule, JOB_READ_ALWAYS_KEEP) });
    } catch (error) {
      logApiError(req, 'jobs.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load job')));
    }
  }

  // POST /api/jobs
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await jobService.create(
        {
          title: body.title,
          description: body.description,
          departmentId: body.departmentId,
          location: body.location,
          type: body.type ?? body.employmentType,
          level: body.level,
          openings: body.openings !== undefined ? Number(body.openings) : undefined,
          salaryMin: body.salaryMin !== undefined ? Number(body.salaryMin) : undefined,
          salaryMax: body.salaryMax !== undefined ? Number(body.salaryMax) : undefined,
          skills: body.skills,
          status: body.status,
          isRemote: body.isRemote,
          deadline: body.deadline,
          hiringManagerId: body.hiringManagerId ?? body.createdById,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Job created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create job');
    }
  }

  // PATCH/PUT /api/jobs/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await jobService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Job updated', data: row });
    } catch (error) {
      const isNotFound = error instanceof Error && error.message === 'Job not found';
      const msg = isNotFound ? error.message : publicServerErrorMessage(error, 'Failed to update job');
      res.status(isNotFound ? 404 : 400).json(errorResponse(msg));
    }
  }

  // DELETE /api/jobs/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await jobService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Job deleted', data: { id } });
    } catch (error) {
      const isNotFound = error instanceof Error && error.message === 'Job not found';
      const msg = isNotFound ? error.message : publicServerErrorMessage(error, 'Failed to delete job');
      res.status(isNotFound ? 404 : 400).json(errorResponse(msg));
    }
  }

  // POST /api/jobs/bulk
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
      const count = await jobService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'jobs.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const jobController = new JobController();
export default jobController;
