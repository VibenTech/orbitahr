import { REAL_DEPARTMENT, REAL_STAFF } from '../utils/placeholderOwner';
import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { reportDepartmentIds } from '../utils/reportScope';
import { employeeScopeWhere, PAY_PERIODS_PER_YEAR, type EmployeeViewer } from './employeeService';

/* ────────────────────────────────────────────────────────────────────
   Workforce Planning service — enterprise (workspace-scoped) schema.

   Scenario CRUD is backed by WorkforceScenario. Every other view
   (overview / headcount / capacity / forecast / budget) is computed
   on the fly from Employee + Department + Job — there is no separate
   headcount/budget/capacity table, so these are derived, not stored.
──────────────────────────────────────────────────────────────────── */

const BENEFITS_LOAD = 0.25;
const ATTRITION_RISK_THRESHOLD_PCT = 10;
const CAPACITY_OVER_PCT = 90;
const CAPACITY_UNDER_PCT = 60;

type WorkforceEmployee = {
  id: string;
  departmentId: string;
  status: string;
  startDate: Date;
  endDate: Date | null;
  salary: number;
};

const EMPLOYEE_SELECT = {
  id: true,
  departmentId: true,
  status: true,
  startDate: true,
  endDate: true,
  salary: true,
  // What payroll pays. Employee.salary is only a legacy fallback.
  compensations: { where: { effectiveTo: null }, take: 1, select: { baseSalary: true, payFrequency: true } },
} satisfies Prisma.EmployeeSelect;

function isActiveAt(e: { startDate: Date; endDate: Date | null }, at: Date): boolean {
  if (e.startDate > at) return false;
  if (e.endDate && e.endDate <= at) return false;
  return true;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function lastNMonthEnds(n: number): { label: string; end: Date }[] {
  const now = new Date();
  return Array.from({ length: n }, (_, idx) => {
    const i = n - 1 - idx;
    const ref = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
    return { label: end.toLocaleString('en-US', { month: 'short' }), end };
  });
}

function next12MonthLabels(): string[] {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() + 1 + i, 1);
    return d.toLocaleString('en-US', { month: 'short' });
  });
}

function isoWeekLabel(d: Date): string {
  const janFirst = new Date(d.getFullYear(), 0, 1);
  const days = Math.floor((d.getTime() - janFirst.getTime()) / 86400000);
  const week = Math.ceil((days + janFirst.getDay() + 1) / 7);
  return `W${week}`;
}

function lastNWeekEnds(n: number): { label: string; end: Date }[] {
  const now = new Date();
  return Array.from({ length: n }, (_, idx) => {
    const i = n - 1 - idx;
    const end = new Date(now);
    end.setDate(end.getDate() - i * 7);
    end.setHours(23, 59, 59, 999);
    return { label: isoWeekLabel(end), end };
  });
}

/** Backtest: trailing-3-month avg growth rate predicts each of the last 6 months' headcount. */
function computeForecastAccuracy(employees: WorkforceEmployee[]): number {
  const months = lastNMonthEnds(9);
  const counts = months.map((m) => employees.filter((e) => isActiveAt(e, m.end)).length);

  const errors: number[] = [];
  for (let i = 3; i < counts.length; i++) {
    const avgGrowth = (counts[i - 1]! - counts[i - 3]!) / 2;
    const predicted = counts[i - 1]! + avgGrowth;
    const actual = counts[i]!;
    if (actual > 0) errors.push(Math.abs(predicted - actual) / actual);
  }
  if (errors.length === 0) return 100;
  const mape = errors.reduce((s, e) => s + e, 0) / errors.length;
  return Math.max(0, Math.min(100, Math.round((1 - mape) * 100)));
}

