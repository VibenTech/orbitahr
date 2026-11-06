import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { salaryStructureService, type SalaryStructureRow } from '../services/salaryStructureService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { getFieldRule, canSeeField } from '../utils/fieldAccess';

/* RBAC-B3: structure component amounts reveal compensation-band figures;
   strip them from viewers whose payroll:view rule excludes base_salary. */
function applyStructureFieldRule(req: Request, row: SalaryStructureRow): SalaryStructureRow {
  const rule = getFieldRule(req, 'payroll', 'view');
  if (canSeeField(rule, 'base_salary')) return row;
  return { ...row, components: row.components.map((c) => ({ ...c, amount: null, percentOfBase: null })) };
}

export class SalaryStructureController {
  // GET /api/salary-structures
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await salaryStructureService.list(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows.map((r) => applyStructureFieldRule(req, r)) });
    } catch (error) {
      logApiError(req, 'salary-structures.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load salary structures')));
    }
  }

  // GET /api/salary-structures/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await salaryStructureService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Salary structure not found'));
        return;
      }
      res.json({ success: true, data: applyStructureFieldRule(req, row) });
    } catch (error) {
      logApiError(req, 'salary-structures.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load salary structure')));
    }
  }

  // POST /api/salary-structures
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await salaryStructureService.create(
        { name: body.name, description: body.description, components: Array.isArray(body.components) ? body.components : undefined },
        req.user!.workspaceId!,
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Salary structure created', data: applyStructureFieldRule(req, row) });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create salary structure');
    }
  }

  // PATCH/PUT /api/salary-structures/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await salaryStructureService.update(req.params.id as string, req.user!.workspaceId!, req.body ?? {}, getDb(req));
      res.json({ success: true, message: 'Salary structure updated', data: applyStructureFieldRule(req, row) });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update salary structure';
      res.status(message === 'Salary structure not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // PUT /api/salary-structures/:id/components — replace the full component set
  async setComponents(req: Request, res: Response): Promise<void> {
    try {
      const components = req.body?.components;
      if (!Array.isArray(components)) {
        res.status(400).json(errorResponse('components must be an array'));
        return;
      }
      const row = await salaryStructureService.setComponents(req.params.id as string, req.user!.workspaceId!, components, getDb(req));
      res.json({ success: true, message: 'Structure components updated', data: applyStructureFieldRule(req, row) });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to update structure components');
    }
  }

  // DELETE /api/salary-structures/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await salaryStructureService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Salary structure deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete salary structure';
      res.status(message === 'Salary structure not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const salaryStructureController = new SalaryStructureController();
export default salaryStructureController;
