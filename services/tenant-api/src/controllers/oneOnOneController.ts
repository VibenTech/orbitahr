import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { oneOnOneService } from '../services/oneOnOneService';
import { resolveWidestScope } from '../utils/permissionScope';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

/** Super-admins (and, by extension, HR/Admin viewers) see every 1:1 in the workspace. */
function canSeeAll(req: Request): boolean {
  return req.user?.isSuperAdmin === true;
}

export class OneOnOneController {
  // GET /api/one-on-ones
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await oneOnOneService.list(
        {
          status: typeof req.query.status === 'string' ? req.query.status : undefined,
          attendeeId: typeof req.query.attendeeId === 'string' ? req.query.attendeeId : undefined,
          upcoming: req.query.upcoming === 'true' || req.query.upcoming === '1',
        },
        req.user!.employeeId ?? null,
        canSeeAll(req),
        req.user!.workspaceId!,
        getDb(req),
      );
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'oneOnOnes.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load 1:1s')));
    }
  }

  // GET /api/one-on-ones/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await oneOnOneService.getById(
        req.params.id as string,
        req.user!.workspaceId!,
        req.user!.employeeId ?? null,
        canSeeAll(req),
        getDb(req),
      );
      if (!row) {
        res.status(404).json(errorResponse('Meeting not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'oneOnOnes.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load meeting')));
    }
  }

  // POST /api/one-on-ones
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const db = getDb(req);
      const user = req.user!;
      const scope = user.isSuperAdmin
        ? 'all'
        : ((await resolveWidestScope(user.userId, user.workspaceId!, 'employee', 'view', db)) ?? 'team');

      const row = await oneOnOneService.create(
        {
          attendeeId: body.attendeeId ?? body.employeeId,
          scheduledAt: body.scheduledAt,
          date: body.date,
          time: body.time,
          durationMinutes: body.durationMinutes !== undefined && body.durationMinutes !== '' ? Number(body.durationMinutes) : undefined,
          location: body.location,
          meetingLink: body.meetingLink,
          agenda: body.agenda,
          notes: body.notes,
        },
        user.employeeId ?? null,
        scope as 'own' | 'team' | 'department' | 'all',
        user.workspaceId!,
        db,
      );
      res.status(201).json({ success: true, message: '1:1 scheduled', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to schedule 1:1');
    }
  }

  // PATCH/PUT /api/one-on-ones/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await oneOnOneService.update(
        req.params.id as string,
        req.body ?? {},
        req.user!.workspaceId!,
        req.user!.employeeId ?? null,
        canSeeAll(req),
        getDb(req),
      );
      res.json({ success: true, message: 'Meeting updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update meeting';
      const status = message === 'Meeting not found' ? 404 : message === 'Not permitted to modify this meeting' ? 403 : 400;
      res.status(status).json(errorResponse(message));
    }
  }

  // DELETE /api/one-on-ones/:id — cancel
  async remove(req: Request, res: Response): Promise<void> {
    try {
      await oneOnOneService.softDelete(
        req.params.id as string,
        req.user!.workspaceId!,
        req.user!.employeeId ?? null,
        canSeeAll(req),
        getDb(req),
      );
      res.json({ success: true, message: 'Meeting cancelled', data: { id: req.params.id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to cancel meeting';
      const status = message === 'Meeting not found' ? 404 : message === 'Not permitted to cancel this meeting' ? 403 : 400;
      res.status(status).json(errorResponse(message));
    }
  }

  // POST /api/one-on-ones/bulk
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
      const count = await oneOnOneService.bulkAction(
        ids,
        action,
        req.user!.workspaceId!,
        req.user!.employeeId ?? null,
        canSeeAll(req),
        getDb(req),
      );
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'oneOnOnes.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const oneOnOneController = new OneOnOneController();
export default oneOnOneController;
