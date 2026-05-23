import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

export interface AnalyticsDashboard {
  attendanceHeatmap: { date: string; present: number; absent: number; late: number }[];
  headcountTrend: { month: string; activeUsers: number }[];
  leaveUtilization: {
    year: number;
    totalApprovedDays: number;
    totalAllocatedDays: number;
    utilizationRate: number | null;
  };
  payrollCostByDepartment: { departmentId: string | null; departmentName: string; totalNet: number; employeeCount: number }[];
  projectCompletionRate: { total: number; completed: number; rate: number | null };
}

export class AnalyticsService {
  async getDashboard(
    db: PrismaClient,
    opts?: { heatmapDays?: number; trendMonths?: number; payrollYear?: number; leaveYear?: number },
  ): Promise<ApiResponse<AnalyticsDashboard>> {
    const heatmapDays = Math.min(Math.max(opts?.heatmapDays ?? 90, 7), 366);
    const trendMonths = Math.min(Math.max(opts?.trendMonths ?? 12, 1), 36);
    const now = new Date();
    const payrollYear = opts?.payrollYear ?? now.getFullYear();
    const leaveYear = opts?.leaveYear ?? now.getFullYear();

    const heatFrom = new Date(now);
    heatFrom.setDate(heatFrom.getDate() - heatmapDays);
    heatFrom.setHours(0, 0, 0, 0);

    const grouped = await db.attendance.groupBy({
      by: ['date', 'status'],
      where: { date: { gte: heatFrom } },
      _count: { _all: true },
    });

    const byDay = new Map<string, { present: number; absent: number; late: number }>();
    for (const row of grouped) {
      const d = new Date(row.date).toISOString().slice(0, 10);
      let cell = byDay.get(d);
      if (!cell) {
        cell = { present: 0, absent: 0, late: 0 };
        byDay.set(d, cell);
      }
      const n = row._count._all;
      if (row.status === 'PRESENT' || row.status === 'HALF_DAY') cell.present += n;
      else if (row.status === 'ABSENT') cell.absent += n;
      else if (row.status === 'LATE') cell.late += n;
    }

    const attendanceHeatmap = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, ...v }));

    const monthRefs = Array.from({ length: trendMonths }, (_, idx) => {
      const ref = new Date(now.getFullYear(), now.getMonth() - (trendMonths - 1 - idx), 1);
      return ref;
    });

    // Single DB round-trip: group active users by hire-month using raw SQL DATE_TRUNC.
    const trendStart = new Date(now.getFullYear(), now.getMonth() - (trendMonths - 1), 1);
    type HireMonthRow = { month: Date; count: bigint };
    const hireRows = await db.$queryRaw<HireMonthRow[]>`
      SELECT DATE_TRUNC('month', "hireDate") AS month, COUNT(*)::bigint AS count
      FROM "users"
      WHERE "isActive" = true AND "hireDate" IS NOT NULL
      GROUP BY DATE_TRUNC('month', "hireDate")
      ORDER BY month ASC
    `;

    // Build a cumulative headcount map: for each target month, sum all hires up to that month-end.
    // Convert raw rows to a sorted array of { monthMs, count } for efficient prefix-sum.
    const hireSorted = hireRows.map((r) => ({
      monthMs: new Date(r.month).getTime(),
      count: Number(r.count),
    })).sort((a, b) => a.monthMs - b.monthMs);

    const headcountTrend: AnalyticsDashboard['headcountTrend'] = monthRefs.map((ref) => {
      const monthEndMs = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
      const activeUsers = hireSorted
        .filter((r) => r.monthMs <= monthEndMs)
        .reduce((sum, r) => sum + r.count, 0);
      return {
        month: `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, '0')}`,
        activeUsers,
      };
    });

    // suppress unused-variable warning for trendStart (used only for documentation clarity)
    void trendStart;

    const approvedLeaves = await db.leaveRequest.findMany({
      where: {
        status: { in: ['APPROVED', 'HR_APPROVED', 'MANAGER_APPROVED'] },
        startDate: {
          gte: new Date(leaveYear, 0, 1),
          lte: new Date(leaveYear, 11, 31, 23, 59, 59, 999),
        },
      },
      select: { daysRequested: true },
    });
    const totalApprovedDays = approvedLeaves.reduce((s, r) => s + Number(r.daysRequested), 0);

    const balances = await db.employeeLeaveBalance.findMany({
      where: { year: leaveYear, isActive: true },
      select: { totalDays: true },
    });
    const totalAllocatedDays = balances.reduce((s, b) => s + Number(b.totalDays), 0);
    const utilizationRate =
      totalAllocatedDays > 0 ? Number(((totalApprovedDays / totalAllocatedDays) * 100).toFixed(2)) : null;

    const payrollRows = await db.payroll.findMany({
      where: { year: payrollYear, status: { in: ['PROCESSED', 'PAID'] } },
      select: {
        netSalary: true,
        user: { select: { departmentId: true, department: { select: { id: true, name: true } } } },
      },
    });
    const deptMap = new Map<string | null, { name: string; total: number; count: number }>();
    for (const r of payrollRows) {
      const deptId = r.user.departmentId ?? null;
      const name = r.user.department?.name ?? 'Unassigned';
      const net = Number(r.netSalary);
      const cur = deptMap.get(deptId) ?? { name, total: 0, count: 0 };
      cur.total += net;
      cur.count += 1;
      deptMap.set(deptId, cur);
    }
    const payrollCostByDepartment = [...deptMap.entries()].map(([departmentId, v]) => ({
      departmentId,
      departmentName: v.name,
      totalNet: Math.round(v.total * 100) / 100,
      employeeCount: v.count,
    }));

    const [projTotal, projDone] = await Promise.all([
      db.project.count(),
      db.project.count({ where: { status: 'COMPLETED' } }),
    ]);
    const projectCompletionRate = {
      total: projTotal,
      completed: projDone,
      rate: projTotal > 0 ? Number(((projDone / projTotal) * 100).toFixed(2)) : null,
    };

    return {
      success: true,
      message: 'Analytics summary',
      data: {
        attendanceHeatmap,
        headcountTrend,
        leaveUtilization: {
          year: leaveYear,
          totalApprovedDays,
          totalAllocatedDays,
          utilizationRate,
        },
        payrollCostByDepartment,
        projectCompletionRate,
      },
    };
  }

  async getWorkforceUtilization(db: PrismaClient): Promise<ApiResponse<any>> {
    const users = await db.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        department: { select: { name: true } },
        assignedTasks: {
          where: {
            task: {
              status: { notIn: ['COMPLETED', 'CANCELLED'] }
            }
          },
          select: {
            task: {
              select: {
                id: true,
                title: true,
                priority: true,
                dueDate: true,
                projectId: true,
                project: { select: { name: true } }
              }
            }
          }
        }
      },
      orderBy: { firstName: 'asc' }
    });

    const utilization = users.map(u => ({
      userId: u.id,
      name: `${u.firstName} ${u.lastName}`.trim(),
      avatarUrl: u.avatarUrl,
      department: u.department?.name ?? 'Unassigned',
      activeTaskCount: u.assignedTasks.length,
      tasks: u.assignedTasks.map(at => at.task),
      status: u.assignedTasks.length > 5 ? 'OVERLOADED' : u.assignedTasks.length > 3 ? 'BUSY' : 'AVAILABLE'
    }));

    return {
      success: true,
      message: 'Workforce utilization retrieved',
      data: utilization
    };
  }
}
