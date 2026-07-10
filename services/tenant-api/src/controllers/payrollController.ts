import type { Request, Response } from 'express';
import { payrollService } from '../services/payrollService';
import { auditService } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class PayrollController {
  // GET /api/payroll
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await payrollService.list(req.user!.workspaceId!, getDb(req));
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'payroll.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load payroll runs')));
    }
  }

  // GET /api/payroll/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const row = await payrollService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Payroll run not found'));
        return;
      }
      res.json({ success: true, data: row });
    } catch (error) {
      logApiError(req, 'payroll.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load payroll run')));
    }
  }

  // POST /api/payroll
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await payrollService.create(
        { period: body.period, type: body.type, runDate: body.runDate },
        req.user!.workspaceId!,
        getDb(req),
      );
      auditService.log(getDb(req), auditService.fromReq(req), 'Create', 'PayrollRun', row.id, `Created payroll run ${row.period}`).catch(() => null);
      res.status(201).json({ success: true, message: 'Payroll run created', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to create payroll run'));
    }
  }

  // DELETE /api/payroll/:id
  async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      await payrollService.softDelete(id, req.user!.workspaceId!, getDb(req));
      res.json({ success: true, message: 'Payroll run deleted', data: { id } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete payroll run';
      res.status(message === 'Payroll run not found' ? 404 : 400).json(errorResponse(message));
    }
  }

  // PATCH/PUT /api/payroll/:id — generic status-change entry point
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const db = getDb(req);
      const row = await payrollService.update(id, req.body ?? {}, req.user!.workspaceId!, db);
      auditService.log(db, auditService.fromReq(req), 'Update', 'PayrollRun', id, `Payroll run set to ${row.status}`).catch(() => null);
      res.json({ success: true, message: 'Payroll run updated', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to update payroll run'));
    }
  }

  // POST /api/payroll/:id/generate — builds PayrollItem rows from EmployeeCompensation, DRAFT → PROCESSING
  async generate(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const db = getDb(req);
      const row = await payrollService.generate(id, req.user!.workspaceId!, db);
      auditService.log(db, auditService.fromReq(req), 'Update', 'PayrollRun', id, `Generated ${row.employeeCount} payslip(s)`).catch(() => null);
      res.json({ success: true, message: 'Payroll run generated', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to generate payroll run'));
    }
  }

  // POST /api/payroll/:id/approve | mark-paid | reopen
  async transition(req: Request, res: Response, next: 'APPROVED' | 'PAID' | 'DRAFT'): Promise<void> {
    try {
      const id = req.params.id as string;
      const db = getDb(req);
      const row = await payrollService.transitionStatus(id, next, req.user!.workspaceId!, db);
      auditService.log(db, auditService.fromReq(req), 'Update', 'PayrollRun', id, `Payroll run set to ${next}`).catch(() => null);
      res.json({ success: true, message: `Payroll run set to ${next.toLowerCase()}`, data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to update payroll run status'));
    }
  }
}

const payrollController = new PayrollController();
export default payrollController;
