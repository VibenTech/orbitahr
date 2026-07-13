import type { Prisma, PrismaClient, PayrollRunStatus, PayComponentType } from '@prisma/tenant-client';
import { taxSchemeService } from './taxSchemeService';

/* ────────────────────────────────────────────────────────────────────
   Payroll run service — component-based (enterprise schema).
   generate() builds PayrollItem + PayrollItemComponent rows from each
   active employee's current EmployeeCompensation (+ SalaryStructure
   components, with per-employee overrides winning). Status is a
   direct outcome value: DRAFT → PROCESSING (generated) → APPROVED →
   PAID, sequential only — matches the direct-mutation convention used
   elsewhere in this port (no generic ApprovalWorkflow wiring).

   Deferred in this pass (no schema support / out of scope): payslip
   PDF generation & emailing, FORMULA-calc evaluation (falls back to
   the component's defaultAmount).
──────────────────────────────────────────────────────────────────── */

const RUN_INCLUDE = {
  items: {
    include: {
      employee: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          departmentId: true,
          currency: { select: { code: true, symbol: true } },
        },
      },
      components: { include: { component: { select: { id: true, code: true, name: true, type: true } } } },
    },
  },
} satisfies Prisma.PayrollRunInclude;

type RunWithItems = Prisma.PayrollRunGetPayload<{ include: typeof RUN_INCLUDE }>;

const PAY_PERIODS_PER_YEAR: Record<string, number> = {
  MONTHLY: 12,
  SEMI_MONTHLY: 24,
  BIWEEKLY: 26,
  WEEKLY: 52,
};

const VALID_TRANSITIONS: Record<PayrollRunStatus, PayrollRunStatus[]> = {
  DRAFT: ['PROCESSING'],
  PROCESSING: ['APPROVED', 'DRAFT'],
  APPROVED: ['PAID'],
  PAID: [],
};

export interface PayrollItemComponentRow {
  id: string;
  componentId: string;
  componentCode: string;
  componentName: string;
  componentType: PayComponentType;
  /** Major currency units (e.g. dollars). */
  amount: number;
}

export interface PayrollItemRow {
  id: string;
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  currency: string | null;
  currencySymbol: string | null;
  /** Major currency units (e.g. dollars). */
  grossPay: number;
  /** Major currency units (e.g. dollars). */
  deductionsTotal: number;
  /** Major currency units (e.g. dollars). */
  netPay: number;
  bankAccount: string | null;
  components: PayrollItemComponentRow[];
}

