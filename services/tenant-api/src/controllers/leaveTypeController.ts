import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { leaveTypeService } from '../services/leaveTypeService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class LeaveTypeController {
  // GET /api/leave-types
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await leaveTypeService.list(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'leaveTypes.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load leave types')));
    }
  }

  // GET /api/leave-types/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await leaveTypeService.getById(req.params.id as string, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Leave type not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'leaveTypes.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load leave type')));
    }
  }

  // POST /api/leave-types
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await leaveTypeService.create(
        {
          code: body.code,
          name: body.name,
          isPaid: body.isPaid,
          isEncashable: body.isEncashable,
          color: body.color,
          icon: body.icon,
          sortOrder: body.sortOrder,
        },
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Leave type created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create leave type');
    }
  }

  // PATCH/PUT /api/leave-types/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await leaveTypeService.update(req.params.id as string, req.body ?? {}, getDb(req));
      res.json({ success: true, message: 'Leave type updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update leave type';
      res.status(message === 'Leave type not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/leave-types/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await leaveTypeService.softDelete(id, getDb(req));
      res.json({ success: true, message: 'Leave type deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete leave type';
      res.status(message === 'Leave type not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/leave-types/bulk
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
      const count = await leaveTypeService.bulkAction(ids, action, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'leaveTypes.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const leaveTypeController = new LeaveTypeController();
export default leaveTypeController;
