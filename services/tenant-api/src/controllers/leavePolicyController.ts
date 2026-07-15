import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { leavePolicyService } from '../services/leavePolicyService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class LeavePolicyController {
  // GET /api/leave-policies
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await leavePolicyService.list(req.user!.workspaceId!, getDb(req), {
        leaveTypeId: typeof req.query.leaveTypeId === 'string' ? req.query.leaveTypeId : undefined,
      });
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'leavePolicies.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load leave policies')));
    }
  }

  // GET /api/leave-policies/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await leavePolicyService.getById(req.params.id as string, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Leave policy not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'leavePolicies.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load leave policy')));
    }
  }

  // POST /api/leave-policies
  async create(req: Request, res: Response): Promise<void> {
    try {
      const row = await leavePolicyService.create(req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Leave policy created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create leave policy');
    }
  }

  // PATCH/PUT /api/leave-policies/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await leavePolicyService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Leave policy updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update leave policy';
      res.status(message === 'Leave policy not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/leave-policies/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await leavePolicyService.softDelete(id, getDb(req));
      res.json({ success: true, message: 'Leave policy deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete leave policy';
      res.status(message === 'Leave policy not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/leave-policies/:id/duplicate
  async duplicate(req: Request, res: Response): Promise<void> {
    try {
      const row = await leavePolicyService.duplicate(req.params.id as string, req.user!.workspaceId!, getDb(req));
      res.status(201).json({ success: true, message: 'Leave policy duplicated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to duplicate leave policy';
      res.status(message === 'Leave policy not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/leave-policies/bulk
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
      const count = await leavePolicyService.bulkAction(ids, action, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'leavePolicies.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const leavePolicyController = new LeavePolicyController();
export default leavePolicyController;
