import type { Request, Response } from 'express';
import { sendCrudError } from '../utils/httpError';
import { payrollService, type PayrollRunRow, type PayrollItemRow, type PayrollItemComponentRow, type PayslipData } from '../services/payrollService';
import { streamPayslipPdf } from '../services/payslipPdfService';
import { auditService } from '../services/auditService';
import { hasPermission } from '../utils/hasPermission';
import { getDb, getTenantSlug } from '../utils/getDb';
import { errorResponse } from '../utils/response';
import { logApiError } from '../lib/logger';
import { publicServerErrorMessage } from '../utils/publicError';
import { disallowedWriteFields, expandFieldRule, filterFields, getFieldRule, getOwnFieldRule, type FieldRule } from '../utils/fieldAccess';
import { loadModulePolicy } from '../utils/fieldPolicyLoader';
import { isEmployeeInScope, resolveEmployeeScope, type EmployeeScopeContext } from '../utils/employeeScope';
import { jsonToCsv } from '../utils/csv';
import { filterPayslip, canDownloadPayslip, redactPayslipForPdf } from '../utils/payslipAccess';

const PAYROLL_READ_ALWAYS_KEEP = [
  'id', 'workspaceId', 'period', 'type', 'status', 'runDate', 'employeeCount',
  'createdAt', 'updatedAt', 'deletedAt', 'employeeId', 'payrollRunId', 'employee', 'components'
];

const PAYROLL_WRITE_ALWAYS_ALLOW = [
  'period', 'type', 'runDate', 'status'
];

function isConcreteFieldVisible(field: string, rule: FieldRule): boolean {
  if (rule.mode === 'all') return true;
  if (rule.mode === 'include') {
    return rule.list.includes(field);
  }
  // exclude
  return !rule.list.includes(field);
}

