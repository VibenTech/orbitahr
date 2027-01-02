import { REAL_DEPARTMENT, REAL_STAFF } from '../utils/placeholderOwner';
import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import type { PermissionScope } from '../utils/permissionScope';
import { leaveBalanceService } from './leaveBalanceService';
import { visibleAnnouncements } from './announcementService';
import { calendarDay, getWorkspaceTimezone } from '../utils/workspaceTime';

/* ────────────────────────────────────────────────────────────────────
   Dashboard summary — one payload feeding every dashboard panel.
   Shapes mirror apps/tenant-web/src/lib/api/dashboard.ts.

   Every employee-derived aggregate is filtered through the viewer's
   row-visibility scope (own | team | department | all), resolved from
   `dashboard:view` the same way attendanceService does it. Choosing which
   panels to render is a frontend concern; keeping org-wide numbers away
   from an own-scope employee is this file's job — an Employee holds
   `dashboard:view` at scope `own`, so their summary must only ever count
   themselves, no matter which panels an admin puts on their layout.
──────────────────────────────────────────────────────────────────── */

export interface DashboardViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
  /** May decide their own requests; everyone else's own requests never wait on them. */
  isSuperAdmin?: boolean;
  /** How far the viewer may decide each kind of request; null when they can't decide it at all. */
  decides: Record<'leave' | 'expense' | 'overtime' | 'encashment', PermissionScope | null>;
  /** How far `payroll:view` reaches, whatever the dashboard's own reach is. */
  payrollScope: PermissionScope | null;
}

export interface AttendanceToday {
  scheduled: number;
  present: number;
  late: number;
  onLeave: number;
  absent: number;
  /** (present + late) / scheduled, 0–100, one decimal */
  percent: number;
}

/** Self-service block — always the signed-in employee, regardless of scope. */
export interface MySummary {
  today: {
    checkIn: string | null;
    checkOut: string | null;
    status: string;
    totalHours: number;
  } | null;
  month: {
    label: string;
    present: number;
    late: number;
    absent: number;
    onLeave: number;
    hours: number;
  };
  leaveBalances: Array<{
    type: string;
    color: string;
    allocated: number;
    used: number;
    remaining: number;
  }>;
  requests: { leave: number; expense: number; overtime: number; total: number };
  tasks: { open: number; overdue: number };
  /** null when there's no review for the signed-in employee in the active cycle. */
  performanceReview: {
    status: string;
    score: number | null;
    dueDate: string | null;
    cycleName: string;
  } | null;
  /** null when the signed-in employee has no active onboarding process. */
  onboarding: { progress: number; tasksDone: number; tasksTotal: number } | null;
  /** null when the signed-in employee has no payroll history yet. */
  payslip: { netPay: number; currencySymbol: string | null; period: string; status: string } | null;
}

