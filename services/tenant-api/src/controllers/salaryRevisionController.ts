import type { Request, Response } from 'express';
import { salaryRevisionService } from '../services/salaryRevisionService';
import { auditService } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';

export class SalaryRevisionController {
  // GET /api/salary-revisions
  async list(req: Request, res: Response): Promise<void> {
    try {
      const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
      const rows = await salaryRevisionService.list(req.user!.workspaceId!, getDb(req), employeeId);
      res.json({ success: true, data: rows });
    } catch (error) {
      logApiError(req, 'salary-revisions.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load salary revisions')));
    }
  }

  // POST /api/salary-revisions
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const row = await salaryRevisionService.create(
        {
          employeeId: body.employeeId,
          salary: Number(body.salary),
          currencyId: body.currencyId,
          effectiveDate: body.effectiveDate,
          reason: body.reason,
          notes: body.notes,
        },
        req.user!.workspaceId!,
        getDb(req),
      );
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Create', 'SalaryRevision', row.id, `Salary revision for ${row.employeeName}`)
        .catch(() => null);
      res.status(201).json({ success: true, message: 'Salary revision recorded', data: row });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to record salary revision'));
    }
  }
}

const salaryRevisionController = new SalaryRevisionController();
export default salaryRevisionController;
