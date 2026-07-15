import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { shiftTemplateService } from '../services/shiftTemplateService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

function firstString(v: unknown): string | undefined {
  if (typeof v === 'string' && v.trim()) return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

export class ShiftTemplateController {
  // GET /api/shift-templates
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await shiftTemplateService.list({ search: firstString(req.query.search) }, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'shiftTemplates.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load templates')));
    }
  }

  // GET /api/shift-templates/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await shiftTemplateService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Template not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'shiftTemplates.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load template')));
    }
  }

  // POST /api/shift-templates
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await shiftTemplateService.create(
        {
          name: body.name,
          description: body.description,
          icon: body.icon,
          tone: body.tone,
          cycleWeeks: body.cycleWeeks !== undefined ? Number(body.cycleWeeks) : undefined,
          slots: body.slots,
          isActive: body.isActive,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Template created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create template');
    }
  }

  // PATCH/PUT /api/shift-templates/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await shiftTemplateService.update(req.params.id as string, req.body ?? {}, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Template updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update template';
      res.status(message === 'Template not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/shift-templates/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await shiftTemplateService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Template deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete template';
      res.status(message === 'Template not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/shift-templates/bulk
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
      const count = await shiftTemplateService.bulkAction(ids, action, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'shiftTemplates.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }

  // POST /api/shift-templates/:id/apply
  async apply(req: Request, res: Response): Promise<void> {
    try {
      const result = await shiftTemplateService.apply(req.params.id as string, req.user!.workspaceId!, getDb(req));
      res.json({
        success: true,
        message: `Applied — ${result.createdCount} shift(s) created, ${result.reusedCount} reused`,
        data: result,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to apply template';
      res.status(message === 'Template not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const shiftTemplateController = new ShiftTemplateController();
export default shiftTemplateController;
