import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient, PayrollRunStatus, PayComponentType } from '@prisma/tenant-client';
import { taxSchemeService, type TaxBracketRow } from './taxSchemeService';
import { evaluateFormula, FormulaError } from '../utils/formula';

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

/** The pay head that stands for the employee's contracted base pay. A FIXED
 *  component with this code and no configured amount mirrors baseSalary; any
 *  other unconfigured fixed earning is a misconfiguration, not a zero. */
const BASE_PAY_CODE = 'basic';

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
  /** The currency every payslip in this run is denominated in. A run is
   *  single-currency by construction (generate() refuses a mixed one), so the
   *  totals below are unambiguous. Null when the run has no payslips yet. */
  currency: string | null;
  currencySymbol: string | null;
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
    // Every payslip in a run shares one currency (see generate()), so the first
    // item speaks for all of them.
    currency: r.items[0]?.employee.currency?.code ?? null,
    currencySymbol: r.items[0]?.employee.currency?.symbol ?? null,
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

/** Round monetary component amounts while preserving their rounded aggregate.
 * Floors each value first, then assigns the remaining cents to the largest
 * fractional remainders. The stable index tie-break makes payroll runs fully
 * deterministic.
 *
 * Performance: Single O(N) pass computes floor, raw sum, rounded sum, and remainder
 * objects at once, avoiding 4 redundant array iterations and repeated Math.floor calls. */
export function roundAmountsPreservingTotal(amounts: readonly number[]): number[] {
  const len = amounts.length;
  const rounded = new Array<number>(len);
  let totalRaw = 0;
  let sumRounded = 0;
  const byRemainder: Array<{ index: number; remainder: number }> = new Array(len);

  for (let i = 0; i < len; i++) {
    const amount = amounts[i]!;
    if (!Number.isFinite(amount)) {
      throw new Error('Cannot round a non-finite payroll component amount');
    }
    const fl = Math.floor(amount);
    rounded[i] = fl;
    totalRaw += amount;
    sumRounded += fl;
    byRemainder[i] = { index: i, remainder: amount - fl };
  }

  const target = Math.round(totalRaw);
  const centsToAssign = target - sumRounded;

  byRemainder.sort((a, b) => b.remainder - a.remainder || a.index - b.index);

  for (let i = 0; i < centsToAssign; i += 1) {
    const candidate = byRemainder[i];
    if (!candidate) throw new Error('Payroll rounding allocation exceeded component count');
    rounded[candidate.index] = (rounded[candidate.index] ?? 0) + 1;
  }
  return rounded;
}

/** Reconcile component amounts per component type.
 *
 * Performance: Single O(N) pass groups line indices by type into a Map, eliminating
 * flatMap array allocations per component type during payroll generation. */
export function reconcileComponentAmounts(
  lines: ReadonlyArray<{ type: PayComponentType; rawAmount: number }>,
): number[] {
  const len = lines.length;
  const result = new Array<number>(len).fill(0);
  const indexesByType = new Map<PayComponentType, number[]>();

  for (let i = 0; i < len; i++) {
    const type = lines[i]!.type;
    let list = indexesByType.get(type);
    if (!list) {
      list = [];
      indexesByType.set(type, list);
    }
    list.push(i);
  }

  for (const indexes of indexesByType.values()) {
    const amounts = new Array<number>(indexes.length);
    for (let i = 0; i < indexes.length; i++) {
      amounts[i] = lines[indexes[i]!]!.rawAmount;
    }
    const reconciled = roundAmountsPreservingTotal(amounts);
    for (let i = 0; i < indexes.length; i++) {
      result[indexes[i]!] = reconciled[i]!;
    }
  }

  return result;
}

const STRUCTURE_COMPONENT_INCLUDE = { component: true } satisfies Prisma.SalaryStructureComponentInclude;
type StructureComponentWithHead = Prisma.SalaryStructureComponentGetPayload<{ include: typeof STRUCTURE_COMPONENT_INCLUDE }>;

/** The employee's live compensation row, as selected by generate(). */
interface CompensationSnapshot {
  id: string;
  baseSalary: number;
  payFrequency: string;
  structureId: string | null;
  overrides: Array<{ componentId: string; amount: number | null; percentOfBase: unknown }>;
}

/** Every structure/tax row a generate() pass can touch, fetched once up front so
 *  resolving an employee's lines costs no further round-trips. */