/** People, departments and open roles within the viewer's reach. */
async function loadWorkforceData(viewer: EmployeeViewer, workspaceId: string, db: PrismaClient) {
  const roleDepartments = reportDepartmentIds(viewer);
  const [employees, allDepartments, openJobs] = await Promise.all([
    db.employee.findMany({ where: { workspaceId, deletedAt: null, ...employeeScopeWhere(viewer), ...REAL_STAFF }, select: EMPLOYEE_SELECT }),
    db.department.findMany({ where: { workspaceId, deletedAt: null, ...REAL_DEPARTMENT }, select: { id: true, name: true } }),
    db.job.findMany({
      where: { workspaceId, deletedAt: null, status: 'OPEN', ...(roleDepartments ? { departmentId: { in: roleDepartments } } : {}) },
      select: { departmentId: true, openings: true },
    }),
  ]);

  const visible = new Set([...employees.map((e) => e.departmentId), ...(roleDepartments ?? [])]);
  const departments = roleDepartments ? allDepartments.filter((d) => visible.has(d.id)) : allDepartments;

  const openByDept = new Map<string, number>();
  let openTotal = 0;
  for (const j of openJobs) {
    openTotal += j.openings;
    if (j.departmentId) openByDept.set(j.departmentId, (openByDept.get(j.departmentId) ?? 0) + j.openings);
  }

  // An exit completed before the last working day: gone from today, as on every other page.
  const now = new Date();
  const normalized: WorkforceEmployee[] = employees.map(({ compensations: [pay], ...e }) => ({
    ...e,
    salary: pay ? pay.baseSalary * (PAY_PERIODS_PER_YEAR[pay.payFrequency] ?? 12) : e.salary ?? 0,
    endDate: e.status === 'TERMINATED' && (!e.endDate || e.endDate > now) ? now : e.endDate,
  }));

  return { employees: normalized, departments, openByDept, openTotal };
}

/* ── Scenario CRUD ─────────────────────────────────────────────────── */

export interface ScenarioRow {
  id: string;
  name: string;
  type: string;
  targetHc: number | null;
  budget: number | null;
  timeframe: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

type ScenarioModel = Prisma.WorkforceScenarioGetPayload<Record<string, never>>;

function toScenarioRow(s: ScenarioModel): ScenarioRow {
  return {
    id: s.id,
    name: s.name,
    type: s.type,
    targetHc: s.targetHeadcount,
    budget: s.budget,
    timeframe: s.timeframe,
    notes: s.notes,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    deletedAt: s.deletedAt?.toISOString() ?? null,
  };
}

export interface ScenarioInput {
  name?: string;
  type?: string;
  targetHc?: number | string | null;
  budget?: number | string | null;
  timeframe?: string | null;
  notes?: string | null;
}

function assertScenario(input: ScenarioInput): void {
  const { targetHc, budget } = input;
  if (targetHc != null && targetHc !== '' && !(Number.isInteger(Number(targetHc)) && Number(targetHc) >= 0)) throw new Error('Target headcount must be a whole number, zero or more');
  if (budget != null && budget !== '' && !(Number(budget) >= 0)) throw new Error('Budget must be zero or more');
}

export class WorkforceService {
  async listScenarios(workspaceId: string, db: PrismaClient): Promise<ScenarioRow[]> {
    const rows = await db.workforceScenario.findMany({
      where: { workspaceId, deletedAt: null },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map(toScenarioRow);
  }

  async getScenario(id: string, workspaceId: string, db: PrismaClient): Promise<ScenarioRow | null> {
    const row = await db.workforceScenario.findFirst({ where: { id, workspaceId, deletedAt: null } });
    return row ? toScenarioRow(row) : null;
  }

  async createScenario(input: ScenarioInput, workspaceId: string, db: PrismaClient): Promise<ScenarioRow> {
    if (!input.name?.trim()) throw new Error('Scenario name is required');
    assertScenario(input);
    const row = await db.workforceScenario.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        type: input.type?.trim() || 'base',
        targetHeadcount: input.targetHc != null && input.targetHc !== '' ? Number(input.targetHc) : null,
        budget: input.budget != null && input.budget !== '' ? Number(input.budget) : null,
        timeframe: input.timeframe ?? null,
        notes: input.notes ?? null,
      },
    });
    return toScenarioRow(row);
  }

