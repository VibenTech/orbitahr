import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { scheduleAssignmentService } from '../services/scheduleAssignmentService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class ScheduleAssignmentController {
  // GET /api/schedule-assignments
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await scheduleAssignmentService.list(
        { scheduleId: firstString(req.query.scheduleId), employeeId: firstString(req.query.employeeId) },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'scheduleAssignments.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load shift assignments')));
    }
  }

  // GET /api/schedule-assignments/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await scheduleAssignmentService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Assignment not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'scheduleAssignments.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load assignment')));
    }
  }

  // POST /api/schedule-assignments
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await scheduleAssignmentService.create(
        { scheduleId: body.scheduleId, employeeId: body.employeeId, startDate: body.startDate, endDate: body.endDate },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Shift assigned', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to assign shift');
    }
  }

  // PATCH/PUT /api/schedule-assignments/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await scheduleAssignmentService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Assignment updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update assignment';
      res.status(message === 'Assignment not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/schedule-assignments/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await scheduleAssignmentService.remove(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Assignment removed', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to remove assignment';
      res.status(message === 'Assignment not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/schedule-assignments/bulk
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
      const count = await scheduleAssignmentService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'scheduleAssignments.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const scheduleAssignmentController = new ScheduleAssignmentController();
export default scheduleAssignmentController;
