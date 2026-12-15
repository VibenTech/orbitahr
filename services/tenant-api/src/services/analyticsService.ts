import { REAL_DEPARTMENT, REAL_STAFF } from '../utils/placeholderOwner';
import type { Prisma, PrismaClient, EmploymentType } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';
import { reportDepartmentIds } from '../utils/reportScope';
import { employeeScopeWhere, type EmployeeViewer } from './employeeService';

/* ────────────────────────────────────────────────────────────────────
   Analytics — cross-module HR insights for the Analytics page.
   Everything here is derived from Employee/Department/Job/JobApplication/
   PayrollRun/PayrollItem — there is no dedicated "analytics" table.
   Historical headcount/hires/exits/tenure are reconstructed from
   Employee.startDate/endDate (same convention as dashboardService),
   not from the live `status` field, so a single snapshot query can
   answer every month in the trend window.
──────────────────────────────────────────────────────────────────── */

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

const EMPLOYMENT_TYPE_LABEL: Record<EmploymentType, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERN: 'Intern',
};

const APPLICATION_STAGE_LABEL: Record<string, string> = {
  APPLIED: 'Applied',
  SCREENING: 'Screening',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  HIRED: 'Hired',
  REJECTED: 'Rejected',
};

function monthStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function monthEnd(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
function pctChange(prev: number, curr: number): number | null {
  if (!prev) return null;
  return round1(((curr - prev) / prev) * 100);
}
function normalizeEmploymentType(input?: string | null): EmploymentType | undefined {
  if (typeof input !== 'string' || !input.trim()) return undefined;
  const upper = input.trim().toUpperCase().replace(/-/g, '_');
  return (['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'] as const).includes(upper as EmploymentType)
    ? (upper as EmploymentType)
    : undefined;
}

interface EmpRow {
  id: string;
  departmentId: string;
  departmentName: string;
  employmentType: EmploymentType;
  startDate: Date;
  endDate: Date | null;
  /** Annual base pay in cents, from the open compensation record when there is one. */
  salary: number | null;
  currencyCode: string;
}

const PERIODS_PER_YEAR = { MONTHLY: 12, SEMI_MONTHLY: 24, BIWEEKLY: 26, WEEKLY: 52 } as const;

/** Cents per currency → amounts, base currency first. */
function toCurrencyAmounts(cents: Map<string, number>, baseCode: string): CurrencyAmount[] {
  return [...cents]
    .map(([currencyCode, c]) => ({ currencyCode, amount: round2(c / 100) }))
    .sort((a, b) => Number(b.currencyCode === baseCode) - Number(a.currencyCode === baseCode) || a.currencyCode.localeCompare(b.currencyCode));
}

/**
 * Currency each payroll run was paid in. A run holds a single currency (payroll
 * refuses to generate a mixed one) but doesn't store it, so read it from one of its
 * payslips: the compensation in force on the run date, else the employee's currency.
 */
async function getRunCurrencies(runIds: string[], db: PrismaClient): Promise<Map<string, string>> {
  const items = await db.payrollItem.findMany({
    where: {
      payrollRunId: { in: runIds },
      employee: { OR: [{ currencyId: { not: null } }, { compensations: { some: { currencyId: { not: null } } } }] },
    },
    distinct: ['payrollRunId'],
    orderBy: [{ payrollRunId: 'asc' }, { id: 'asc' }],
    select: {
      payrollRunId: true,
      payrollRun: { select: { runDate: true } },
      employee: {
        select: {
          currency: { select: { code: true } },
          compensations: {
            orderBy: { effectiveFrom: 'desc' },
            select: { effectiveFrom: true, currency: { select: { code: true } } },
          },
        },
      },
    },
  });
  const byRun = new Map<string, string>();
  for (const { payrollRunId, payrollRun, employee } of items) {
    const inForce = employee.compensations.find((c) => c.effectiveFrom <= payrollRun.runDate) ?? employee.compensations[0];
    const code = inForce?.currency?.code ?? employee.currency?.code;
    if (code) byRun.set(payrollRunId, code);
  }
  return byRun;
}

/** True if the employee's [startDate, endDate) window covers `at`. */
function activeAt(e: Pick<EmpRow, 'startDate' | 'endDate'>, at: Date): boolean {
  return e.startDate <= at && (!e.endDate || e.endDate > at);
}

export interface AnalyticsFilters {
  months?: number;
  departmentId?: string;
  employmentType?: string;
}

export interface KpiSeries {
  value: number;
  changePct: number | null;
  trend: number[];
}

/** Amounts in different currencies are never added together; each gets its own entry, base currency first. */
export interface CurrencyAmount {
  currencyCode: string;
  amount: number;
}

export interface AnalyticsSummary {
  range: { months: number; from: string; to: string };
  filters: { departmentId: string | null; employmentType: string | null };
  kpis: {
    headcount: KpiSeries;
    attritionRate: KpiSeries;
    avgTenureYears: KpiSeries;
    /** Latest run; the trend and change only compare runs paid in the same currency. */
    payrollCost: KpiSeries & { currencyCode: string };
  };
  headcountTrend: { month: string; total: number }[];
  hiresVsExits: { month: string; hires: number; exits: number }[];
  attritionTrend: { month: string; rate: number }[];
  workforceComposition: { type: string; label: string; count: number; pct: number }[];
  /** `delta` is the percentage change, or null for a plain figure. */
  topMovers: { label: string; value: string; delta: number | null; up: boolean }[];
  departments: Array<{
    id: string;
    name: string;
    headcount: number;
    growthPct: number;
    attritionPct: number;
    avgTenureYears: number;
    openRoles: number;
    /** Annual base pay, one average per pay currency. */
    avgCompensation: CurrencyAmount[];
    payrollCostPeriod: CurrencyAmount[];
  }>;
  recruiting: {
    openRolesByDepartment: { department: string; openRoles: number }[];
    pipeline: { stage: string; label: string; count: number }[];
    avgTimeToHireDays: number | null;
    topSources: { source: string; count: number }[];
  };
  compensation: {
    payrollCostTrend: { period: string; runDate: string; currencyCode: string; gross: number; deductions: number; net: number }[];
    avgCompensationByDepartment: { department: string; currencyCode: string; avgCompensation: number }[];
    /** Workspace base currency, for empty states. */
    currencyCode: string;
  };
}

export class AnalyticsService {
  /** Every figure, money included, covers only the employees within the viewer's reach. */
  async getSummary(
    viewer: EmployeeViewer,
    workspaceId: string,
    filters: AnalyticsFilters,
    db: PrismaClient,
  ): Promise<ApiResponse<AnalyticsSummary>> {
    const months = Math.min(Math.max(Math.trunc(filters.months ?? 6), 3), 24);
    const departmentId = filters.departmentId?.trim() || undefined;
    const employmentType = normalizeEmploymentType(filters.employmentType);

    const now = new Date();
    const monthRefs = Array.from({ length: months }, (_, i) => new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1));
    const rangeFrom = monthStart(monthRefs[0] as Date);

    const empWhere: Prisma.EmployeeWhereInput = { workspaceId, deletedAt: null, AND: [employeeScopeWhere(viewer)], ...REAL_STAFF };
    const roleDepartments = reportDepartmentIds(viewer);
    const jobWhere: Prisma.JobWhereInput = {
      AND: [roleDepartments ? { departmentId: { in: roleDepartments } } : {}, departmentId ? { departmentId } : {}],
    };
    const everyone = viewer.scope === 'all' && !departmentId && !employmentType;
    if (departmentId) empWhere.departmentId = departmentId;
    if (employmentType) empWhere.employmentType = employmentType;

    const [employeesRaw, allDepartments, openJobsRaw, payrollRunsDesc, baseCurrency] = await Promise.all([
      db.employee.findMany({
        where: empWhere,
        select: {
          id: true,
          departmentId: true,
          employmentType: true,
          startDate: true,
          endDate: true,
          salary: true,
          currency: { select: { code: true } },
          compensations: {
            where: { effectiveTo: null },
            orderBy: { effectiveFrom: 'desc' },
            take: 1,
            select: { baseSalary: true, payFrequency: true, currency: { select: { code: true } } },
          },
          department: { select: { name: true } },
        },
      }),
      db.department.findMany({
        where: { workspaceId, deletedAt: null, ...(departmentId ? { id: departmentId } : {}), ...REAL_DEPARTMENT },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      db.job.findMany({
        where: {
          workspaceId,
          deletedAt: null,
          status: 'OPEN',
          ...jobWhere,
          ...(employmentType ? { employmentType } : {}),
        },
        select: { departmentId: true, openings: true, department: { select: { name: true } } },
      }),
      db.payrollRun.findMany({
        where: { workspaceId, deletedAt: null, status: { in: ['APPROVED', 'PAID'] } },
        orderBy: { runDate: 'desc' },
        take: months,
        select: { id: true, period: true, runDate: true, grossTotal: true, netTotal: true, deductionsTotal: true },
      }),
      db.currency.findFirst({ where: { isBase: true }, select: { code: true } }),
    ]);
    const baseCode = baseCurrency?.code ?? 'USD';

    const employees: EmpRow[] = employeesRaw.map((e) => {
      const comp = e.compensations[0];
      return {
        id: e.id,
        departmentId: e.departmentId,
        departmentName: e.department?.name ?? 'Unassigned',
        employmentType: e.employmentType,
        startDate: e.startDate,
        endDate: e.endDate,
        salary: comp ? comp.baseSalary * PERIODS_PER_YEAR[comp.payFrequency] : e.salary,
        currencyCode: comp?.currency?.code ?? e.currency?.code ?? baseCode,
      };
    });

    const visibleDepartments = new Set([...employees.map((e) => e.departmentId), ...(roleDepartments ?? [])]);
    const departmentsList = roleDepartments ? allDepartments.filter((d) => visibleDepartments.has(d.id)) : allDepartments;

    // A run's stored totals cover everyone paid in it, so a narrower view adds up its own payslips.
    let runs = payrollRunsDesc;
    if (!everyone) {
      const totals = await db.payrollItem.groupBy({
        by: ['payrollRunId'],
        where: { payrollRunId: { in: payrollRunsDesc.map((r) => r.id) }, employee: empWhere },
        _sum: { grossPay: true, netPay: true, deductionsTotal: true },
      });
      const byRun = new Map(totals.map((t) => [t.payrollRunId, t._sum]));
      runs = payrollRunsDesc.flatMap((r) => {
        const sum = byRun.get(r.id);
        return sum ? [{ ...r, grossTotal: sum.grossPay ?? 0, netTotal: sum.netPay ?? 0, deductionsTotal: sum.deductionsTotal ?? 0 }] : [];
      });
    }

    // Payroll cost by department, summed over the selected window.
    const payrollItemWhere: Prisma.PayrollItemWhereInput = {
      payrollRun: { workspaceId, deletedAt: null, status: { in: ['APPROVED', 'PAID'] }, runDate: { gte: rangeFrom, lte: now } },
      ...(everyone ? {} : { employee: empWhere }),
    };
    const payrollItems = await db.payrollItem.findMany({
      where: payrollItemWhere,
      select: { payrollRunId: true, netPay: true, employee: { select: { departmentId: true } } },
    });
    const runCurrencies = await getRunCurrencies(
      [...new Set([...runs.map((r) => r.id), ...payrollItems.map((i) => i.payrollRunId)])],
      db,
    );
    const runCurrency = (runId: string): string => runCurrencies.get(runId) ?? baseCode;
    const payrollCostByDept = new Map<string, Map<string, number>>();
    for (const item of payrollItems) {
      const deptId = item.employee.departmentId;
      const cents = payrollCostByDept.get(deptId) ?? new Map<string, number>();
      const code = runCurrency(item.payrollRunId);
      cents.set(code, (cents.get(code) ?? 0) + item.netPay);
      payrollCostByDept.set(deptId, cents);
    }

    // ── Monthly series: headcount, hires/exits, attrition rate, avg tenure ──
    const headcountTrend: AnalyticsSummary['headcountTrend'] = [];
    const hiresVsExits: AnalyticsSummary['hiresVsExits'] = [];
    const attritionTrend: AnalyticsSummary['attritionTrend'] = [];
    const tenureTrend: number[] = [];

    for (const ref of monthRefs) {
      const mStart = monthStart(ref);
      const mEnd = monthEnd(ref);
      const activeNow = employees.filter((e) => activeAt(e, mEnd));
      const total = activeNow.length;
      const hires = employees.filter((e) => e.startDate >= mStart && e.startDate <= mEnd).length;
      const exits = employees.filter((e) => e.endDate && e.endDate >= mStart && e.endDate <= mEnd).length;
      const avgHeadcount = total + exits > 0 ? total + exits / 2 : 0;
      const rate = avgHeadcount > 0 ? round1((exits / avgHeadcount) * 100) : 0;
      const avgTenure =
        activeNow.length > 0
          ? round2(activeNow.reduce((s, e) => s + (mEnd.getTime() - e.startDate.getTime()) / MS_PER_YEAR, 0) / activeNow.length)
          : 0;

      const label = `${MONTH_SHORT[ref.getMonth()]}`;
      headcountTrend.push({ month: label, total });
      hiresVsExits.push({ month: label, hires, exits });
      attritionTrend.push({ month: label, rate });
      tenureTrend.push(avgTenure);
    }

    const headcountSeries = headcountTrend.map((r) => r.total);
    const attritionSeries = attritionTrend.map((r) => r.rate);
    const payrollRunsAsc = [...runs].reverse();
    const latestRun = runs[0];
    const latestRunCurrency = latestRun ? runCurrency(latestRun.id) : baseCode;
    const payrollTrendValues = payrollRunsAsc.filter((r) => runCurrency(r.id) === latestRunCurrency).map((r) => round2(r.netTotal / 100));

    const kpis: AnalyticsSummary['kpis'] = {
      headcount: {
        value: headcountSeries[headcountSeries.length - 1] ?? 0,
        changePct: pctChange(headcountSeries[headcountSeries.length - 2] ?? 0, headcountSeries[headcountSeries.length - 1] ?? 0),
        trend: headcountSeries,
      },
      attritionRate: {
        value: attritionSeries[attritionSeries.length - 1] ?? 0,
        changePct: pctChange(attritionSeries[attritionSeries.length - 2] ?? 0, attritionSeries[attritionSeries.length - 1] ?? 0),
        trend: attritionSeries,
      },
      avgTenureYears: {
        value: tenureTrend[tenureTrend.length - 1] ?? 0,
        changePct: pctChange(tenureTrend[tenureTrend.length - 2] ?? 0, tenureTrend[tenureTrend.length - 1] ?? 0),
        trend: tenureTrend,
      },
      payrollCost: {
        value: payrollTrendValues[payrollTrendValues.length - 1] ?? 0,
        changePct: pctChange(payrollTrendValues[payrollTrendValues.length - 2] ?? 0, payrollTrendValues[payrollTrendValues.length - 1] ?? 0),
        trend: payrollTrendValues,
        currencyCode: latestRunCurrency,
      },
    };

    // ── Workforce composition (currently employed, by employment type) ──
    const activeToday = employees.filter((e) => activeAt(e, now));
    const compositionCounts = new Map<EmploymentType, number>();
    for (const e of activeToday) {
      compositionCounts.set(e.employmentType, (compositionCounts.get(e.employmentType) ?? 0) + 1);
    }
    const totalActive = activeToday.length;
    const workforceComposition: AnalyticsSummary['workforceComposition'] = (
      Object.keys(EMPLOYMENT_TYPE_LABEL) as EmploymentType[]
    )
      .map((type) => {
        const count = compositionCounts.get(type) ?? 0;
        return { type, label: EMPLOYMENT_TYPE_LABEL[type], count, pct: totalActive > 0 ? round1((count / totalActive) * 100) : 0 };
      })
      .filter((c) => c.count > 0);

    // ── Open roles by department ──
    const openRolesByDeptId = new Map<string, { name: string; openRoles: number }>();
    for (const j of openJobsRaw) {
      const key = j.departmentId ?? '__unassigned__';
      const name = j.department?.name ?? 'Unassigned';
      const cur = openRolesByDeptId.get(key) ?? { name, openRoles: 0 };
      cur.openRoles += j.openings;
      openRolesByDeptId.set(key, cur);
    }

    // ── Department analytics table ──
    const employeesByDept = new Map<string, EmpRow[]>();
    for (const e of employees) {
      const list = employeesByDept.get(e.departmentId) ?? [];
      list.push(e);
      employeesByDept.set(e.departmentId, list);
    }

    const departments: AnalyticsSummary['departments'] = departmentsList.map((d) => {
      const deptEmployees = employeesByDept.get(d.id) ?? [];
      const headcountNow = deptEmployees.filter((e) => activeAt(e, now)).length;
      const headcountAtRangeStart = deptEmployees.filter((e) => activeAt(e, rangeFrom)).length;
      const growthPct = headcountAtRangeStart > 0
        ? round1(((headcountNow - headcountAtRangeStart) / headcountAtRangeStart) * 100)
        : headcountNow > 0 ? 100 : 0;

      const exitsInWindow = deptEmployees.filter((e) => e.endDate && e.endDate >= rangeFrom && e.endDate <= now).length;
      const avgHeadcountWindow = (headcountAtRangeStart + headcountNow) / 2 || headcountNow;
      const attritionPct = avgHeadcountWindow > 0 ? round1((exitsInWindow / avgHeadcountWindow) * 100) : 0;

      const activeDeptEmployees = deptEmployees.filter((e) => activeAt(e, now));
      const avgTenureYears =
        activeDeptEmployees.length > 0
          ? round2(activeDeptEmployees.reduce((s, e) => s + (now.getTime() - e.startDate.getTime()) / MS_PER_YEAR, 0) / activeDeptEmployees.length)
          : 0;
      // Average over employees who actually have a salary on file — a null
      // salary (paid outside the system) would otherwise drag the average down.
      const salariedDeptEmployees = activeDeptEmployees.filter((e): e is EmpRow & { salary: number } => e.salary !== null);
      const payByCurrency = new Map<string, { sum: number; count: number }>();
      for (const e of salariedDeptEmployees) {
        const entry = payByCurrency.get(e.currencyCode) ?? { sum: 0, count: 0 };
        entry.sum += e.salary;
        entry.count += 1;
        payByCurrency.set(e.currencyCode, entry);
      }
      const avgCompensation = toCurrencyAmounts(new Map([...payByCurrency].map(([code, p]) => [code, p.sum / p.count])), baseCode);

      return {
        id: d.id,
        name: d.name,
        headcount: headcountNow,
        growthPct,
        attritionPct,
        avgTenureYears,
        openRoles: openRolesByDeptId.get(d.id)?.openRoles ?? 0,
        avgCompensation,
        payrollCostPeriod: toCurrencyAmounts(payrollCostByDept.get(d.id) ?? new Map(), baseCode),
      };
    });

    // ── Top movers — the most notable deltas, computed from real data ──
    const topMovers: AnalyticsSummary['topMovers'] = [];
    if (departments.length > 0) {
      const byGrowth = [...departments].sort((a, b) => b.growthPct - a.growthPct)[0];
      const byAttrition = [...departments].sort((a, b) => b.attritionPct - a.attritionPct)[0];
      const byTenure = [...departments].sort((a, b) => b.avgTenureYears - a.avgTenureYears)[0];
      const byOpenRoles = [...departments].sort((a, b) => b.openRoles - a.openRoles)[0];

      if (byGrowth) topMovers.push({ label: `${byGrowth.name} headcount`, value: `${byGrowth.growthPct >= 0 ? '+' : ''}${byGrowth.growthPct}%`, delta: null, up: byGrowth.growthPct >= 0 });
      if (byAttrition && byAttrition.attritionPct > 0) topMovers.push({ label: `${byAttrition.name} attrition`, value: `${byAttrition.attritionPct}%`, delta: null, up: false });
      if (byTenure && byTenure.avgTenureYears > 0) topMovers.push({ label: `Avg tenure — ${byTenure.name}`, value: `${byTenure.avgTenureYears}y`, delta: null, up: true });
      if (byOpenRoles && byOpenRoles.openRoles > 0) topMovers.push({ label: `Open roles — ${byOpenRoles.name}`, value: `${byOpenRoles.openRoles}`, delta: null, up: false });
    }
    if (kpis.headcount.changePct !== null) {
      topMovers.push({ label: everyone ? 'Org headcount' : 'Headcount', value: `${kpis.headcount.value}`, delta: kpis.headcount.changePct, up: kpis.headcount.changePct >= 0 });
    }
    if (kpis.attritionRate.changePct !== null) {
      topMovers.push({ label: everyone ? 'Org attrition rate' : 'Attrition rate', value: `${kpis.attritionRate.value}%`, delta: kpis.attritionRate.changePct, up: kpis.attritionRate.changePct <= 0 });
    }

    // ── Recruiting: pipeline funnel, time-to-hire, top sources ──
    const jobFilter: Prisma.JobApplicationWhereInput = roleDepartments || departmentId ? { job: jobWhere } : {};
    const appWhere: Prisma.JobApplicationWhereInput = {
      workspaceId,
      deletedAt: null,
      appliedDate: { gte: rangeFrom, lte: now },
      ...jobFilter,
    };
    const [pipelineGroups, sourceGroups, hiredApps] = await Promise.all([
      db.jobApplication.groupBy({ by: ['stage'], where: appWhere, _count: { _all: true } }),
      db.jobApplication.groupBy({ by: ['source'], where: appWhere, _count: { _all: true } }),
      db.jobApplication.findMany({
        where: {
          workspaceId,
          deletedAt: null,
          stage: 'HIRED',
          hiredAt: { not: null, gte: rangeFrom, lte: now },
          ...jobFilter,
        },
        select: { appliedDate: true, hiredAt: true },
      }),
    ]);
    const pipelineCounts = new Map(pipelineGroups.map((g) => [g.stage, g._count._all]));
    const pipeline = (['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED'] as const).map((stage) => ({
      stage,
      label: APPLICATION_STAGE_LABEL[stage] ?? stage,
      count: pipelineCounts.get(stage) ?? 0,
    }));
    const topSources = sourceGroups
      .filter((g) => g.source)
      .map((g) => ({ source: g.source as string, count: g._count._all }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    const avgTimeToHireDays =
      hiredApps.length > 0
        ? round1(
            hiredApps.reduce((s, a) => s + ((a.hiredAt as Date).getTime() - a.appliedDate.getTime()) / 86_400_000, 0) / hiredApps.length,
          )
        : null;

    const openRolesByDepartment = [...openRolesByDeptId.values()]
      .map((v) => ({ department: v.name, openRoles: v.openRoles }))
      .sort((a, b) => b.openRoles - a.openRoles);

    return {
      success: true,
      message: 'Analytics summary',
      data: {
        range: { months, from: rangeFrom.toISOString().slice(0, 10), to: now.toISOString().slice(0, 10) },
        filters: { departmentId: departmentId ?? null, employmentType: employmentType ?? null },
        kpis,
        headcountTrend,
        hiresVsExits,
        attritionTrend,
        workforceComposition,
        topMovers,
        departments,
        recruiting: {
          openRolesByDepartment,
          pipeline,
          avgTimeToHireDays,
          topSources,
        },
        compensation: {
          payrollCostTrend: payrollRunsAsc.map((r) => ({
            period: r.period,
            runDate: r.runDate.toISOString().slice(0, 10),
            currencyCode: runCurrency(r.id),
            gross: round2(r.grossTotal / 100),
            deductions: round2(r.deductionsTotal / 100),
            net: round2(r.netTotal / 100),
          })),
          avgCompensationByDepartment: departments.flatMap((d) =>
            d.avgCompensation.map((a) => ({ department: d.name, currencyCode: a.currencyCode, avgCompensation: a.amount })),
          ),
          currencyCode: baseCode,
        },
      },
    };
  }
}

export const analyticsService = new AnalyticsService();