  async updateScenario(
    id: string,
    patch: ScenarioInput & { deletedAt?: null; archivedAt?: string },
    workspaceId: string,
    db: PrismaClient,
  ): Promise<ScenarioRow> {
    const existing = await db.workforceScenario.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Scenario not found');

    assertScenario(patch);

    const data: Prisma.WorkforceScenarioUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.type === 'string' && patch.type.trim()) data.type = patch.type.trim();
    if (patch.targetHc !== undefined) {
      data.targetHeadcount = patch.targetHc != null && patch.targetHc !== '' ? Number(patch.targetHc) : null;
    }
    if (patch.budget !== undefined) {
      data.budget = patch.budget != null && patch.budget !== '' ? Number(patch.budget) : null;
    }
    if (patch.timeframe !== undefined) data.timeframe = patch.timeframe;
    if (patch.notes !== undefined) data.notes = patch.notes;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const row = await db.workforceScenario.update({ where: { id }, data });
    return toScenarioRow(row);
  }

  async softDeleteScenario(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.workforceScenario.findFirst({
      where: { id, workspaceId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) throw new Error('Scenario not found');
    await db.workforceScenario.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async duplicateScenario(id: string, workspaceId: string, db: PrismaClient): Promise<ScenarioRow> {
    const existing = await db.workforceScenario.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) throw new Error('Scenario not found');
    const row = await db.workforceScenario.create({
      data: {
        workspaceId,
        name: `${existing.name} (copy)`,
        type: existing.type,
        targetHeadcount: existing.targetHeadcount,
        budget: existing.budget,
        timeframe: existing.timeframe,
        notes: existing.notes,
      },
    });
    return toScenarioRow(row);
  }

  async bulkAction(
    ids: string[],
    action: 'delete' | 'archive' | 'restore' | 'enable' | 'disable',
    workspaceId: string,
    db: PrismaClient,
  ): Promise<number> {
    if (action === 'restore') {
      const res = await db.workforceScenario.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.workforceScenario.updateMany({
      where: { id: { in: ids }, workspaceId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return res.count;
  }

  /* ── Overview (stat cards + Overview tab) ────────────────────────── */

  async getOverview(viewer: EmployeeViewer, workspaceId: string, db: PrismaClient) {
    const { employees, departments, openByDept, openTotal } = await loadWorkforceData(viewer, workspaceId, db);
    const now = new Date();
    const oneYearAgo = new Date(now);
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

    const activeNow = employees.filter((e) => isActiveAt(e, now));
    const currentHeadcount = activeNow.length;

    const headcountTrend = lastNMonthEnds(7).map(({ label, end }) => ({
      month: label,
      actual: employees.filter((e) => isActiveAt(e, end)).length,
    }));

    const deptCounts = new Map<string, number>();
    for (const e of activeNow) {
      deptCounts.set(e.departmentId, (deptCounts.get(e.departmentId) ?? 0) + 1);
    }
    const departmentBreakdown = departments
      .map((d) => ({ id: d.id, name: d.name, value: deptCounts.get(d.id) ?? 0 }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);

    const topDeptEntry = [...openByDept.entries()].sort((a, b) => b[1] - a[1])[0];
    const deptNameMap = new Map(departments.map((d) => [d.id, d.name] as const));
    const topDepartment = topDeptEntry
      ? { name: deptNameMap.get(topDeptEntry[0]) ?? 'Unassigned', count: topDeptEntry[1] }
      : null;

    // Scenarios plan the whole company. A narrower view plans for its own open roles.
    const scenarios = viewer.scope === 'all'
      ? await db.workforceScenario.findMany({ where: { workspaceId, deletedAt: null }, select: { targetHeadcount: true } })
      : [];
    const plannedHc = viewer.scope === 'all'
      ? scenarios.reduce((m, s) => Math.max(m, s.targetHeadcount ?? 0), 0)
      : currentHeadcount + openTotal;

    const hires12mo = employees.filter((e) => e.startDate >= oneYearAgo && e.startDate <= now).length;
    const terminated12mo = employees.filter((e) => e.endDate && e.endDate >= oneYearAgo && e.endDate <= now).length;
    const activeYearAgo = employees.filter((e) => isActiveAt(e, oneYearAgo)).length;
    const avgHeadcountPeriod = (currentHeadcount + activeYearAgo) / 2 || 1;
    const attritionPct = round1((terminated12mo / avgHeadcountPeriod) * 100);

    const totalCompBudget = Math.round(activeNow.reduce((s, e) => s + e.salary, 0) / 100);
    const costPerHc = currentHeadcount > 0 ? Math.round(totalCompBudget / currentHeadcount) : 0;

    return {
      currentHeadcount,
      plannedHc,
      openReqs: { total: openTotal, topDepartment },
      forecastAccuracy: computeForecastAccuracy(employees),
      headcountTrend,
      departmentBreakdown,
      planAtAGlance: {
        currentHc: currentHeadcount,
        plannedHc,
        hires12mo,
        attritionPct,
        totalCompBudget,
        costPerHc,
      },
    };
  }

  /* ── Headcount tab ────────────────────────────────────────────────── */

  async getHeadcount(viewer: EmployeeViewer, workspaceId: string, db: PrismaClient) {
    const { employees, departments, openByDept } = await loadWorkforceData(viewer, workspaceId, db);
    const now = new Date();
    const oneYearAgo = new Date(now);
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

    return departments
      .map((d) => {
        const deptEmployees = employees.filter((e) => e.departmentId === d.id);
        const current = deptEmployees.filter((e) => isActiveAt(e, now)).length;
        const open = openByDept.get(d.id) ?? 0;
        const planned = current + open;
        const terminated12mo = deptEmployees.filter((e) => e.endDate && e.endDate >= oneYearAgo && e.endDate <= now).length;
        const activeYearAgo = deptEmployees.filter((e) => isActiveAt(e, oneYearAgo)).length;
        const avgHc = (current + activeYearAgo) / 2 || 1;
        const attrition = round1((terminated12mo / avgHc) * 100);
        const growth = current > 0 ? round1(((planned - current) / current) * 100) : planned > 0 ? 100 : 0;
        return { id: d.id, dept: d.name, current, planned, open, attrition, growth };
      })
      .filter((r) => r.current > 0 || r.open > 0)
      .sort((a, b) => b.current - a.current);
  }

  /* ── Capacity tab (headcount-vs-plan, dept × week) ───────────────── */

  async getCapacity(viewer: EmployeeViewer, workspaceId: string, db: PrismaClient) {
    const { employees, departments, openByDept } = await loadWorkforceData(viewer, workspaceId, db);
    const now = new Date();
    const weeks = lastNWeekEnds(8);

    const teams = departments
      .map((d) => {
        const deptEmployees = employees.filter((e) => e.departmentId === d.id);
        const current = deptEmployees.filter((e) => isActiveAt(e, now)).length;
        const planned = current + (openByDept.get(d.id) ?? 0);
        return { d, deptEmployees, current, planned };
      })
      .filter((x) => x.current > 0)
      .sort((a, b) => b.current - a.current)
      .slice(0, 8)
      .map(({ d, deptEmployees, planned }) => ({
        id: d.id,
        team: d.name,
        cells: weeks.map((w) => {
          const hc = deptEmployees.filter((e) => isActiveAt(e, w.end)).length;
          const pct = planned > 0 ? Math.round((hc / planned) * 100) : 0;
          return { week: w.label, pct };
        }),
      }));

    const latest = teams.map((t) => ({ team: t.team, pct: t.cells[t.cells.length - 1]?.pct ?? 0 }));
    const atCapacity = latest
      .filter((t) => t.pct >= CAPACITY_OVER_PCT)
      .sort((a, b) => b.pct - a.pct)
      .map((t) => ({
        team: t.team,
        value: t.pct,
        note: t.pct > 100 ? 'Over planned headcount — risk of overload' : t.pct === 100 ? 'Fully staffed against plan' : 'Close to planned headcount',
      }));
    const underutilized = latest
      .filter((t) => t.pct < CAPACITY_UNDER_PCT)
      .sort((a, b) => a.pct - b.pct)
      .map((t) => ({ team: t.team, value: t.pct, note: 'Below planned headcount band' }));

    let recommendation: string;
    const mostOver = atCapacity[0];
    const mostUnder = underutilized[0];
    if (mostOver && mostUnder) {
      recommendation = `${mostOver.team} is at ${mostOver.value}% of planned headcount while ${mostUnder.team} is at ${mostUnder.value}% — consider prioritizing ${mostOver.team}'s open requisitions or reallocating from ${mostUnder.team}.`;
    } else if (mostOver) {
      recommendation = mostOver.value >= 100
        ? `${mostOver.team} is at ${mostOver.value}% of planned headcount, with no open roles left to fill.`
        : `${mostOver.team} is at ${mostOver.value}% of planned headcount — prioritize closing its open requisitions.`;
    } else if (mostUnder) {
      recommendation = `${mostUnder.team} is at ${mostUnder.value}% of planned headcount — capacity is below plan.`;
    } else {
      recommendation = 'All teams are tracking within their planned headcount band.';
    }

    return {
      weeks: weeks.map((w) => w.label),
      teams,
      atCapacity,
      underutilized,
      recommendation,
    };
  }

  /* ── Forecast tab ─────────────────────────────────────────────────── */

  async getForecast(viewer: EmployeeViewer, workspaceId: string, db: PrismaClient) {
    const { employees } = await loadWorkforceData(viewer, workspaceId, db);
    const now = new Date();

    const months6 = lastNMonthEnds(6);
    const counts = months6.map((m) => employees.filter((e) => isActiveAt(e, m.end)).length);
    const deltas: number[] = [];
    for (let i = 1; i < counts.length; i++) deltas.push(counts[i]! - counts[i - 1]!);
    const avgDelta = deltas.length ? deltas.reduce((s, d) => s + d, 0) / deltas.length : 0;
    const minDelta = deltas.length ? Math.min(...deltas) : 0;
    const maxDelta = deltas.length ? Math.max(...deltas) : 0;
    const startHc = counts[counts.length - 1] ?? employees.filter((e) => isActiveAt(e, now)).length;

    let base = startHc;
    let low = startHc;
    let high = startHc;
    const series = next12MonthLabels().map((label) => {
      base = Math.max(0, Math.round(base + avgDelta));
      low = Math.max(0, Math.round(low + minDelta));
      high = Math.max(0, Math.round(high + maxDelta));
      if (high < low) [low, high] = [high, low];
      return { m: label, base, low, high };
    });

    const summary = {
      startHc,
      endBase: series[series.length - 1]!.base,
      endHigh: Math.max(...series.map((s) => s.high)),
      endLow: Math.min(...series.map((s) => s.low)),
      accuracy: computeForecastAccuracy(employees),
    };

    const headcountRows = await this.getHeadcount(viewer, workspaceId, db);
    const riskiest = [...headcountRows].sort((a, b) => b.attrition - a.attrition)[0];
    const risk =
      riskiest && riskiest.attrition > ATTRITION_RISK_THRESHOLD_PCT
        ? {
            departmentName: riskiest.dept,
            attritionPct: riskiest.attrition,
            text: `${riskiest.dept} attrition (${riskiest.attrition.toFixed(1)}%) is above the ${ATTRITION_RISK_THRESHOLD_PCT}% threshold — factor this into the low-case scenario.`,
          }
        : null;

    return { series, summary, risk };
  }

  /* ── Budget tab ───────────────────────────────────────────────────── */

  async getBudget(viewer: EmployeeViewer, workspaceId: string, db: PrismaClient) {
    const { employees, departments, openByDept } = await loadWorkforceData(viewer, workspaceId, db);
    const now = new Date();

    const activeNow = employees.filter((e) => isActiveAt(e, now));
    const companyAvgSalary = activeNow.length > 0 ? activeNow.reduce((s, e) => s + e.salary, 0) / 100 / activeNow.length : 0;

    const rows = departments
      .map((d) => {
        const deptActive = activeNow.filter((e) => e.departmentId === d.id);
        const current = deptActive.length;
        const open = openByDept.get(d.id) ?? 0;
        const headcount = current + open;
        const activeSalarySum = deptActive.reduce((s, e) => s + e.salary, 0) / 100;
        const avgSalary = current > 0 ? activeSalarySum / current : companyAvgSalary;
        const openCost = open * avgSalary;
        const totalSalary = activeSalarySum + openCost;
        const benefits = totalSalary * BENEFITS_LOAD;
        const total = totalSalary + benefits;
        return {
          id: d.id,
          dept: d.name,
          headcount,
          avgSalary: Math.round(avgSalary),
          totalSalary: Math.round(totalSalary),
          benefits: Math.round(benefits),
          total: Math.round(total),
        };
      })
      .filter((r) => r.headcount > 0)
      .sort((a, b) => b.total - a.total);

    const totals = rows.reduce(
      (acc, r) => ({
        headcount: acc.headcount + r.headcount,
        totalSalary: acc.totalSalary + r.totalSalary,
        benefits: acc.benefits + r.benefits,
        total: acc.total + r.total,
      }),
      { headcount: 0, totalSalary: 0, benefits: 0, total: 0 },
    );

    return { rows, totals };
  }
}

export const workforceService = new WorkforceService();