interface PayrollRefData {
  /** structureId → its component rows, each with the master pay head. */
  componentsByStructure: Map<string, StructureComponentWithHead[]>;
  /** taxSchemeId → bracket ladder in cents (the unit the engine's math uses). */
  bracketsByScheme: Map<string, TaxBracketRow[]>;
}

/* ── Payslip ─────────────────────────────────────────────────────────
   One employee's slip for one run, grouped into the sections a payslip
   document actually prints. Amounts are major currency units. */

export interface PayslipLine {
  code: string;
  name: string;
  amount: number;
}

export interface PayslipData {
  itemId: string;
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  jobTitle: string | null;
  department: string | null;
  period: string;
  runDate: string;
  runStatus: string;
  currencyCode: string | null;
  currencySymbol: string | null;
  bankAccount: string | null;
  earnings: PayslipLine[];
  deductions: PayslipLine[];
  employerContributions: PayslipLine[];
  grossPay: number;
  deductionsTotal: number;
  netPay: number;
}

const PAYSLIP_INCLUDE = {
  payrollRun: { select: { id: true, period: true, runDate: true, status: true, workspaceId: true, deletedAt: true } },
  employee: {
    select: {
      id: true, firstName: true, lastName: true, email: true, jobTitle: true,
      department: { select: { name: true } },
      currency: { select: { code: true, symbol: true } },
    },
  },
  components: {
    include: { component: { select: { code: true, name: true, type: true, sortOrder: true } } },
  },
} satisfies Prisma.PayrollItemInclude;

type ItemWithPayslip = Prisma.PayrollItemGetPayload<{ include: typeof PAYSLIP_INCLUDE }>;