export interface PayrollRunRow {
  id: string;
  period: string;
  type: string;
  /** Lowercase display status ("draft" | "processing" | "approved" | "paid"). */
  status: string;
  runDate: string;
  employeeCount: number;
  /** Major currency units (e.g. dollars). */
  grossTotal: number;
  /** Major currency units (e.g. dollars). */
  netTotal: number;
  /** Major currency units (e.g. dollars). */
  deductionsTotal: number;
  items: PayrollItemRow[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(r: RunWithItems): PayrollRunRow {
  return {
    id: r.id,
    period: r.period,
    type: r.type.toLowerCase(),
    status: r.status.toLowerCase(),
    runDate: r.runDate.toISOString(),
    employeeCount: r.employeeCount,
    grossTotal: r.grossTotal / 100,
    netTotal: r.netTotal / 100,
    deductionsTotal: r.deductionsTotal / 100,
    items: r.items.map((i) => ({
      id: i.id,
      employeeId: i.employeeId,
      employeeName: `${i.employee.firstName} ${i.employee.lastName}`.trim(),
      departmentId: i.employee.departmentId,
      currency: i.employee.currency?.code ?? null,
      currencySymbol: i.employee.currency?.symbol ?? null,
      grossPay: i.grossPay / 100,
      deductionsTotal: i.deductionsTotal / 100,
      netPay: i.netPay / 100,
      bankAccount: i.bankAccount,
      components: i.components.map((c) => ({
        id: c.id,
        componentId: c.componentId,
        componentCode: c.component.code,
        componentName: c.component.name,
        componentType: c.component.type,
        amount: c.amount / 100,
      })),
    })),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    deletedAt: r.deletedAt?.toISOString() ?? null,
  };
}

export interface CreateRunInput {
  period: string;
  type?: 'MONTHLY' | 'OFF_CYCLE';
  runDate?: string;
}

/** One resolved component line for a single employee, before persistence. */
interface ResolvedLine {
  componentId: string;
  type: PayComponentType;
  amount: number;
}

export class PayrollService {
  async list(workspaceId: string, db: PrismaClient): Promise<PayrollRunRow[]> {
    const rows = await db.payrollRun.findMany({
      where: { workspaceId, deletedAt: null },
      include: RUN_INCLUDE,
      orderBy: { runDate: 'desc' },
      take: 200,
    });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<PayrollRunRow | null> {
    const r = await db.payrollRun.findFirst({ where: { id, workspaceId, deletedAt: null }, include: RUN_INCLUDE });
    return r ? toRow(r) : null;
  }

  async create(input: CreateRunInput, workspaceId: string, db: PrismaClient): Promise<PayrollRunRow> {
    if (!input.period?.trim()) throw new Error('Period is required');
    const run = await db.payrollRun.create({
      data: {
        workspaceId,
        period: input.period.trim(),
        type: input.type ?? 'MONTHLY',
        runDate: input.runDate ? new Date(input.runDate) : new Date(),
        status: 'DRAFT',
      },
      include: RUN_INCLUDE,
    });
    return toRow(run);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.payrollRun.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true, status: true } });
    if (!existing) throw new Error('Payroll run not found');
    if (existing.status !== 'DRAFT') throw new Error('Only draft runs can be deleted');
    await db.payrollRun.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /** Resolve one employee's compensation into typed component lines. */
  private async resolveEmployeeLines(
    compensation: {
      id: string;
      baseSalary: number;
      payFrequency: string;
      structureId: string | null;
      overrides: Array<{ componentId: string; amount: number | null; percentOfBase: unknown }>;
    },
    db: PrismaClient,
  ): Promise<ResolvedLine[]> {
    if (!compensation.structureId) {
      // No structure assigned — fall back to a single unbroken base-salary line.
      // (No PayrollComponent to attach a breakdown row to.)
      return [];
    }
    const structureComponents = await db.salaryStructureComponent.findMany({
      where: { structureId: compensation.structureId },
      include: { component: true },
    });
    const overrideByComponent = new Map(compensation.overrides.map((o) => [o.componentId, o]));
    const periodsPerYear = PAY_PERIODS_PER_YEAR[compensation.payFrequency] ?? 12;

    const lines: ResolvedLine[] = [];
    for (const sc of structureComponents) {
      const override = overrideByComponent.get(sc.componentId);
      const calcType = sc.calcType ?? sc.component.calcType;
      const amount = override?.amount ?? sc.amount ?? sc.component.defaultAmount;
      const percent = override?.percentOfBase !== undefined && override?.percentOfBase !== null
        ? Number(override.percentOfBase)
        : (sc.percentOfBase !== null ? Number(sc.percentOfBase) : (sc.component.defaultPercent !== null ? Number(sc.component.defaultPercent) : null));

      let resolvedAmount = 0;
      if (calcType === 'FIXED') {
        // The "basic" pay head represents the employee's contracted base pay
        // itself — if no explicit amount is configured anywhere (override /
        // structure component / component default), it mirrors baseSalary
        // 1:1 rather than resolving to zero.
        resolvedAmount = amount ?? (sc.component.code === 'basic' ? compensation.baseSalary : 0);
      } else if (calcType === 'PERCENT_OF_BASE') {
        resolvedAmount = Math.round(compensation.baseSalary * ((percent ?? 0) / 100));
      } else if (calcType === 'PROGRESSIVE') {
        if (sc.component.taxSchemeId) {
          const scheme = await db.taxScheme.findFirst({
            where: { id: sc.component.taxSchemeId },
            include: { brackets: true },
          });
          if (scheme) {
            const annualIncome = compensation.baseSalary * periodsPerYear;
            const annualTax = taxSchemeService.calculateTax(
              scheme.brackets.map((b) => ({ id: b.id, lowerBound: b.lowerBound, upperBound: b.upperBound, ratePercent: Number(b.ratePercent), exemption: b.exemption })),
              annualIncome,
            );
            resolvedAmount = Math.round(annualTax / periodsPerYear);
          }
        }
      } else {
        // FORMULA — no expression engine in this pass; fall back to the
        // component's configured default so payroll can still be generated.
        resolvedAmount = amount ?? 0;
      }

      lines.push({ componentId: sc.componentId, type: sc.component.type, amount: resolvedAmount });
    }
    return lines;
  }

  /** Build/rebuild PayrollItem + PayrollItemComponent rows for every active,
   *  compensated employee in the workspace. Safe to call repeatedly on a
   *  DRAFT run (wipes and regenerates). Moves status DRAFT → PROCESSING. */
  async generate(runId: string, workspaceId: string, db: PrismaClient): Promise<PayrollRunRow> {
    const run = await db.payrollRun.findFirst({ where: { id: runId, workspaceId, deletedAt: null } });
    if (!run) throw new Error('Payroll run not found');
    if (run.status !== 'DRAFT') throw new Error('Only draft runs can be generated');

    const employees = await db.employee.findMany({
      where: { workspaceId, status: 'ACTIVE', deletedAt: null },
      select: {
        id: true,
        compensations: {
          where: { effectiveTo: null },
          select: {
            id: true, baseSalary: true, payFrequency: true, structureId: true,
            overrides: { select: { componentId: true, amount: true, percentOfBase: true } },
          },
          take: 1,
        },
      },
    });

    let grossTotal = 0;
    let deductionsTotal = 0;
    let netTotal = 0;
    let employeeCount = 0;

    await db.payrollItem.deleteMany({ where: { payrollRunId: runId } });

    for (const employee of employees) {
      const compensation = employee.compensations[0];
      if (!compensation) continue; // no compensation on file — cannot generate a payslip

      const lines = await this.resolveEmployeeLines(compensation, db);
      const gross = lines.filter((l) => l.type === 'EARNING').reduce((s, l) => s + l.amount, 0) || compensation.baseSalary;
      const deductions = lines.filter((l) => l.type === 'DEDUCTION' || l.type === 'TAX').reduce((s, l) => s + l.amount, 0);
      const net = gross - deductions;

      await db.payrollItem.create({
        data: {
          payrollRunId: runId,
          employeeId: employee.id,
          grossPay: gross,
          deductionsTotal: deductions,
          netPay: net,
          components: lines.length
            ? { create: lines.map((l) => ({ componentId: l.componentId, amount: l.amount })) }
            : undefined,
        },
      });

      grossTotal += gross;
      deductionsTotal += deductions;
      netTotal += net;
      employeeCount += 1;
    }

    const updated = await db.payrollRun.update({
      where: { id: runId },
      data: { status: 'PROCESSING', employeeCount, grossTotal, deductionsTotal, netTotal },
      include: RUN_INCLUDE,
    });
    return toRow(updated);
  }

  /** Generic PATCH entry point — the module UI's row/bulk status-change
   *  actions send `{status}` directly rather than hitting the dedicated
   *  generate/approve/mark-paid/reopen routes. Delegates to
   *  transitionStatus so both paths share one rule set. */
  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<PayrollRunRow> {
    if (typeof patch.status !== 'string') throw new Error('A valid status is required');
    const upper = patch.status.trim().toUpperCase();
    const valid = (['DRAFT', 'PROCESSING', 'APPROVED', 'PAID'] as const).includes(upper as PayrollRunStatus);
    if (!valid) throw new Error('A valid status (draft, processing, approved, or paid) is required');
    return this.transitionStatus(id, upper as PayrollRunStatus, workspaceId, db);
  }

  async transitionStatus(id: string, next: PayrollRunStatus, workspaceId: string, db: PrismaClient): Promise<PayrollRunRow> {
    const existing = await db.payrollRun.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { status: true } });
    if (!existing) throw new Error('Payroll run not found');
    if (existing.status === next) {
      const unchanged = await db.payrollRun.update({ where: { id }, data: {}, include: RUN_INCLUDE });
      return toRow(unchanged);
    }
    if (!VALID_TRANSITIONS[existing.status].includes(next)) {
      throw new Error(`Cannot transition payroll run from ${existing.status} to ${next}`);
    }
    const updated = await db.payrollRun.update({ where: { id }, data: { status: next }, include: RUN_INCLUDE });
    return toRow(updated);
  }
}

export const payrollService = new PayrollService();
