import type { Prisma, PrismaClient, EmploymentType } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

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
  salary: number | null;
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

export interface AnalyticsSummary {
  range: { months: number; from: string; to: string };
  filters: { departmentId: string | null; employmentType: string | null };
  kpis: {
    headcount: KpiSeries;
    attritionRate: KpiSeries;
    avgTenureYears: KpiSeries;
    payrollCost: KpiSeries;
  };
  headcountTrend: { month: string; total: number }[];
  hiresVsExits: { month: string; hires: number; exits: number }[];
  attritionTrend: { month: string; rate: number }[];
  workforceComposition: { type: string; label: string; count: number; pct: number }[];
  topMovers: { label: string; value: string; delta: number; up: boolean }[];
  departments: Array<{
    id: string;
    name: string;
    headcount: number;
    growthPct: number;
    attritionPct: number;
    avgTenureYears: number;
    openRoles: number;
    avgCompensation: number;
    payrollCostPeriod: number;
  }>;
  recruiting: {
    openRolesByDepartment: { department: string; openRoles: number }[];
    pipeline: { stage: string; label: string; count: number }[];
    avgTimeToHireDays: number | null;
    topSources: { source: string; count: number }[];
  };
  compensation: {
    payrollCostTrend: { period: string; runDate: string; gross: number; deductions: number; net: number }[];
    avgCompensationByDepartment: { department: string; avgCompensation: number }[];
    currencyCode: string;
    currencySymbol: string;
  };
}

