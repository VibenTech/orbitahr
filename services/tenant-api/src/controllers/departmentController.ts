import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { departmentService } from '../services/departmentService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class DepartmentController {
  // GET /api/departments
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await departmentService.list({ search: firstString(req.query.search) }, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'departments.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load departments')));
    }
  }

  // GET /api/departments/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await departmentService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Department not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'departments.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load department')));
    }
  }

  // POST /api/departments
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await departmentService.create(
        { name: body.name, description: body.description, headEmployeeId: body.headEmployeeId, parentId: body.parentId },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Department created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create department');
    }
  }

  // PATCH/PUT /api/departments/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await departmentService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Department updated', data: row });
    } catch (error) {
      const isNotFound = error instanceof Error && error.message === 'Department not found';
      const msg = isNotFound ? error.message : publicServerErrorMessage(error, 'Failed to update department');
      res.status(isNotFound ? 404 : 400).json(errorResponse(msg));
    }
  }

  // DELETE /api/departments/:id — soft delete
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await departmentService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Department deleted', data: { id } });
    } catch (error) {
      const isNotFound = error instanceof Error && error.message === 'Department not found';
      const msg = isNotFound ? error.message : publicServerErrorMessage(error, 'Failed to delete department');
      res.status(isNotFound ? 404 : 400).json(errorResponse(msg));
    }
  }

  // POST /api/departments/bulk — { ids, action }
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
      const count = await departmentService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'departments.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const departmentController = new DepartmentController();
export default departmentController;
