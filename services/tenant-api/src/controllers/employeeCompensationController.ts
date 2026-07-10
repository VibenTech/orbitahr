import type { Request, Response } from 'express';
import { employeeCompensationService } from '../services/employeeCompensationService';
import { auditService } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class EmployeeCompensationController {
  // GET /api/employee-compensation
  async list(req: Request, res: Response): Promise<void> {
    try {
      const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
      const rows = await employeeCompensationService.list(req.user!.workspaceId!, getDb(req), employeeId);
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'employee-compensation.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load compensation records')));
    }
  }

  // GET /api/employee-compensation/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await employeeCompensationService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Compensation record not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'employee-compensation.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load compensation record')));
    }
  }

  // POST /api/employee-compensation
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await employeeCompensationService.create(
        {
          employeeId: body.employeeId,
          structureId: body.structureId,
          baseSalary: Number(body.baseSalary),
          payFrequency: body.payFrequency,
          currencyId: body.currencyId,
          effectiveFrom: body.effectiveFrom,
          reason: body.reason,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'EmployeeCompensation', row.id, `Set compensation for ${row.employeeName}`)
        .catch(() => null);
      res.status(201).json({ success: true, message: 'Compensation record created', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to create compensation record'));
    }
  }

  // PATCH/PUT /api/employee-compensation/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const body = req.body ?? {};
      if (Array.isArray(body.overrides)) {
        const row = await employeeCompensationService.setOverrides(id, body.overrides, req.user!.workspaceId!, getDb(req));
        res.json({ success: true, message: 'Compensation overrides updated', data: row });
        return;
      }
      const row = await employeeCompensationService.update(id, body, req.user!.workspaceId!, getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'EmployeeCompensation', id, `Updated compensation for ${row.employeeName}`)
        .catch(() => null);
      res.json({ success: true, message: 'Compensation record updated', data: row });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update compensation record';
      res.status(message === 'Compensation record not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const employeeCompensationController = new EmployeeCompensationController();
export default employeeCompensationController;