export class AnalyticsService {
  async getSummary(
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

    const empWhere: Prisma.EmployeeWhereInput = { workspaceId, deletedAt: null };
    if (departmentId) empWhere.departmentId = departmentId;
    if (employmentType) empWhere.employmentType = employmentType;

    const [employeesRaw, departmentsList, openJobsRaw, payrollRunsDesc, baseCurrency] = await Promise.all([
      db.employee.findMany({
        where: empWhere,
        select: {
          id: true,
          departmentId: true,
          employmentType: true,
          startDate: true,
          endDate: true,
          salary: true,
          department: { select: { name: true } },
        },
      }),
      db.department.findMany({
        where: { workspaceId, deletedAt: null, ...(departmentId ? { id: departmentId } : {}) },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      db.job.findMany({
        where: {
          workspaceId,
          deletedAt: null,
          status: 'OPEN',
          ...(departmentId ? { departmentId } : {}),
          ...(employmentType ? { employmentType } : {}),
        },
        select: { departmentId: true, openings: true, department: { select: { name: true } } },
      }),
      db.payrollRun.findMany({
        where: { workspaceId, deletedAt: null, status: { in: ['APPROVED', 'PAID'] } },
        orderBy: { runDate: 'desc' },
        take: months,
        select: { period: true, runDate: true, grossTotal: true, netTotal: true, deductionsTotal: true },
      }),
      db.currency.findFirst({ where: { isBase: true }, select: { code: true, symbol: true } }),
    ]);

    const employees: EmpRow[] = employeesRaw.map((e) => ({
      id: e.id,
      departmentId: e.departmentId,
      departmentName: e.department?.name ?? 'Unassigned',
      employmentType: e.employmentType,
      startDate: e.startDate,
      endDate: e.endDate,
      salary: e.salary,
    }));

    // Payroll cost by department, summed over the selected window.
    const payrollItemWhere: Prisma.PayrollItemWhereInput = {
      payrollRun: { workspaceId, deletedAt: null, status: { in: ['APPROVED', 'PAID'] }, runDate: { gte: rangeFrom, lte: now } },
      ...(departmentId ? { employee: { departmentId } } : {}),
    };
    const payrollItems = await db.payrollItem.findMany({
      where: payrollItemWhere,
      select: { netPay: true, employee: { select: { departmentId: true } } },
    });
    const payrollCostByDept = new Map<string, number>();
    for (const item of payrollItems) {
      const deptId = item.employee.departmentId;
      payrollCostByDept.set(deptId, (payrollCostByDept.get(deptId) ?? 0) + item.netPay);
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
    const payrollRunsAsc = [...payrollRunsDesc].reverse();
    const payrollTrendValues = payrollRunsAsc.map((r) => round2(r.netTotal / 100));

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
      const avgCompensation =
        salariedDeptEmployees.length > 0
          ? round2(salariedDeptEmployees.reduce((s, e) => s + e.salary, 0) / salariedDeptEmployees.length / 100)
          : 0;

      return {
        id: d.id,
        name: d.name,
        headcount: headcountNow,
        growthPct,
        attritionPct,
        avgTenureYears,
        openRoles: openRolesByDeptId.get(d.id)?.openRoles ?? 0,
        avgCompensation,
        payrollCostPeriod: round2((payrollCostByDept.get(d.id) ?? 0) / 100),
      };
    });

    // ── Top movers — the most notable deltas, computed from real data ──
    const topMovers: AnalyticsSummary['topMovers'] = [];
    if (departments.length > 0) {
      const byGrowth = [...departments].sort((a, b) => b.growthPct - a.growthPct)[0];
      const byAttrition = [...departments].sort((a, b) => b.attritionPct - a.attritionPct)[0];
      const byTenure = [...departments].sort((a, b) => b.avgTenureYears - a.avgTenureYears)[0];
      const byOpenRoles = [...departments].sort((a, b) => b.openRoles - a.openRoles)[0];

      if (byGrowth) topMovers.push({ label: `${byGrowth.name} headcount`, value: `${byGrowth.growthPct >= 0 ? '+' : ''}${byGrowth.growthPct}%`, delta: byGrowth.growthPct, up: byGrowth.growthPct >= 0 });
      if (byAttrition && byAttrition.attritionPct > 0) topMovers.push({ label: `${byAttrition.name} attrition`, value: `${byAttrition.attritionPct}%`, delta: byAttrition.attritionPct, up: false });
      if (byTenure && byTenure.avgTenureYears > 0) topMovers.push({ label: `Avg tenure — ${byTenure.name}`, value: `${byTenure.avgTenureYears}y`, delta: byTenure.avgTenureYears, up: true });
      if (byOpenRoles && byOpenRoles.openRoles > 0) topMovers.push({ label: `Open roles — ${byOpenRoles.name}`, value: `${byOpenRoles.openRoles}`, delta: byOpenRoles.openRoles, up: false });
    }
    if (kpis.headcount.changePct !== null) {
      topMovers.push({ label: 'Org headcount', value: `${kpis.headcount.value}`, delta: kpis.headcount.changePct, up: kpis.headcount.changePct >= 0 });
    }
    if (kpis.attritionRate.changePct !== null) {
      topMovers.push({ label: 'Org attrition rate', value: `${kpis.attritionRate.value}%`, delta: kpis.attritionRate.changePct, up: kpis.attritionRate.changePct <= 0 });
    }

    // ── Recruiting: pipeline funnel, time-to-hire, top sources ──
    const appWhere: Prisma.JobApplicationWhereInput = {
      workspaceId,
      deletedAt: null,
      appliedDate: { gte: rangeFrom, lte: now },
      ...(departmentId ? { job: { departmentId } } : {}),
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
          ...(departmentId ? { job: { departmentId } } : {}),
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
            gross: round2(r.grossTotal / 100),
            deductions: round2(r.deductionsTotal / 100),
            net: round2(r.netTotal / 100),
          })),
          avgCompensationByDepartment: departments.map((d) => ({ department: d.name, avgCompensation: d.avgCompensation })),
          currencyCode: baseCurrency?.code ?? 'USD',
          currencySymbol: baseCurrency?.symbol ?? '$',
        },
      },
    };
  }
}

export const analyticsService = new AnalyticsService();
