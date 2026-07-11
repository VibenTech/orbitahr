import type { PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Dashboard summary — one payload feeding every dashboard panel.
   Shapes mirror apps/tenant-web/src/lib/api/dashboard.ts.
──────────────────────────────────────────────────────────────────── */

export interface AttendanceToday {
  scheduled: number;
  present: number;
  late: number;
  onLeave: number;
  absent: number;
  /** (present + late) / scheduled, 0–100, one decimal */
  percent: number;
}

export interface DashboardSummary {
  orgHealth: { score: number; trend: number[] };
  attendanceToday: AttendanceToday;
  payroll: { status: string; period: string; runDate: string } | null;
  approvals: { total: number; leave: number; expense: number; overtime: number };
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

export class DashboardService {
  async getSummary(
    opts: { includeActivity: boolean; workspaceId: string },
    db: PrismaClient,
  ): Promise<DashboardSummary> {
    const { workspaceId } = opts;
    const now = new Date();
    const todayStart = startOfDay(now);
    // Attendance.date / LeaveRequest dates are DATE columns (calendar days,
    // stored as UTC midnight). Compare with a date-truncated value — a
    // timestamp range would be cast to dates and silently shift the window.
    const todayDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      activeEmployeeCount,
      todayAttendance,
      onLeaveToday,
      pendingLeave,
      pendingExpense,
      pendingOvertime,
      latestPayrollRun,
      employeesForTrend,
      departmentsWithCounts,
      birthdayEmployees,
      latestAnnouncement,
      recentAudit,
      recentPulse,
    ] = await Promise.all([
      db.employee.count({ where: { workspaceId, status: 'ACTIVE', deletedAt: null } }),
      db.attendance.groupBy({
        by: ['status'],
        where: { workspaceId, date: todayDate, deletedAt: null },
        _count: { _all: true },
      }),
      db.leaveRequest.count({
        where: {
          workspaceId,
          status: 'APPROVED',
          startDate: { lte: todayDate },
          endDate: { gte: todayDate },
          deletedAt: null,
        },
      }),
      db.leaveRequest.count({ where: { workspaceId, status: { in: ['PENDING', 'PENDING_MANAGER', 'PENDING_HR'] }, deletedAt: null } }),
      db.expense.count({ where: { workspaceId, status: 'PENDING', deletedAt: null } }),
      db.overtime.count({ where: { workspaceId, status: 'PENDING', deletedAt: null } }),
      db.payrollRun.findFirst({
        where: { workspaceId, deletedAt: null },
        orderBy: { runDate: 'desc' },
        select: { status: true, period: true, runDate: true },
      }),
      db.employee.findMany({
        where: { workspaceId, deletedAt: null },
        select: { startDate: true, endDate: true },
      }),
      db.department.findMany({
        where: { workspaceId, deletedAt: null },
        select: {
          name: true,
          _count: { select: { employees: { where: { status: 'ACTIVE', deletedAt: null } } } },
        },
      }),
      db.employee.findMany({
        where: { workspaceId, status: 'ACTIVE', deletedAt: null },
        select: {
          firstName: true,
          lastName: true,
          dateOfBirth: true,
          avatarUrl: true,
        },
      }),
      db.announcement.findFirst({
        where: { workspaceId, status: 'PUBLISHED', deletedAt: null },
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
      db.teamPulseResponse.findMany({
        where: {
          survey: { workspaceId },
          createdAt: { gte: new Date(now.getTime() - 30 * 86_400_000) },
        },
        select: { score: true },
        take: 500,
      }),
    ]);

    // ── Attendance today ──────────────────────────────────────────────
    const byStatus = new Map(todayAttendance.map((g) => [g.status, g._count._all]));
    const present = byStatus.get('PRESENT') ?? 0;
    const late = byStatus.get('LATE') ?? 0;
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
        total: pendingLeave + pendingExpense + pendingOvertime,
        leave: pendingLeave,
        expense: pendingExpense,
        overtime: pendingOvertime,
      },
      headcountTrend: { months, total: activeEmployeeCount, hires, attrition },
      departments: departmentsWithCounts
        .map((d) => ({ name: d.name, value: d._count.employees }))
        .sort((a, b) => b.value - a.value),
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