export interface DashboardSummary {
  orgHealth: { score: number; trend: number[] };
  attendanceToday: AttendanceToday;
  payroll: { status: string; period: string; runDate: string } | null;
  approvals: { total: number; leave: number; expense: number; overtime: number; encashment: number };
  headcountTrend: {
    months: Array<{ month: string; total: number }>;
    total: number;
    hires: number;
    attrition: number;
  };
  departments: Array<{ name: string; value: number }>;
  recentActivity: Array<{
    actorName: string;
    action: string;
    resource: string;
    summary: string;
    timestamp: string;
  }> | null;
  birthdays: Array<{ name: string; date: string; avatarUrl: string | null }>;
  announcement: {
    title: string;
    body: string;
    category: string;
    publishDate: string;
  } | null;
  projects: { active: number };
  performance: { pendingReviews: number; activeCycle: string | null };
  onboarding: { onboarding: number; offboarding: number };
  /** Per-employee compensation cost is a team/all-scope aggregate — an
   *  'own'-scope viewer sees their own pay via `me.payslip` instead. */
  compensation: {
    headcount: number;
    /** One total per pay currency (null symbol = workspace base currency). */
    monthlyTotals: { currencySymbol: string | null; amount: number }[];
  } | null;
  /** null when the signed-in user has no employee record (e.g. a bare admin login). */
  me: MySummary | null;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfMonth(year: number, month: number): Date {
  return new Date(year, month + 1, 0, 23, 59, 59, 999);
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Next occurrence (from today) of a birth date, ignoring year. */
function nextBirthday(month: number, day: number, today: Date): Date {
  const candidate = new Date(today.getFullYear(), month, day);
  if (candidate < startOfDay(today)) candidate.setFullYear(today.getFullYear() + 1);
  return candidate;
}

/** A sentinel that matches no row, so a viewer missing an employee link sees nothing
 *  rather than everything. Mirrors attendanceService's scope filter. */
const NO_MATCH = '__none__';

/** Row-visibility filter for the Employee model — the basis of every scoped count. */
function employeeScopeWhere(
  viewer: Pick<DashboardViewer, 'employeeId' | 'departmentId'>,
  scope: PermissionScope,
): Prisma.EmployeeWhereInput {
  switch (scope) {
    case 'own':
      return { id: viewer.employeeId ?? NO_MATCH };
    case 'team':
      return { OR: [{ id: viewer.employeeId ?? NO_MATCH }, { managerId: viewer.employeeId ?? NO_MATCH }] };
    case 'department':
      return { OR: [{ id: viewer.employeeId ?? NO_MATCH }, { departmentId: viewer.departmentId ?? NO_MATCH }] };
    default:
      return {};
  }
}

const decimal = (v: unknown): number => (v == null ? 0 : Number(v));

const PENDING_LEAVE_STATUSES = ['PENDING', 'PENDING_MANAGER', 'PENDING_HR'] as const;

/** Row-visibility filter for Project — it has no direct `employee` field, so scope
 *  through ownership or team membership instead of the shared `ownedByScope` helper. */
function projectScopeWhere(viewer: DashboardViewer, empWhere: Prisma.EmployeeWhereInput): Prisma.ProjectWhereInput {
  if (viewer.scope === 'all') return {};
  return { OR: [{ owner: empWhere }, { members: { some: { employee: empWhere } } }] };
}

const PERIODS_PER_YEAR = { MONTHLY: 12, SEMI_MONTHLY: 24, BIWEEKLY: 26, WEEKLY: 52 } as const;

/** Salaries in different currencies can't be added together, so each currency gets its own monthly total. */
function monthlyTotalsByCurrency(
  rows: {
    baseSalary: number;
    payFrequency: keyof typeof PERIODS_PER_YEAR;
    currency: { symbol: string } | null;
    employee: { currency: { symbol: string } | null };
  }[],
): { currencySymbol: string | null; amount: number }[] {
  const cents = new Map<string | null, number>();
  for (const r of rows) {
    const symbol = r.currency?.symbol ?? r.employee.currency?.symbol ?? null;
    cents.set(symbol, (cents.get(symbol) ?? 0) + (r.baseSalary * PERIODS_PER_YEAR[r.payFrequency]) / 12);
  }
  return [...cents].map(([currencySymbol, c]) => ({ currencySymbol, amount: Math.round(c) / 100 }));
}

export class DashboardService {
  async getSummary(
    opts: { includeActivity: boolean; workspaceId: string; viewer: DashboardViewer },
    db: PrismaClient,
  ): Promise<DashboardSummary> {
    const { workspaceId, viewer } = opts;
    const orgWide = viewer.scope === 'all';
    const empWhere = employeeScopeWhere(viewer, viewer.scope);
    // Relation filter applied to every employee-owned record (attendance, leave,
    // expense, overtime). Empty for an 'all'-scope viewer, so Prisma skips it.
    const ownedByScope = orgWide ? {} : { employee: empWhere };

    // "Pending Approvals" counts what waits on this viewer: only what they may decide,
    // not their own requests, and not leave that has moved on to HR.
    const toDecide = (scope: PermissionScope) => ({
      ...(scope === 'all' ? {} : { employee: employeeScopeWhere(viewer, scope) }),
      ...(viewer.isSuperAdmin || !viewer.employeeId ? {} : { employeeId: { not: viewer.employeeId } }),
    });
    const { leave: leaveScope, expense: expenseScope, overtime: overtimeScope, encashment: encashmentScope } = viewer.decides;
    const leaveStages = leaveScope === 'all' ? PENDING_LEAVE_STATUSES : (['PENDING_MANAGER'] as const);
    const payrollScope = viewer.payrollScope;

    const now = new Date();
    // Attendance.date / LeaveRequest dates are DATE columns (calendar days,
    // stored as UTC midnight). Compare with a date-truncated value — a
    // timestamp range would be cast to dates and silently shift the window.
    // "Today" is the workspace's calendar day, the same one punches are filed under.
    const todayDate = calendarDay(now, await getWorkspaceTimezone(workspaceId, db));
    const monthStartDate = new Date(Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth(), 1));
    const todayStart = new Date(todayDate.getUTCFullYear(), todayDate.getUTCMonth(), todayDate.getUTCDate());

    const announcementWhere = await visibleAnnouncements({ employeeId: viewer.employeeId, departmentId: viewer.departmentId, canManage: false }, workspaceId, db);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      activeEmployeeCount,
      todayAttendance,
      onLeaveToday,
      pendingLeave,
      pendingExpense,
      pendingOvertime,
      pendingEncashment,
      latestPayrollRun,
      employeesForTrend,
      departmentsWithCounts,
      birthdayEmployees,
      latestAnnouncement,
      recentAudit,
      recentPulse,
      activeProjects,
      pendingReviews,
      activeCycle,
      onboardingActive,
      offboardingActive,
      compensationRows,
    ] = await Promise.all([
      db.employee.count({ where: { workspaceId, status: 'ACTIVE', deletedAt: null, ...empWhere, ...REAL_STAFF } }),
      db.attendance.groupBy({
        by: ['status', 'isLate'],
        where: { workspaceId, date: todayDate, deletedAt: null, employee: { ...empWhere, ...REAL_STAFF } },
        _count: { _all: true },
      }),
      db.leaveRequest.count({
        where: {
          workspaceId,
          status: 'APPROVED',
          startDate: { lte: todayDate },
          endDate: { gte: todayDate },
          deletedAt: null,
          employee: { ...empWhere, ...REAL_STAFF },
        },
      }),
      leaveScope
        ? db.leaveRequest.count({ where: { workspaceId, status: { in: [...leaveStages] }, deletedAt: null, ...toDecide(leaveScope) } })
        : 0,
      expenseScope ? db.expense.count({ where: { workspaceId, status: 'PENDING', deletedAt: null, ...toDecide(expenseScope) } }) : 0,
      overtimeScope ? db.overtime.count({ where: { workspaceId, status: 'PENDING', deletedAt: null, ...toDecide(overtimeScope) } }) : 0,
      encashmentScope ? db.leaveEncashment.count({ where: { workspaceId, status: 'PENDING', deletedAt: null, ...toDecide(encashmentScope) } }) : 0,
      // Payroll runs are an org-level artifact with no per-employee slice — a
      // scoped viewer gets nothing rather than a filtered-but-still-org number.
      payrollScope === 'all'
        ? db.payrollRun.findFirst({
            where: { workspaceId, deletedAt: null },
            orderBy: { runDate: 'desc' },
            select: { status: true, period: true, runDate: true },
          })
        : Promise.resolve(null),
      db.employee.findMany({
        where: { workspaceId, deletedAt: null, ...empWhere, ...REAL_STAFF },
        select: {
          startDate: true,
          endDate: true,
          status: true,
          department: { select: { name: true } },
        },
      }),
      // Org-wide viewers get every department (including empty ones); scoped
      // viewers get the distribution derived from the employees they can see.
      orgWide
        ? db.department.findMany({
            where: { workspaceId, deletedAt: null, ...REAL_DEPARTMENT },
            select: {
              name: true,
              _count: { select: { employees: { where: { status: 'ACTIVE', deletedAt: null, ...REAL_STAFF } } } },
            },
          })
        : Promise.resolve(null),
      // Performance optimization: Filter out employees without dateOfBirth in the DB query
      // to reduce payload size and JS processing memory/cycles.
      db.employee.findMany({
        where: { workspaceId, status: 'ACTIVE', deletedAt: null, dateOfBirth: { not: null } },
        select: {
          firstName: true,
          lastName: true,
          dateOfBirth: true,
          avatarUrl: true,
        },
      }),
      db.announcement.findFirst({
        where: { workspaceId, deletedAt: null, ...announcementWhere },
        orderBy: [{ pinToTop: 'desc' }, { publishDate: 'desc' }],
        select: { title: true, body: true, category: true, publishDate: true },
      }),
      opts.includeActivity
        ? db.auditLog.findMany({
            where: { OR: [{ workspaceId }, { workspaceId: null }] },
            orderBy: { timestamp: 'desc' },
            take: 8,
            select: { actorName: true, action: true, resource: true, summary: true, timestamp: true },
          })
        : Promise.resolve(null),
      // Pulse responses are anonymous and org-wide; only an org-wide viewer may
      // blend them into the health score.
      orgWide
        ? db.teamPulseResponse.findMany({
            where: {
              survey: { workspaceId },
              createdAt: { gte: new Date(now.getTime() - 30 * 86_400_000) },
            },
            select: { score: true },
            take: 500,
          })
        : Promise.resolve([]),
      db.project.count({
        where: { workspaceId, deletedAt: null, status: { not: 'DONE' }, ...projectScopeWhere(viewer, empWhere) },
      }),
      db.performanceReview.count({
        where: {
          workspaceId,
          deletedAt: null,
          status: { in: ['NOT_STARTED', 'IN_PROGRESS'] },
          cycle: { status: 'ACTIVE' },
          ...ownedByScope,
        },
      }),
      db.performanceCycle.findFirst({
        where: { workspaceId, status: 'ACTIVE', deletedAt: null },
        orderBy: { startDate: 'desc' },
        select: { name: true },
      }),
      // Reached through the employee, as on their own pages: the process's `workspaceId` is optional and often empty.
      db.onboardingProcess.count({
        where: { deletedAt: null, status: { in: ['PENDING', 'IN_PROGRESS'] }, employee: { workspaceId, ...empWhere } },
      }),
      db.offboardingProcess.count({
        where: { deletedAt: null, status: 'IN_PROGRESS', employee: { workspaceId, ...empWhere } },
      }),
      // Compensation cost is a team/all-scope aggregate — an own-scope viewer's
      // pay is surfaced through `me.payslip` instead, not this rollup.
      !payrollScope || payrollScope === 'own'
        ? Promise.resolve(null)
        : db.employeeCompensation.findMany({
            where: { workspaceId, effectiveTo: null, employee: { status: 'ACTIVE', deletedAt: null, ...employeeScopeWhere(viewer, payrollScope) } },
            select: {
              baseSalary: true,
              payFrequency: true,
              currency: { select: { symbol: true } },
              employee: { select: { currency: { select: { symbol: true } } } },
            },
          }),
    ]);

    // ── Attendance today ──────────────────────────────────────────────
    // A half day still turned up; it counts as late when the person came in late.
    const cameIn = todayAttendance.filter((g) => ['PRESENT', 'LATE', 'HALF_DAY'].includes(g.status));
    const sumOf = (groups: typeof cameIn) => groups.reduce((sum, g) => sum + g._count._all, 0);
    const late = sumOf(cameIn.filter((g) => g.status === 'LATE' || g.isLate));
    const present = sumOf(cameIn) - late;
    const scheduled = Math.max(activeEmployeeCount - onLeaveToday, 0);
    const absent = Math.max(scheduled - present - late, 0);
    const percent = scheduled > 0 ? Math.round(((present + late) / scheduled) * 1000) / 10 : 0;

    const attendanceToday: AttendanceToday = {
      scheduled,
      present,
      late,
      onLeave: onLeaveToday,
      absent,
      percent,
    };

    // ── Headcount trend (active employees at each month end) ─────────
    const months: Array<{ month: string; total: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const ref = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = endOfMonth(ref.getFullYear(), ref.getMonth());
      const total = employeesForTrend.filter(
        (e) => e.startDate <= monthEnd && (!e.endDate || e.endDate > monthEnd),
      ).length;
      months.push({ month: MONTH_SHORT[ref.getMonth()] ?? '', total });
    }
    const hires = employeesForTrend.filter((e) => e.startDate >= sixMonthsAgo).length;
    const attrition = employeesForTrend.filter((e) => e.endDate && e.endDate >= sixMonthsAgo).length;

    // ── Department distribution ───────────────────────────────────────
    let departments: Array<{ name: string; value: number }>;
    if (departmentsWithCounts) {
      departments = departmentsWithCounts.map((d) => ({ name: d.name, value: d._count.employees }));
    } else {
      const counts = new Map<string, number>();
      for (const e of employeesForTrend) {
        if (e.status !== 'ACTIVE' || !e.department) continue;
        counts.set(e.department.name, (counts.get(e.department.name) ?? 0) + 1);
      }
      departments = Array.from(counts, ([name, value]) => ({ name, value }));
    }
    departments.sort((a, b) => b.value - a.value);

    // ── Org health: attendance rate blended with team-pulse engagement ─
    const engagementAvg =
      recentPulse.length > 0
        ? (recentPulse.reduce((s, r) => s + r.score, 0) / recentPulse.length) * 10
        : null;
    const orgScore =
      engagementAvg !== null
        ? Math.round(0.6 * percent + 0.4 * engagementAvg)
        : Math.round(percent);
    // No historical health snapshots yet — derive a gentle ramp anchored at
    // the current score so the sparkline stays meaningful.
    const orgTrend = months.map((_, i) => Math.max(0, orgScore - (5 - i)));

    // ── Birthdays in the next 30 days ─────────────────────────────────
    // Deliberately NOT scope-filtered: birthdays are company-social info that
    // every role's dashboard is meant to show, and the payload carries no
    // sensitive field (name + day + avatar only).
    const horizon = new Date(todayStart.getTime() + 30 * 86_400_000);
    const birthdays = birthdayEmployees
      .flatMap((e) => {
        const dob = e.dateOfBirth;
        if (!dob || Number.isNaN(dob.getTime())) return [];
        const next = nextBirthday(dob.getMonth(), dob.getDate(), now);
        if (next > horizon) return [];
        return [{
          name: `${e.firstName} ${e.lastName}`,
          date: next.toISOString(),
          avatarUrl: e.avatarUrl,
          sortKey: next.getTime(),
        }];
      })
      .sort((a, b) => a.sortKey - b.sortKey)
      .slice(0, 5)
      .map(({ sortKey: _sortKey, ...rest }) => rest);

    const me = await this.getMySummary(viewer.employeeId, workspaceId, now, todayDate, monthStartDate, db);

    return {
      orgHealth: { score: orgScore, trend: orgTrend },
      attendanceToday,
      payroll: latestPayrollRun
        ? {
            // Enum values are UPPER_CASE in the DB; the UI renders lowercase labels.
            status: latestPayrollRun.status.toLowerCase(),
            period: latestPayrollRun.period,
            runDate: latestPayrollRun.runDate.toISOString(),
          }
        : null,
      approvals: {
        total: pendingLeave + pendingExpense + pendingOvertime + pendingEncashment,
        leave: pendingLeave,
        expense: pendingExpense,
        overtime: pendingOvertime,
        encashment: pendingEncashment,
      },
      headcountTrend: { months, total: activeEmployeeCount, hires, attrition },
      departments,
      recentActivity: recentAudit
        ? recentAudit.map((a) => ({
            actorName: a.actorName,
            action: a.action,
            resource: a.resource,
            summary: a.summary,
            timestamp: a.timestamp.toISOString(),
          }))
        : null,
      birthdays,
      announcement: latestAnnouncement
        ? {
            title: latestAnnouncement.title,
            body: latestAnnouncement.body,
            category: latestAnnouncement.category,
            publishDate: latestAnnouncement.publishDate.toISOString(),
          }
        : null,
      projects: { active: activeProjects },
      performance: { pendingReviews, activeCycle: activeCycle?.name ?? null },
      onboarding: { onboarding: onboardingActive, offboarding: offboardingActive },
      // baseSalary is stored in cents — convert to major currency units, same
      // convention as payrollService.
      compensation: compensationRows
        ? {
            headcount: compensationRows.length,
            monthlyTotals: monthlyTotalsByCurrency(compensationRows),
          }
        : null,
      me,
    };
  }

