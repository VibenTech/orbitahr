import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { payrollComponentService } from '../services/payrollComponentService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class PayrollComponentController {
  // GET /api/payroll-components
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await payrollComponentService.list(getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'payroll-components.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load payroll components')));
    }
  }

  // GET /api/payroll-components/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await payrollComponentService.getById(req.params.id as string, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Payroll component not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'payroll-components.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load payroll component')));
    }
  }

  // POST /api/payroll-components
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await payrollComponentService.create(
        {
          code: body.code,
          name: body.name,
          type: body.type,
          calcType: body.calcType,
          defaultAmount: body.defaultAmount !== undefined ? Number(body.defaultAmount) : undefined,
          defaultPercent: body.defaultPercent !== undefined ? Number(body.defaultPercent) : undefined,
          formula: body.formula,
          taxSchemeId: body.taxSchemeId,
          taxable: body.taxable,
          sortOrder: body.sortOrder,
        },
        getDb(req),
      );
      res.status(201).json({ success: true, message: 'Payroll component created', data: row });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create payroll component');
    }
  }

  // PATCH/PUT /api/payroll-components/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const row = await payrollComponentService.update(req.params.id as string, req.body ?? {}, getDb(req));
      res.json({ success: true, message: 'Payroll component updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update payroll component';
      res.status(message === 'Payroll component not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // DELETE /api/payroll-components/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await payrollComponentService.softDelete(id, getDb(req));
      res.json({ success: true, message: 'Payroll component deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete payroll component';
      res.status(message === 'Payroll component not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // POST /api/payroll-components/bulk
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
      const count = await payrollComponentService.bulkAction(ids, action, getDb(req));
      res.json({ success: true, message: `Bulk ${action} complete`, data: { count } });
    } catch (error) {
      logApiError(req, 'payroll-components.bulk', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Bulk action failed')));
    }
  }
}

const payrollComponentController = new PayrollComponentController();
export default payrollComponentController;