function shouldKeepComponentAmount(componentType: string, rule: FieldRule): boolean {
  if (componentType === 'EARNING') {
    return isConcreteFieldVisible('grossPay', rule) || isConcreteFieldVisible('base_salary', rule);
  }
  return isConcreteFieldVisible('deductionsTotal', rule) || isConcreteFieldVisible('net_pay', rule);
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

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Only workspace-wide payroll viewers (HR/finance) see a run still being
 * prepared. Employees and managers see it once it is approved, so a draft
 * figure can't reach anyone mid-review.
 */
function isRunVisible(status: string, ctx: EmployeeScopeContext): boolean {
  return ctx.employeeIds === null || status === 'approved' || status === 'paid';
}

/**
 * Second RBAC layer. `requirePermission('payroll:view')` only proves the caller
 * may open the module; the row scope they hold it at (own/team/department/all)
 * still has to be applied, or a line manager with `payroll:view` reads every
 * executive's net pay and bank account off the run's items.
 *
 * A PayrollRun header is a workspace-level batch, so the run itself stays
 * visible — but the per-employee items are narrowed, and the totals are
 * re-derived from what survives. Without that, an 'own'-scoped employee still
 * reads the company-wide payroll cost straight off the header.
 *
 * Returns null for a run the caller may not see yet.
 */
function applyRowScope(run: PayrollRunRow, ctx: EmployeeScopeContext): PayrollRunRow | null {
  if (!isRunVisible(run.status, ctx)) return null;
  if (ctx.employeeIds === null) return run; // 'all' — nothing to narrow
  const items = run.items.filter((i) => isEmployeeInScope(ctx, i.employeeId));
  return {
    ...run,
    items,
    employeeCount: items.length,
    grossTotal: round2(items.reduce((s, i) => s + i.grossPay, 0)),
    deductionsTotal: round2(items.reduce((s, i) => s + i.deductionsTotal, 0)),
    netTotal: round2(items.reduce((s, i) => s + i.netPay, 0)),
  };
}

/**
 * Shared guard for both payslip endpoints: fetch the slip, then apply the
 * caller's row scope. An employee holding `payroll:view` at 'own' can pull their
 * own payslip and nobody else's. Answers the response and returns null when
 * access is refused.
 *
 * Module-level, not a method: the routes pass handlers unbound
 * (`controller.getPayslip`), so `this` is undefined inside them.
 */
async function loadScopedPayslip(req: Request, res: Response): Promise<PayslipData | null> {
  const scope = await resolveEmployeeScope(req, 'payroll', 'view');
  if (!scope) {
    res.status(403).json(errorResponse('Insufficient permissions'));
    return null;
  }
  const slip = await payrollService.getPayslip(req.params.itemId as string, req.user!.workspaceId!, getDb(req));
  if (!slip) {
    res.status(404).json(errorResponse('Payslip not found'));
    return null;
  }
  if (!isEmployeeInScope(scope, slip.employeeId)) {
    // 404, not 403: a scoped viewer must not be able to confirm that another
    // employee's payslip exists.
    res.status(404).json(errorResponse('Payslip not found'));
    return null;
  }
  if (!isRunVisible(slip.runStatus, scope)) {
    res.status(404).json(errorResponse('Payslip not found'));
    return null;
  }
  return slip;
}

/** The viewer's own slip keeps its bank account even if their role hides reports'. */
function payslipRule(req: Request, slip: PayslipData): FieldRule {
  const viewRule = slip.employeeId === req.user!.employeeId ? getOwnFieldRule : getFieldRule;
  return viewRule(req, 'payroll', 'view');
}

export class PayrollController {
  // GET /api/payroll
  async list(req: Request, res: Response): Promise<void> {
    try {
      const rows = await payrollService.list(req.user!.workspaceId!, getDb(req));
      const scope = await resolveEmployeeScope(req, 'payroll', 'view');
      if (!scope) {
        res.status(403).json(errorResponse('Insufficient permissions'));
        return;
      }
      const { read } = await loadModulePolicy(getTenantSlug(req), 'payroll', getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), read);
      const scoped = rows.flatMap((r) => applyRowScope(r, scope) ?? []);
      res.json({ success: true, data: filterPayroll(scoped, rule) });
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
      const scope = await resolveEmployeeScope(req, 'payroll', 'view');
      if (!scope) {
        res.status(403).json(errorResponse('Insufficient permissions'));
        return;
      }
      const visible = applyRowScope(row, scope);
      if (!visible) {
        res.status(404).json(errorResponse('Payroll run not found'));
        return;
      }
      const { read } = await loadModulePolicy(getTenantSlug(req), 'payroll', getDb(req));
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), read);
      res.json({ success: true, data: filterPayroll(visible, rule) });
    } catch (error) {
      logApiError(req, 'payroll.get', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load payroll run')));
    }
  }

  // POST /api/payroll
  async create(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};
      const { read, write } = await loadModulePolicy(getTenantSlug(req), 'payroll', getDb(req));
      const createRule = expandFieldRule(getFieldRule(req, 'payroll', 'create'), write);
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
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), read);
      res.status(201).json({ success: true, message: 'Payroll run created', data: filterPayroll(row, rule) });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to create payroll run');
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
      const detailEdit = req.body?.status === undefined;
      if (!hasPermission(req.user!, detailEdit ? 'payroll:edit' : 'payroll:approve')) {
        res.status(403).json(errorResponse(`You do not have permission to ${detailEdit ? 'edit' : 'approve'} payroll runs`));
        return;
      }
      const { read, write } = await loadModulePolicy(getTenantSlug(req), 'payroll', getDb(req));
      const editRule = expandFieldRule(getFieldRule(req, 'payroll', 'edit'), write);
      const violations = disallowedWriteFields(req.body ?? {}, editRule, PAYROLL_WRITE_ALWAYS_ALLOW);
      if (violations.length > 0) {
        res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`));
        return;
      }
      const db = getDb(req);
      const row = await payrollService.update(id, req.body ?? {}, req.user!.workspaceId!, db);
      auditService.log(db, auditService.fromReq(req), 'Update', 'PayrollRun', id, detailEdit ? `Payroll run details changed (${row.period})` : `Payroll run set to ${row.status}`).catch(() => null);
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), read);
      res.json({ success: true, message: 'Payroll run updated', data: filterPayroll(row, rule) });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to update payroll run');
    }
  }

  // POST /api/payroll/:id/generate — builds PayrollItem rows from EmployeeCompensation, DRAFT → PROCESSING
  async generate(req: Request, res: Response): Promise<void> {
    try {
      const id = req.params.id as string;
      const db = getDb(req);
      const row = await payrollService.generate(id, req.user!.workspaceId!, db);
      auditService.log(db, auditService.fromReq(req), 'Update', 'PayrollRun', id, `Generated ${row.employeeCount} payslip(s)`).catch(() => null);
      const { read } = await loadModulePolicy(getTenantSlug(req), 'payroll', db);
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), read);
      res.json({ success: true, message: 'Payroll run generated', data: filterPayroll(row, rule) });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to generate payroll run');
    }
  }

  // GET /api/payroll/items/:itemId/payslip — JSON, for the in-app viewer
  async getPayslip(req: Request, res: Response): Promise<void> {
    try {
      const slip = await loadScopedPayslip(req, res);
      if (!slip) return; // loadScopedPayslip already answered (404/403)
      const { read } = await loadModulePolicy(getTenantSlug(req), 'payroll', getDb(req));
      const rule = expandFieldRule(payslipRule(req, slip), read);
      res.json({ success: true, data: filterPayslip(slip, rule) });
    } catch (error) {
      logApiError(req, 'payroll.payslip', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load payslip')));
    }
  }

  // GET /api/payroll/items/:itemId/payslip.pdf — the downloadable document
  async getPayslipPdf(req: Request, res: Response): Promise<void> {
    try {
      const slip = await loadScopedPayslip(req, res);
      if (!slip) return;
      const db = getDb(req);
      const { read } = await loadModulePolicy(getTenantSlug(req), 'payroll', db);
      const rule = expandFieldRule(payslipRule(req, slip), read);
      if (!canDownloadPayslip(rule)) {
        res.status(403).json(errorResponse('Your field permissions do not allow downloading this payslip'));
        return;
      }
      const workspace = await db.workspace.findFirst({
        where: { id: req.user!.workspaceId! },
        select: { name: true },
      });
      auditService
        .log(db, auditService.fromReq(req), 'Export', 'PayrollItem', slip.itemId, `Downloaded payslip — ${slip.employeeName}, ${slip.period}`)
        .catch(() => null);
      streamPayslipPdf(redactPayslipForPdf(slip, rule), res, workspace?.name ?? 'Payslip');
    } catch (error) {
      logApiError(req, 'payroll.payslip.pdf', error);
      // Headers may already be on the wire once the PDF starts streaming; only
      // send a JSON error if nothing has been flushed yet.
      if (!res.headersSent) {
        res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to generate payslip')));
      } else {
        res.end();
      }
    }
  }

  // GET /api/payroll/:id/export — CSV of the run's payslips, row-scoped
  async exportRun(req: Request, res: Response): Promise<void> {
    try {
      const scope = await resolveEmployeeScope(req, 'payroll', 'view');
      if (!scope) {
        res.status(403).json(errorResponse('Insufficient permissions'));
        return;
      }
      const id = req.params.id as string;
      const workspaceId = req.user!.workspaceId!;
      const db = getDb(req);

      const run = await payrollService.getById(id, workspaceId, db);
      if (!run || !isRunVisible(run.status, scope)) {
        res.status(404).json(errorResponse('Payroll run not found'));
        return;
      }

      const slips = (await payrollService.listPayslips(id, workspaceId, db))
        .filter((s) => isEmployeeInScope(scope, s.employeeId));

      // Amount columns are dropped entirely for a viewer whose field policy
      // hides them — a CSV export must not become a way around the same
      // redaction the table applies.
      const rule = expandFieldRule(
        getFieldRule(req, 'payroll', 'view'),
        (await loadModulePolicy(getTenantSlug(req), 'payroll', db)).read,
      );
      const showGross = isConcreteFieldVisible('grossPay', rule);
      const showDeductions = isConcreteFieldVisible('deductionsTotal', rule);
      const showNet = isConcreteFieldVisible('netPay', rule);

      const columns = [
        { key: 'employeeName', label: 'Employee' },
        { key: 'employeeEmail', label: 'Email' },
        { key: 'department', label: 'Department' },
        { key: 'jobTitle', label: 'Job Title' },
        { key: 'period', label: 'Period' },
        { key: 'currencyCode', label: 'Currency' },
        ...(showGross ? [{ key: 'grossPay', label: 'Gross Pay' }] : []),
        ...(showDeductions ? [{ key: 'deductionsTotal', label: 'Deductions' }] : []),
        ...(showNet ? [{ key: 'netPay', label: 'Net Pay' }] : []),
        { key: 'runStatus', label: 'Status' },
      ];

      const csv = jsonToCsv(
        slips.map((s) => ({
          ...s,
          grossPay: s.grossPay.toFixed(2),
          deductionsTotal: s.deductionsTotal.toFixed(2),
          netPay: s.netPay.toFixed(2),
        })),
        columns,
      );

      const slug = run.period.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      auditService
        .log(db, auditService.fromReq(req), 'Export', 'PayrollRun', id, `Exported ${slips.length} payslip(s) — ${run.period}`)
        .catch(() => null);

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="payroll-${slug || id}.csv"`);
      res.send(csv);
    } catch (error) {
      logApiError(req, 'payroll.export', error);
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to export payroll run')));
    }
  }

  // POST /api/payroll/:id/approve | mark-paid | reopen
  async transition(req: Request, res: Response, next: 'APPROVED' | 'PAID' | 'DRAFT'): Promise<void> {
    try {
      const id = req.params.id as string;
      const db = getDb(req);
      const row = await payrollService.transitionStatus(id, next, req.user!.workspaceId!, db);
      auditService.log(db, auditService.fromReq(req), 'Update', 'PayrollRun', id, `Payroll run set to ${next}`).catch(() => null);
      const { read } = await loadModulePolicy(getTenantSlug(req), 'payroll', db);
      const rule = expandFieldRule(getFieldRule(req, 'payroll', 'view'), read);
      res.json({ success: true, message: `Payroll run set to ${next.toLowerCase()}`, data: filterPayroll(row, rule) });
    } catch (error) {
      sendCrudError(req, res, error, 'Failed to update payroll run status');
    }
  }
}

const payrollController = new PayrollController();
export default payrollController;
