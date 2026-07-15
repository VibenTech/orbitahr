import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { positionService } from '../services/positionService';
import { validatePermissionInput, type PermissionInput } from '../services/rbacShared';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class PositionController {
  // GET /api/positions
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await positionService.list({ search: firstString(req.query.search) }, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'positions.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load positions')));
    }
  }

  // GET /api/positions/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await positionService.getById(req.params.id as string, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Position not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'positions.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load position')));
    }
  }

  // POST /api/positions
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await positionService.create({ name: body.name ?? body.title, description: body.description }, getDb(req));
      res.status(201).json({ success: true, message: 'Position created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create position');
    }
  }

  // PATCH/PUT /api/positions/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const patch = { ...body };
      if (body.title !== undefined && body.name === undefined) patch.name = body.title;
      const row = await positionService.update(req.params.id as string, patch, getDb(req));
      res.json({ success: true, message: 'Position updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update position';
      res.status(message === 'Position not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/positions/:id — soft delete
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await positionService.softDelete(id, getDb(req));
      res.json({ success: true, message: 'Position deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete position';
      res.status(message === 'Position not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/positions/bulk — { ids, action }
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
      const count = await positionService.bulkAction(ids, action, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'positions.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }

  // GET /api/positions/:id/permissions
  async getPermissions(req: Request, res: Response): Promise<void> {
    try {
      const permissions = await positionService.getPermissions(req.params.id as string, getDb(req));
      res.json({ success: true, data: { permissions } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load position permissions';
      res.status(message === 'Position not found' ? 404 : 500).json(errorResponse(message));
    }
  }

  // PUT /api/positions/:id/permissions — body: { permissions: PermissionInput[] }
  async setPermissions(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body?.permissions;
      if (!Array.isArray(body)) {
        res.status(400).json(errorResponse('permissions must be an array'));
        return;
      }
      const permissions = body as PermissionInput[];
      permissions.forEach(validatePermissionInput);
      const result = await positionService.setPermissions(req.params.id as string, permissions, getDb(req));
      res.json({ success: true, message: 'Position permissions updated', data: { permissions: result } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update position permissions';
      res.status(message === 'Position not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const positionController = new PositionController();
export default positionController;
