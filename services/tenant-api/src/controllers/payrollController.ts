import type { Request, Response } from 'express';
import { payrollService, type PayrollRunRow, type PayrollItemRow, type PayrollItemComponentRow } from '../services/payrollService';
import { auditService } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { disallowedWriteFields, expandFieldRule, filterFields, getFieldRule, type FieldRule } from '../utils/fieldAccess';

const PAYROLL_READ_FIELD_MAP: Record<string, readonly string[]> = {
  base_salary: ['grossTotal', 'grossPay'],
  deductions: ['deductionsTotal'],
  net_pay: ['netTotal', 'netPay'],
  bank_account: ['bankAccount'],
  period: ['period'],
  status: ['status'],
};

const PAYROLL_WRITE_FIELD_MAP: Record<string, readonly string[]> = {
  base_salary: ['grossTotal', 'grossPay'],
  deductions: ['deductionsTotal'],
  net_pay: ['netTotal', 'netPay'],
  bank_account: ['bankAccount'],
  period: ['period'],
  status: ['status'],
};

const PAYROLL_READ_ALWAYS_KEEP = [
  'id', 'workspaceId', 'period', 'type', 'status', 'runDate', 'employeeCount',
  'createdAt', 'updatedAt', 'deletedAt', 'employeeId', 'payrollRunId', 'employee', 'components'
];

const PAYROLL_WRITE_ALWAYS_ALLOW = [
  'period', 'type', 'runDate', 'status'
];

function isConcreteFieldVisible(field: string, rule: FieldRule): boolean {
  if (rule.mode === 'all') return true;
  if ((rule.mode as string) === 'none') return false;
  if (rule.mode === 'include') {
    return rule.list.includes(field);
  }
  // exclude
  return !rule.list.includes(field);
}

function shouldKeepComponentAmount(componentType: string, rule: FieldRule): boolean {
  if (!isConcreteFieldVisible('netPay', rule)) return false;
  if (componentType === 'EARNING') {
    return isConcreteFieldVisible('grossPay', rule);
  }
  return isConcreteFieldVisible('deductionsTotal', rule);
}

function filterPayroll(data: PayrollRunRow[], rule: FieldRule): any[];
function filterPayroll(data: PayrollRunRow, rule: FieldRule): any;
function filterPayroll(data: PayrollRunRow | PayrollRunRow[], rule: FieldRule): any {
  if (!data) return data;
  if (Array.isArray(data)) {
    return data.map((d) => filterPayrollOne(d, rule));
  }
  return filterPayrollOne(data, rule);
}

function filterPayrollOne(run: PayrollRunRow, rule: FieldRule): any {
  const filtered = filterFields(run, rule, PAYROLL_READ_ALWAYS_KEEP) as any;
  if (run.items && Array.isArray(run.items)) {
    filtered.items = run.items.map((item: PayrollItemRow) => {
      const filteredItem = filterFields(item, rule, PAYROLL_READ_ALWAYS_KEEP) as any;
      if (item.components && Array.isArray(item.components)) {
        filteredItem.components = item.components.map((c: PayrollItemComponentRow) => {
          const keepAmount = shouldKeepComponentAmount(c.componentType, rule);
          const alwaysKeepKeys = [...PAYROLL_READ_ALWAYS_KEEP, 'componentId', 'componentName', 'componentCode', 'componentType'];
          if (keepAmount) {
            alwaysKeepKeys.push('amount');
          }
          return filterFields(c, rule, alwaysKeepKeys);
        });
      }
      return filteredItem;
    });
  }
  return filtered;
}

export class PayrollController {
  // GET /api/payroll
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await payrollService.list(req.user!.workspaceId!, getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), PAYROLL_READ_FIELD_MAP);
      res.json({ success: true, data: filterPayroll(rows, rule) });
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
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), PAYROLL_READ_FIELD_MAP);
      res.json({ success: true, data: filterPayroll(row, rule) });
    } catch (error) {
      logApiError(req, 'payroll.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load payroll run')));
    }
  }

  // POST /api/payroll
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const createRule = expandFieldRule(getFieldRule(req, 'payroll', 'create'), PAYROLL_WRITE_FIELD_MAP);
      const violations = disallowedWriteFields(body, createRule, PAYROLL_WRITE_ALWAYS_ALLOW);
      if (violations.length > 0) {
        res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`));
        return;
      }
      const row = await payrollService.create(
        { period: body.period, type: body.type, runDate: body.runDate },
        req.user!.workspaceId!,
        getDb(req),
      );
      auditService.log(getDb(req), auditService.fromReq(req), 'Create', 'PayrollRun', row.id, `Created payroll run ${row.period}`).catch(() => null);
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), PAYROLL_READ_FIELD_MAP);
      res.status(201).json({ success: true, message: 'Payroll run created', data: filterPayroll(row, rule) });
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
      const editRule = expandFieldRule(getFieldRule(req, 'payroll', 'edit'), PAYROLL_WRITE_FIELD_MAP);
      const violations = disallowedWriteFields(req.body ?? {}, editRule, PAYROLL_WRITE_ALWAYS_ALLOW);
      if (violations.length > 0) {
        res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`));
        return;
      }
      const db = getDb(req);
      const row = await payrollService.update(id, req.body ?? {}, req.user!.workspaceId!, db);
      auditService.log(db, auditService.fromReq(req), 'Update', 'PayrollRun', id, `Payroll run set to ${row.status}`).catch(() => null);
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), PAYROLL_READ_FIELD_MAP);
      res.json({ success: true, message: 'Payroll run updated', data: filterPayroll(row, rule) });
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
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), PAYROLL_READ_FIELD_MAP);
      res.json({ success: true, message: 'Payroll run generated', data: filterPayroll(row, rule) });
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
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), PAYROLL_READ_FIELD_MAP);
      res.json({ success: true, message: `Payroll run set to ${next.toLowerCase()}`, data: filterPayroll(row, rule) });
    } catch (error) {
      res.status(400).json(errorResponse(error instanceof Error ? error.message : 'Failed to update payroll run status'));
    }
  }
}

const payrollController = new PayrollController();
export default payrollController;