  /* ── Self-service block — the viewer's own records, never anyone else's ── */

  private async getMySummary(
    employeeId: string | null,
    workspaceId: string,
    now: Date,
    todayDate: Date,
    monthStartDate: Date,
    db: PrismaClient,
  ): Promise<MySummary | null> {
    if (!employeeId) return null;

    const [
      todayRow,
      monthRows,
      balances,
      myLeave,
      myExpense,
      myOvertime,
      myTasks,
      myReview,
      myOnboarding,
      myPayslip,
    ] = await Promise.all([
      db.attendance.findFirst({
        where: { workspaceId, employeeId, date: todayDate, deletedAt: null },
        select: { checkIn: true, checkOut: true, status: true, totalHours: true },
      }),
      db.attendance.findMany({
        where: {
          workspaceId,
          employeeId,
          date: { gte: monthStartDate, lte: todayDate },
          deletedAt: null,
        },
        select: { status: true, totalHours: true },
      }),
      leaveBalanceService.list({ employeeId }, { employeeId, departmentId: null, scope: 'own' }, workspaceId, db),
      db.leaveRequest.count({
        where: { workspaceId, employeeId, status: { in: [...PENDING_LEAVE_STATUSES] }, deletedAt: null },
      }),
      db.expense.count({ where: { workspaceId, employeeId, status: 'PENDING', deletedAt: null } }),
      db.overtime.count({ where: { workspaceId, employeeId, status: 'PENDING', deletedAt: null } }),
      db.task.findMany({
        where: { workspaceId, deletedAt: null, isComplete: false, assigneeIds: { has: employeeId } },
        select: { dueDate: true },
      }),
      db.performanceReview.findFirst({
        where: { workspaceId, employeeId, deletedAt: null, cycle: { status: 'ACTIVE' } },
        orderBy: { dueDate: 'asc' },
        select: { status: true, score: true, dueDate: true, cycle: { select: { name: true } } },
      }),
      db.onboardingProcess.findFirst({
        where: { userId: employeeId, employee: { workspaceId }, deletedAt: null, status: { in: ['PENDING', 'IN_PROGRESS'] } },
        select: { tasks: { where: { deletedAt: null }, select: { completedAt: true } } },
      }),
      db.payrollItem.findFirst({
        // A slip is the employee's to see only once its run is approved.
        where: { employeeId, payrollRun: { workspaceId, deletedAt: null, status: { in: ['APPROVED', 'PAID'] } } },
        orderBy: { payrollRun: { runDate: 'desc' } },
        select: { netPay: true, employee: { select: { currency: { select: { symbol: true } } } }, payrollRun: { select: { period: true, status: true } } },
      }),
    ]);

    const month = {
      label: `${MONTH_SHORT[now.getMonth()] ?? ''} ${now.getFullYear()}`,
      present: monthRows.filter((r) => r.status === 'PRESENT' || r.status === 'HALF_DAY').length,
      late: monthRows.filter((r) => r.status === 'LATE').length,
      absent: monthRows.filter((r) => r.status === 'ABSENT').length,
      onLeave: monthRows.filter((r) => r.status === 'ON_LEAVE').length,
      hours: Math.round(monthRows.reduce((s, r) => s + decimal(r.totalHours), 0) * 10) / 10,
    };

    return {
      today: todayRow
        ? {
            checkIn: todayRow.checkIn?.toISOString() ?? null,
            checkOut: todayRow.checkOut?.toISOString() ?? null,
            status: todayRow.status,
            totalHours: decimal(todayRow.totalHours),
          }
        : null,
      month,
      leaveBalances: balances
        .map((b) => ({ type: b.leaveTypeName, color: b.color, allocated: b.allocated, used: b.used, remaining: b.remaining }))
        .sort((a, b) => b.allocated - a.allocated)
        .slice(0, 4),
      requests: {
        leave: myLeave,
        expense: myExpense,
        overtime: myOvertime,
        total: myLeave + myExpense + myOvertime,
      },
      tasks: {
        open: myTasks.length,
        overdue: myTasks.filter((t) => t.dueDate && t.dueDate < now).length,
      },
      performanceReview: myReview
        ? {
            status: myReview.status,
            score: myReview.score == null ? null : decimal(myReview.score),
            dueDate: myReview.dueDate.toISOString(),
            cycleName: myReview.cycle.name,
          }
        : null,
      onboarding: myOnboarding
        ? {
            progress:
              myOnboarding.tasks.length > 0
                ? Math.round((myOnboarding.tasks.filter((t) => t.completedAt).length / myOnboarding.tasks.length) * 100)
                : 0,
            tasksDone: myOnboarding.tasks.filter((t) => t.completedAt).length,
            tasksTotal: myOnboarding.tasks.length,
          }
        : null,
      payslip: myPayslip
        ? {
            netPay: myPayslip.netPay / 100,
            currencySymbol: myPayslip.employee.currency?.symbol ?? null,
            period: myPayslip.payrollRun.period,
            status: myPayslip.payrollRun.status.toLowerCase(),
          }
        : null,
    };
  }

  /* ── Panel configuration (DashboardPanelConfig) ───────────────────── */

  async getPanelConfig(roleId: string, db: PrismaClient): Promise<string[]> {
    const rows = await db.dashboardPanelConfig.findMany({
      where: { roleId, isEnabled: true, deletedAt: null },
      orderBy: { displayOrder: 'asc' },
      select: { panelId: true },
    });
    return rows.map((r) => r.panelId);
  }

  async savePanelConfig(
    roleId: string,
    panels: Array<{ id: string; title?: string; category?: string }>,
    db: PrismaClient,
  ): Promise<string[]> {
    const role = await db.role.findUnique({ where: { id: roleId }, select: { id: true } });
    if (!role) throw new Error('Role not found');

    await db.$transaction([
      db.dashboardPanelConfig.deleteMany({ where: { roleId } }),
      db.dashboardPanelConfig.createMany({
        data: panels.map((p, i) => ({
          roleId,
          panelId: p.id,
          panelTitle: p.title ?? p.id,
          panelCategory: p.category ?? 'general',
          displayOrder: i,
          isEnabled: true,
        })),
      }),
    ]);
    return panels.map((p) => p.id);
  }
}

export const dashboardService = new DashboardService();