function toPayslip(item: ItemWithPayslip): PayslipData {
  const lines = [...item.components].sort(
    (a, b) => a.component.sortOrder - b.component.sortOrder || a.component.name.localeCompare(b.component.name),
  );
  const section = (...types: string[]): PayslipLine[] =>
    lines
      .filter((c) => types.includes(c.component.type))
      .map((c) => ({ code: c.component.code, name: c.component.name, amount: c.amount / 100 }));

  return {
    itemId: item.id,
    employeeId: item.employeeId,
    employeeName: `${item.employee.firstName} ${item.employee.lastName}`.trim(),
    employeeEmail: item.employee.email,
    jobTitle: item.employee.jobTitle,
    department: item.employee.department?.name ?? null,
    period: item.payrollRun.period,
    runDate: item.payrollRun.runDate.toISOString(),
    runStatus: item.payrollRun.status.toLowerCase(),
    currencyCode: item.employee.currency?.code ?? null,
    currencySymbol: item.employee.currency?.symbol ?? null,
    bankAccount: item.bankAccount,
    // TAX reduces the employee's pay; EMPLOYER_CONTRIBUTION is a company cost
    // and must never reduce net pay, so it prints in its own section — the same
    // split generate() uses when totalling.
    earnings: section('EARNING'),
    deductions: section('DEDUCTION', 'TAX'),
    employerContributions: section('EMPLOYER_CONTRIBUTION'),
    grossPay: item.grossPay / 100,
    deductionsTotal: item.deductionsTotal / 100,
    netPay: item.netPay / 100,
  };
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
    const period = input.period.trim();
    const type = input.type ?? 'MONTHLY';
    const runDate = input.runDate ? new Date(input.runDate) : new Date();
    await this.assertPeriodFree(period, type, workspaceId, db);

    // A period is unique even among deleted runs, so starting it again reuses the deleted draft, emptied.
    const run = await db.$transaction(async (tx) => {
      const deleted = await tx.payrollRun.findFirst({ where: { workspaceId, period, type, deletedAt: { not: null } }, select: { id: true } });
      if (!deleted) {
        return tx.payrollRun.create({ data: { workspaceId, period, type, runDate, status: 'DRAFT' }, include: RUN_INCLUDE });
      }
      await tx.payrollItem.deleteMany({ where: { payrollRunId: deleted.id } });
      return tx.payrollRun.update({ where: { id: deleted.id }, data: { runDate, status: 'DRAFT', deletedAt: null }, include: RUN_INCLUDE });
    });
    return toRow(run);
  }

  private async assertPeriodFree(period: string, type: 'MONTHLY' | 'OFF_CYCLE', workspaceId: string, db: PrismaClient, exceptId?: string): Promise<void> {
    const taken = await db.payrollRun.findFirst({
      where: { workspaceId, type, period: { equals: period, mode: 'insensitive' }, deletedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { period: true },
    });
    if (taken) throw new Error(`A ${type === 'MONTHLY' ? 'monthly' : 'off-cycle'} run for ${taken.period} already exists`);
  }

  /** Corrects a run's period, type or date. Once payslips exist these are printed on them, so only a draft can change. */
  private async updateDraft(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<PayrollRunRow> {
    const data: Prisma.PayrollRunUpdateManyMutationInput = {};
    if (typeof patch.period === 'string' && patch.period.trim()) data.period = patch.period.trim();
    if (patch.type === 'MONTHLY' || patch.type === 'OFF_CYCLE') data.type = patch.type;
    if (typeof patch.runDate === 'string') data.runDate = new Date(patch.runDate);
    if (Object.keys(data).length === 0) throw new Error('A valid period, type, run date or status is required');
    if (data.period || data.type) {
      const current = await db.payrollRun.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { period: true, type: true } });
      if (!current) throw new Error('Payroll run not found');
      await this.assertPeriodFree(String(data.period ?? current.period), patch.type === 'MONTHLY' || patch.type === 'OFF_CYCLE' ? patch.type : current.type, workspaceId, db, id);
    }
    const { count } = await db.payrollRun.updateMany({ where: { id, workspaceId, deletedAt: null, status: 'DRAFT' }, data });
    const run = await db.payrollRun.findFirst({ where: { id, workspaceId, deletedAt: null }, include: RUN_INCLUDE });
    if (!run) throw new Error('Payroll run not found');
    if (count === 0) throw new Error('Only draft runs can be edited. Reopen the run first.');
    return toRow(run);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.payrollRun.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true, status: true } });
    if (!existing) throw new Error('Payroll run not found');
    if (existing.status !== 'DRAFT') throw new Error('Only draft runs can be deleted');
    await db.payrollRun.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /** Fetch every structure component and tax ladder the run can touch, in two
   *  queries — regardless of headcount. */
  private async loadRefData(structureIds: string[], db: PrismaClient): Promise<PayrollRefData> {
    const componentsByStructure = new Map<string, StructureComponentWithHead[]>();
    const bracketsByScheme = new Map<string, TaxBracketRow[]>();
    if (structureIds.length === 0) return { componentsByStructure, bracketsByScheme };

    // sortOrder matters: components resolve in this order, and a FORMULA line
    // may reference the codes of lines resolved before it.
    const structureComponents = await db.salaryStructureComponent.findMany({
      where: { structureId: { in: structureIds } },
      include: STRUCTURE_COMPONENT_INCLUDE,
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    for (const sc of structureComponents) {
      const existing = componentsByStructure.get(sc.structureId);
      if (existing) existing.push(sc);
      else componentsByStructure.set(sc.structureId, [sc]);
    }

    const schemeIds = [...new Set(
      structureComponents
        .map((sc) => sc.component.taxSchemeId)
        .filter((id): id is string => Boolean(id)),
    )];
    if (schemeIds.length > 0) {
      const schemes = await db.taxScheme.findMany({ where: { id: { in: schemeIds } }, include: { brackets: true } });
      for (const scheme of schemes) {
        bracketsByScheme.set(scheme.id, scheme.brackets.map((b) => ({
          id: b.id,
          lowerBound: b.lowerBound,
          upperBound: b.upperBound,
          ratePercent: Number(b.ratePercent),
          exemption: b.exemption,
        })));
      }
    }
    return { componentsByStructure, bracketsByScheme };
  }

  /** Resolve one employee's compensation into typed component lines. Pure —
   *  everything it reads comes from the pre-fetched `ref`. */
  private resolveEmployeeLines(compensation: CompensationSnapshot, ref: PayrollRefData): ResolvedLine[] {
    if (!compensation.structureId) {
      // No structure assigned — fall back to a single unbroken base-salary line.
      // (No PayrollComponent to attach a breakdown row to.)
      return [];
    }
    const structureComponents = ref.componentsByStructure.get(compensation.structureId) ?? [];
    const overrideByComponent = new Map(compensation.overrides.map((o) => [o.componentId, o]));
    const periodsPerYear = PAY_PERIODS_PER_YEAR[compensation.payFrequency] ?? 12;

    // Variables a FORMULA line can reference. Major currency units — see
    // utils/formula.ts. Grows as each line resolves, so a formula sees every
    // component ordered before it, and nothing after (no forward references,
    // hence no cycles).
    const scope: Record<string, number> = {
      base: compensation.baseSalary / 100,
      periods: periodsPerYear,
      gross: 0,
    };
    let grossSoFar = 0;

    const lines: Array<ResolvedLine & { rawAmount: number }> = [];
    for (const sc of structureComponents) {
      const override = overrideByComponent.get(sc.componentId);
      const calcType = sc.calcType ?? sc.component.calcType;
      const amount = override?.amount ?? sc.amount ?? sc.component.defaultAmount;
      const percent = override?.percentOfBase !== undefined && override?.percentOfBase !== null
        ? Number(override.percentOfBase)
        : (sc.percentOfBase !== null ? Number(sc.percentOfBase) : (sc.component.defaultPercent !== null ? Number(sc.component.defaultPercent) : null));

      let rawAmount = 0;
      if (calcType === 'FIXED') {
        if (amount != null) {
          rawAmount = amount;
        } else if (sc.component.code === BASE_PAY_CODE) {
          // The "basic" pay head represents the employee's contracted base pay
          // itself, so with no explicit amount configured anywhere (override /
          // structure component / component default) it mirrors baseSalary 1:1.
          rawAmount = compensation.baseSalary;
        } else if (sc.component.type === 'EARNING') {
          // A FIXED *earning* with no amount configured anywhere is a
          // misconfiguration, and resolving it to 0 would silently underpay the
          // employee. Fail the run instead — a loud error beats a wrong payslip.
          throw new Error(
            `Component "${sc.component.code}" is a fixed earning with no amount configured. ` +
              `Set an amount on the component or on the salary structure` +
              `${sc.component.code === BASE_PAY_CODE ? '' : `, or code it "${BASE_PAY_CODE}" to mirror the base salary`}.`,
          );
        } else {
          // Deductions / taxes / employer contributions may legitimately be 0
          // in a given period (e.g. a loan repayment that has finished).
          rawAmount = 0;
        }
      } else if (calcType === 'PERCENT_OF_BASE') {
        // Same reasoning as a fixed earning with no amount: don't underpay silently.
        if (percent === null && sc.component.type === 'EARNING') {
          throw new Error(
            `Component "${sc.component.code}" is a percentage earning with no percentage configured. ` +
              'Set one on the component or on the salary structure.',
          );
        }
        rawAmount = compensation.baseSalary * ((percent ?? 0) / 100);
      } else if (calcType === 'PROGRESSIVE') {
        const brackets = sc.component.taxSchemeId ? ref.bracketsByScheme.get(sc.component.taxSchemeId) : undefined;
        if (brackets) {
          const annualIncome = compensation.baseSalary * periodsPerYear;
          const annualTax = taxSchemeService.calculateTax(brackets, annualIncome);
          rawAmount = annualTax / periodsPerYear;
        }
      } else {
        // FORMULA — evaluated against the lines already resolved above (hence
        // the sortOrder). The evaluator works in major units, which is what an
        // admin writing `base * 0.1 + 500` means; convert the result back to
        // cents. A broken formula fails the run loudly rather than silently
        // paying the wrong number.
        const expression = sc.formula ?? sc.component.formula;
        if (!expression?.trim()) {
          throw new Error(`Component "${sc.component.code}" is FORMULA but has no formula configured`);
        }
        try {
          const major = evaluateFormula(expression, scope);
          rawAmount = major * 100;
        } catch (error) {
          const reason = error instanceof FormulaError ? error.message : 'Invalid formula';
          throw new Error(`Component "${sc.component.code}": ${reason}`);
        }
      }

      // Expose this line to any formula that follows it, by its component code
      // (`basic`, `hra`, …) and as a running `gross` of earnings so far.
      scope[sc.component.code] = rawAmount / 100;
      if (sc.component.type === 'EARNING') {
        grossSoFar += rawAmount;
        scope.gross = grossSoFar / 100;
      }

      lines.push({ componentId: sc.componentId, type: sc.component.type, amount: 0, rawAmount });
    }

    // Reconcile each component type independently so gross earnings, employee
    // deductions/tax, and employer contributions each retain their exact
    // rounded aggregate rather than exchanging residual cents across buckets.
    const reconciled = reconcileComponentAmounts(lines);
    lines.forEach((line, index) => {
      line.amount = reconciled[index] ?? 0;
    });

    return lines.map(({ rawAmount: _rawAmount, ...line }) => line);
  }

  /** Build/rebuild PayrollItem + PayrollItemComponent rows for every active,
   *  compensated employee in the workspace. Safe to call repeatedly on a
   *  DRAFT run (wipes and regenerates). Moves status DRAFT → PROCESSING. */
  async generate(runId: string, workspaceId: string, db: PrismaClient): Promise<PayrollRunRow> {
    const run = await db.payrollRun.findFirst({ where: { id: runId, workspaceId, deletedAt: null } });
    if (!run) throw new Error('Payroll run not found');
    if (run.status !== 'DRAFT') throw new Error('Only draft runs can be generated');

    // Compensation periods are half-open calendar-day intervals.
    const compensationDate = new Date(run.runDate);
    compensationDate.setUTCHours(0, 0, 0, 0);
    const employees = await db.employee.findMany({
      where: { workspaceId, status: 'ACTIVE', deletedAt: null, employmentType: { not: 'CONTRACT' as any } },
      select: {
        id: true,
        currency: { select: { code: true } },
        compensations: {
          where: {
            effectiveFrom: { lte: compensationDate },
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: compensationDate } }],
          },
          orderBy: { effectiveFrom: 'desc' },
          select: {
            id: true, baseSalary: true, payFrequency: true, structureId: true,
            currency: { select: { code: true } },
            overrides: { select: { componentId: true, amount: true, percentOfBase: true } },
          },
          take: 1,
        },
      },
    });

    // A run's grossTotal/netTotal are plain integer sums of its payslips, so
    // they only mean anything if every payslip is in the same currency —
    // otherwise the header would be adding, say, USD cents to EUR cents and
    // reporting the result as money. Refuse the run rather than publish a
    // number that is silently wrong.
    //
    // (Paying one workspace in several currencies needs a currency on
    // PayrollRun and per-currency totals — a schema change. Until then, this
    // fails loudly instead of quietly.)
    const currencies = new Set(
      employees
        .filter((e) => e.compensations[0])
        .map((e) => e.compensations[0]?.currency?.code ?? e.currency?.code ?? null)
        .filter((c): c is string => c !== null),
    );
    if (currencies.size > 1) {
      throw new Error(
        `This workspace pays employees in more than one currency (${[...currencies].sort().join(', ')}). ` +
          'A payroll run must be single-currency, because its totals are a straight sum of its payslips.',
      );
    }

    const structureIds = [...new Set(
      employees
        .map((e) => e.compensations[0]?.structureId)
        .filter((id): id is string => Boolean(id)),
    )];
    const ref = await this.loadRefData(structureIds, db);

    const itemRows: Prisma.PayrollItemCreateManyInput[] = [];
    const componentRows: Prisma.PayrollItemComponentCreateManyInput[] = [];
    let grossTotal = 0;
    let deductionsTotal = 0;
    let netTotal = 0;

    for (const employee of employees) {
      const compensation = employee.compensations[0];
      if (!compensation) continue; // no compensation on file — cannot generate a payslip

      const lines = this.resolveEmployeeLines(compensation, ref);

      // Every amount is already an integer number of cents, so these sums are
      // exact — the payslip's line items always reconcile to its totals.
      //
      // The base-salary fallback applies only when the employee has NO earning
      // lines at all (no structure assigned, so there is no pay head to hang a
      // breakdown on). It deliberately does not use `|| baseSalary`: a structure
      // whose earnings legitimately resolve to 0 must pay 0, not silently fall
      // back to the base salary.
      const earnings = lines.filter((l) => l.type === 'EARNING');
      const gross = earnings.length > 0
        ? earnings.reduce((s, l) => s + l.amount, 0)
        : compensation.baseSalary;
      // EMPLOYER_CONTRIBUTION is a company cost, not money withheld — it is
      // excluded here on purpose so it can never reduce an employee's net pay.
      const deductions = lines
        .filter((l) => l.type === 'DEDUCTION' || l.type === 'TAX')
        .reduce((s, l) => s + l.amount, 0);
      let net = gross - deductions;
      if (net < 0) {
        console.warn(
          `[payrollService] Negative netPay for employee ${employee.id} on run ${runId} ` +
          `(gross=${gross}, deductions=${deductions}, net=${net}) — clamping netPay to 0`,
        );
        net = 0;
      }

      // Ids are assigned here rather than by the DB default so the component
      // rows can point at their item within the same bulk insert — createMany
      // cannot nest writes.
      const itemId = randomUUID();
      itemRows.push({
        id: itemId,
        payrollRunId: runId,
        employeeId: employee.id,
        grossPay: gross,
        deductionsTotal: deductions,
        netPay: net,
      });
      for (const line of lines) {
        componentRows.push({ payrollItemId: itemId, componentId: line.componentId, amount: line.amount });
      }

      grossTotal += gross;
      deductionsTotal += deductions;
      netTotal += net;
    }

    // One transaction: a failure part-way through leaves the run untouched
    // rather than half-generated.
    await db.$transaction(async (tx) => {
      // Claim the run by flipping DRAFT → PROCESSING as a conditional update.
      // The status check at the top of this method is a fast fail, not a lock:
      // two generate() calls racing on the same run would both have read DRAFT
      // there. Whoever loses this update matches 0 rows and aborts, so only one
      // writer ever builds the payslips.
      const claimed = await tx.payrollRun.updateMany({
        where: { id: runId, workspaceId, deletedAt: null, status: 'DRAFT' },
        data: { status: 'PROCESSING', employeeCount: itemRows.length, grossTotal, deductionsTotal, netTotal },
      });
      if (claimed.count === 0) {
        throw new Error('Payroll run is already being generated or is no longer a draft');
      }

      await tx.payrollItem.deleteMany({ where: { payrollRunId: runId } });
      await tx.payrollItem.createMany({ data: itemRows });
      await tx.payrollItemComponent.createMany({ data: componentRows });
    });

    const updated = await db.payrollRun.findFirstOrThrow({ where: { id: runId }, include: RUN_INCLUDE });
    return toRow(updated);
  }

  /** Generic PATCH entry point — the module UI's row/bulk status-change
   *  actions send `{status}` directly rather than hitting the dedicated
   *  generate/approve/mark-paid/reopen routes. Delegates to
   *  transitionStatus so both paths share one rule set. */
  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<PayrollRunRow> {
    if (patch.status === undefined) return this.updateDraft(id, patch, workspaceId, db);
    if (typeof patch.status !== 'string') throw new Error('A valid status is required');
    const upper = patch.status.trim().toUpperCase();
    const valid = (['DRAFT', 'PROCESSING', 'APPROVED', 'PAID'] as const).includes(upper as PayrollRunStatus);
    if (!valid) throw new Error('A valid status (draft, processing, approved, or paid) is required');
    // PROCESSING means "payslips exist". Only generate() can establish that, so
    // it is not reachable by patching the status directly — otherwise a run
    // could be pushed to APPROVED/PAID carrying zero items and zero totals.
    if (upper === 'PROCESSING') {
      throw new Error('Use POST /api/payroll/:id/generate to process a payroll run');
    }
    return this.transitionStatus(id, upper as PayrollRunStatus, workspaceId, db);
  }

  /** One employee's payslip for one run, grouped for printing. Returns null if
   *  the item doesn't exist in this workspace — the caller is still responsible
   *  for the row-scope check (an employee may only pull their own). */
  async getPayslip(itemId: string, workspaceId: string, db: PrismaClient): Promise<PayslipData | null> {
    const item = await db.payrollItem.findFirst({
      where: { id: itemId, payrollRun: { workspaceId, deletedAt: null } },
      include: PAYSLIP_INCLUDE,
    });
    return item ? toPayslip(item) : null;
  }

  /** Every payslip in a run, for CSV export — one query, not one per slip.
   *  Row-scoping is applied by the caller. */
  async listPayslips(runId: string, workspaceId: string, db: PrismaClient): Promise<PayslipData[]> {
    const items = await db.payrollItem.findMany({
      where: { payrollRunId: runId, payrollRun: { workspaceId, deletedAt: null } },
      include: PAYSLIP_INCLUDE,
      orderBy: { id: 'asc' },
    });
    return items.map(toPayslip);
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
