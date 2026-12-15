import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { employeeCompensationService, type EmployeeCompensationRow } from '../services/employeeCompensationService';
import { auditService } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { getFieldRule, canSeeField } from '../utils/fieldAccess';
import { resolveEmployeeScope, isEmployeeInScope } from '../utils/employeeScope';
import { isDecidingOwnRequest, OWN_PAY } from '../utils/ownDecision';

/* RBAC-B3: EmployeeCompensation carries per-employee pay figures but is
   gated only by payroll:view/edit, which the Role Builder can scope down
   (e.g. to 'team'). Reuse the payroll module's field catalog (base_salary,
   deductions) to strip amounts a scoped viewer isn't permitted to see —
   the same catalog ids PayrollRun already enforces via PAYROLL_READ_FIELD_MAP. */
function applyCompensationFieldRule(req: Request, row: EmployeeCompensationRow): EmployeeCompensationRow {
  const rule = getFieldRule(req, 'payroll', 'view');
  const canSeeBase = canSeeField(rule, 'base_salary');
  const canSeeDeductions = canSeeField(rule, 'deductions');
  if (canSeeBase && canSeeDeductions) return row;
  return {
    ...row,
    baseSalary: canSeeBase ? row.baseSalary : null,
    currency: canSeeBase ? row.currency : null,
    currencyId: canSeeBase ? row.currencyId : null,
    currencySymbol: canSeeBase ? row.currencySymbol : null,
    overrides: canSeeDeductions
      ? row.overrides
      : row.overrides.map((o) => ({ ...o, amount: null, percentOfBase: null })),
  } as EmployeeCompensationRow;
}

const OUT_OF_SCOPE = 'Access denied: employee out of scope';

export class EmployeeCompensationController {
  // GET /api/employee-compensation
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
      const rows = await employeeCompensationService.list(req.user!.workspaceId!, getDb(req), employeeId);
      // A 'team'/'department'/'own' payroll viewer sees only the pay records of
      // employees inside their scope — the module gate alone would expose all.
      const visible = rows.filter((r) => isEmployeeInScope(scope, r.employeeId));
      res.json({ success: true, data: visible.map((r) => applyCompensationFieldRule(req, r)) });
    } catch (error) {
      logApiError(req, 'employee-compensation.list', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load compensation records')));
    }
  }

  // GET /api/employee-compensation/:id
  async getById(req: Request, res: Response): Promise<void> {
    try {
      const scope = await resolveEmployeeScope(req, 'payroll', 'view');
      if (!scope) {
        res.status(403).json(errorResponse('Insufficient permissions'));
        return;
      }
      const row = await employeeCompensationService.getById(req.params.id as string, req.user!.workspaceId!, getDb(req));
      if (!row) {
        res.status(404).json(errorResponse('Compensation record not found'));
        return;
      }
      // 404, not 403 — an out-of-scope record's existence isn't the caller's business.
      if (!isEmployeeInScope(scope, row.employeeId)) {
        res.status(404).json(errorResponse('Compensation record not found'));
        return;
      }
      res.json({ success: true, data: applyCompensationFieldRule(req, row) });
    } catch (error) {
      logApiError(req, 'employee-compensation.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load compensation record')));
    }
  }

  // POST /api/employee-compensation
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const scope = await resolveEmployeeScope(req, 'payroll', 'edit');
      if (!scope) {
        res.status(403).json(errorResponse('Insufficient permissions'));
        return;
      }
      if (!isEmployeeInScope(scope, body.employeeId)) {
        res.status(403).json(errorResponse(OUT_OF_SCOPE));
        return;
      }
      if (isDecidingOwnRequest(req.user!, body.employeeId)) {
        res.status(403).json(errorResponse(OWN_PAY));
        return;
      }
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
      res.status(201).json({ success: true, message: 'Compensation record created', data: applyCompensationFieldRule(req, row) });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create compensation record');
    }
  }

  // PATCH/PUT /api/employee-compensation/:id
  async update(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const body = req.body ?? {};
      const scope = await resolveEmployeeScope(req, 'payroll', 'edit');
      if (!scope) {
        res.status(403).json(errorResponse('Insufficient permissions'));
        return;
      }
      const target = await employeeCompensationService.getById(id, req.user!.workspaceId!, getDb(req));
      if (!target) {
        res.status(404).json(errorResponse('Compensation record not found'));
        return;
      }
      if (!isEmployeeInScope(scope, target.employeeId)) {
        res.status(403).json(errorResponse(OUT_OF_SCOPE));
        return;
      }
      if (isDecidingOwnRequest(req.user!, target.employeeId)) {
        res.status(403).json(errorResponse(OWN_PAY));
        return;
      }
      if (Array.isArray(body.overrides)) {
        const row = await employeeCompensationService.setOverrides(id, body.overrides, req.user!.workspaceId!, getDb(req));
        res.json({ success: true, message: 'Compensation overrides updated', data: applyCompensationFieldRule(req, row) });
        return;
      }
      const row = await employeeCompensationService.update(id, body, req.user!.workspaceId!, getDb(req));
      auditService
        .log(getDb(req), auditService.fromReq(req), 'Update', 'EmployeeCompensation', id, `Updated compensation for ${row.employeeName}`)
        .catch(() => null);
      res.json({ success: true, message: 'Compensation record updated', data: applyCompensationFieldRule(req, row) });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update compensation record';
      res.status(message === 'Compensation record not found' ? 404 : 400).json(errorResponse(message));
    }
  }
}

const employeeCompensationController = new EmployeeCompensationController();
export default employeeCompensationController;
