import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { salaryRevisionService } from '../services/salaryRevisionService';
import { auditService } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { getFieldRule, canSeeField } from '../utils/fieldAccess';
import { resolveEmployeeScope, isEmployeeInScope } from '../utils/employeeScope';
import { isDecidingOwnRequest, OWN_PAY } from '../utils/ownDecision';

const OUT_OF_SCOPE = 'Access denied: employee out of scope';

export class SalaryRevisionController {
  // GET /api/salary-revisions
  async list(req: Request, res: Response): Promise<void> {
    try {
      const scope = await resolveEmployeeScope(req, 'payroll', 'view');
      if (!scope) {
        res.status(403).json(errorResponse('Insufficient permissions'));
        return;
      }
      const employeeId = typeof req.query.employeeId === 'string' ? req.query.employeeId : undefined;
      if (employeeId && !isEmployeeInScope(scope, employeeId)) {
        res.status(403).json(errorResponse(OUT_OF_SCOPE));
        return;
      }
      const rows = await salaryRevisionService.list(req.user!.workspaceId!, getDb(req), employeeId);
      const canSeeBase = canSeeField(getFieldRule(req, 'payroll', 'view'), 'base_salary');
      const visible = rows.filter((r) => isEmployeeInScope(scope, r.employeeId));
      res.json({ success: true, data: canSeeBase ? visible : visible.map((r) => ({ ...r, salary: null, changePercent: null })) });
    } catch (error) {
      logApiError(req, 'salary-revisions.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load salary revisions')));
    }
  }

  // POST /api/salary-revisions
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const scope = await resolveEmployeeScope(req, 'payroll', 'edit');
      if (!scope || !isEmployeeInScope(scope, body.employeeId)) {
        res.status(403).json(errorResponse(OUT_OF_SCOPE));
        return;
      }
      if (isDecidingOwnRequest(req.user!, body.employeeId)) {
        res.status(403).json(errorResponse(OWN_PAY));
        return;
      }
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
      sendCrudError(req, res, error, 'Failed to record salary revision');
    }
  }
}

const salaryRevisionController = new SalaryRevisionController();
export default salaryRevisionController;
