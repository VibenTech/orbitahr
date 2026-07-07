import type { PrismaClient } from '@prisma/tenant-client';
import { hasPermission, type PermissionUser } from '../utils/hasPermission';

export interface DashboardStats {
  totalEmployees?: number;
  todayAttendance?: number;
  pendingRequests?: number;
  activeProjects?: number;
  totalDepartments?: number;
  monthlyRevenue?: number;
  upcomingHolidays?: number;
  systemAlerts?: number;
  newHires?: number;
  pendingLeaves?: number;
  activeJobPostings?: number;
  payrollProcessed?: number;
  attendanceRate?: number;
  upcomingReviews?: number;
  departmentCount?: number;
  teamSize?: number;
  teamAttendance?: number;
  teamProjects?: number;
  pendingApprovals?: number;
  teamProductivity?: number;
  overdueTasks?: number;
  upcomingDeadlines?: number;
  teamSatisfaction?: number;
  hoursThisWeek?: number;
  leaveBalance?: number;
  pendingTasks?: number;
  completedTasks?: number;
  performanceScore?: number;
  visaRenewals?: number;
  contractEnds?: number;
  onLeaveToday?: number;
  lateToday?: number;
  onsiteToday?: number;
  remoteToday?: number;
}

export interface DashboardActivity {
  id: string;
  action: string;
  user: string;
  time: string;
  type: 'success' | 'warning' | 'error' | 'info';
  department?: string;
}

export interface DashboardData {
  stats: DashboardStats;
  recentActivities: DashboardActivity[];
  quickActions?: any[];
  additionalData?: {
    departmentStats?: Array<{
      name: string;
      employees: number;
      attendance: number;
      projects: number;
    }>;
  };
}

export class DashboardService {
  async getAdminDashboard(caller: PermissionUser, db: PrismaClient): Promise<DashboardData> {
    try {
      const totalEmployees = await db.user.count({ where: { isActive: true } });

      const today = new Date(); today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
      const oneMonthAgo = new Date(); oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
      const sixtyDaysFromNow = new Date(today); sixtyDaysFromNow.setDate(sixtyDaysFromNow.getDate() + 60);
      const thirtyDaysFromNow = new Date(today); thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

      const todayAttendance = await db.attendance.count({ where: { checkIn: { gte: today, lt: tomorrow } } });
      const pendingRequests = await db.leaveRequest.count({ where: { status: 'PENDING' } });
      const activeProjects = await db.project.count({ where: { status: 'ACTIVE' } });
      const totalDepartments = await db.department.count();
      const newHires = await db.user.count({ where: { isActive: true, createdAt: { gte: oneMonthAgo } } });

      const visaRenewals = await db.workVisa.count({ where: { expiryDate: { gte: today, lt: sixtyDaysFromNow } } });
      const contractEnds = await db.user.count({ where: { isActive: true, contractEndDate: { gte: today, lt: thirtyDaysFromNow } } });

      // Determine attendance details
      const onsiteToday = await db.attendance.count({ where: { checkIn: { gte: today, lt: tomorrow }, isRemote: false } });
      const remoteToday = await db.attendance.count({ where: { checkIn: { gte: today, lt: tomorrow }, isRemote: true } });
      const lateToday = await db.attendance.count({ where: { checkIn: { gte: today, lt: tomorrow }, isLate: true } });

      // Count approved leave requests covering today
      const approvedLeavesToday = await db.leaveRequest.count({
        where: {
          status: 'APPROVED',
          startDate: { lte: today },
          endDate: { gte: today },
        }
      });

      const stats: DashboardStats = {
        totalEmployees,
        todayAttendance,
        pendingRequests,
        activeProjects,
        totalDepartments,
        newHires,
        visaRenewals,
        contractEnds,
        onsiteToday,
        remoteToday,
        lateToday,
        onLeaveToday: approvedLeavesToday,
      };

      return { stats, recentActivities: await this.getRecentActivities(caller, db) };
    } catch (error) {
      throw new Error('Failed to fetch admin dashboard data');
    }
  }

  async getHRDashboard(caller: PermissionUser, db: PrismaClient): Promise<DashboardData> {
    try {
      const totalEmployees = await db.user.count({ where: { isActive: true } });
      const newHires = await db.user.count({ where: { isActive: true, createdAt: { gte: new Date(new Date().setMonth(new Date().getMonth() - 1)) } } });
      const pendingLeaves = await db.leaveRequest.count({ where: { status: 'PENDING' } });
      const activeJobPostings = await db.job.count({ where: { isActive: true } });
      const departmentCount = await db.department.count({ where: { isActive: true } });

      const today = new Date(); today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);

      // Single round-trip: super-aggregate row (GROUPING = 1) = distinct attendees today;
      // detail rows = per-department DISTINCT user counts — avoids parallel queries + avoids in-app merges (PERF-007).
      type DeptPresentAggRow = {
        departmentId: string | null;
        present: bigint;
        dept_grouping: number;
      };
      const deptPresentRows = await db.$queryRaw<DeptPresentAggRow[]>`
        SELECT u."departmentId",
               COUNT(DISTINCT a."userId")::bigint AS present,
               GROUPING(u."departmentId") AS dept_grouping
         FROM attendance a
         INNER JOIN users u ON u.id = a."userId"
         WHERE a."checkIn" >= ${today} AND a."checkIn" < ${tomorrow}
         GROUP BY GROUPING SETS ((), (u."departmentId"))
      `;

      let uniqueAttendeesToday = 0;
      const presentTodayByDept = new Map<string | null, number>();
      for (const row of deptPresentRows) {
        const n = Number(row.present);
        if (Number(row.dept_grouping) === 1) uniqueAttendeesToday = n;
        else presentTodayByDept.set(row.departmentId, n);
      }

      const attendanceRate =
        totalEmployees > 0 ? Math.round((uniqueAttendeesToday / totalEmployees) * 100) : 0;

      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      const currentYear = now.getFullYear();
      const [currentPayrolls, processedPayrolls] = await Promise.all([
        db.payroll.count({ where: { month: currentMonth, year: currentYear } }),
        db.payroll.count({ where: { month: currentMonth, year: currentYear, status: { in: ['PROCESSED', 'PAID'] } } }),
      ]);
      const payrollProcessed = currentPayrolls > 0 ? Math.round((processedPayrolls / currentPayrolls) * 100) : 0;

      const departments = await db.department.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          _count: {
            select: {
              users: true,
              projects: true,
            },
          },
        },
        orderBy: { name: 'asc' },
      });

      const departmentStats = departments.map((department) => {
        const presentToday = presentTodayByDept.get(department.id) ?? 0;
        const employees = department._count.users;
        return {
          name: department.name,
          employees,
          attendance: employees > 0 ? Math.round((presentToday / employees) * 1000) / 10 : 0,
          projects: department._count.projects,
        };
      });

      const stats: DashboardStats = {
        totalEmployees, newHires, pendingLeaves, activeJobPostings, attendanceRate,
        payrollProcessed, upcomingReviews: 0, departmentCount,
      };

      return {
        stats,
        recentActivities: await this.getRecentActivities(caller, db),
        additionalData: { departmentStats },
      };
    } catch (error) {
      throw new Error('Failed to fetch HR dashboard data');
    }
  }

  async getManagerDashboard(caller: PermissionUser, db: PrismaClient): Promise<DashboardData> {
    try {
      const managerId = caller.userId;
      const teamMembers = await db.user.findMany({ where: { managerId }, select: { id: true } });
      const teamSize = teamMembers.length;

      const today = new Date(); today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);

      const teamAttendance = await db.attendance.count({ where: { user: { managerId }, checkIn: { gte: today, lt: tomorrow } } });
      const teamProjects = await db.project.count({
        where: { OR: [{ createdById: managerId }, { users: { some: { userId: { in: teamMembers.map((m) => m.id) } } } }] },
      });
      const pendingApprovals = await db.leaveRequest.count({ where: { user: { managerId }, status: 'PENDING' } });

      const teamMemberIds = teamMembers.map((m) => m.id);
      const now = new Date();
      const sevenDaysFromNow = new Date(now); sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

      const [overdueTasks, upcomingDeadlines, completedTasks, totalTasks] = await Promise.all([
        db.task.count({
          where: {
            users: { some: { userId: { in: teamMemberIds } } },
            dueDate: { lt: now },
            status: { notIn: ['COMPLETED', 'CANCELLED'] },
          },
        }),
        db.task.count({
          where: {
            users: { some: { userId: { in: teamMemberIds } } },
            dueDate: { gte: now, lte: sevenDaysFromNow },
            status: { notIn: ['COMPLETED', 'CANCELLED'] },
          },
        }),
        db.task.count({
          where: {
            users: { some: { userId: { in: teamMemberIds } } },
            status: 'COMPLETED',
          },
        }),
        db.task.count({
          where: {
            users: { some: { userId: { in: teamMemberIds } } },
            status: { notIn: ['CANCELLED'] },
          },
        }),
      ]);

      const teamProductivity = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      const stats: DashboardStats = {
        teamSize, teamAttendance, teamProjects, pendingApprovals,
        teamProductivity, overdueTasks, upcomingDeadlines,
      };

      return { stats, recentActivities: await this.getRecentActivities(caller, db) };
    } catch (error) {
      throw new Error('Failed to fetch manager dashboard data');
    }
  }

  async getEmployeeDashboard(caller: PermissionUser, db: PrismaClient): Promise<DashboardData> {
    try {
      const employeeId = caller.userId;
      const startOfWeek = new Date();
      startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay()); startOfWeek.setHours(0, 0, 0, 0);
      const endOfWeek = new Date(startOfWeek); endOfWeek.setDate(endOfWeek.getDate() + 7);

      const weeklyAttendance = await db.attendance.findMany({
        where: { userId: employeeId, checkIn: { gte: startOfWeek, lt: endOfWeek } },
        select: { checkIn: true, checkOut: true },
      });

      let hoursThisWeek = 0;
      for (const a of weeklyAttendance) {
        if (a.checkIn && a.checkOut) {
          hoursThisWeek += (a.checkOut.getTime() - a.checkIn.getTime()) / 3600000;
        }
      }

      const startOfMonth = new Date(); startOfMonth.setDate(1); startOfMonth.setHours(0, 0, 0, 0);
      const monthlyAttendance = await db.attendance.count({ where: { userId: employeeId, checkIn: { gte: startOfMonth } } });
      const workingDaysThisMonth = Math.floor((new Date().getDate() / 7) * 5);
      const attendanceRate = workingDaysThisMonth > 0 ? Math.round((monthlyAttendance / workingDaysThisMonth) * 100) : 0;

      const activeProjects = await db.project.count({ where: { users: { some: { userId: employeeId } }, status: 'ACTIVE' } });

      // Real task counts
      const pendingTasks = await db.task.count({
        where: { users: { some: { userId: employeeId } }, status: { in: ['TODO', 'IN_PROGRESS'] } },
      });
      const completedTasks = await db.task.count({
        where: { users: { some: { userId: employeeId } }, status: 'COMPLETED' },
      });

      // Upcoming task deadlines (tasks due within next 7 days)
      const upcomingDeadlines = await db.task.count({
        where: {
          users: { some: { userId: employeeId } },
          status: { notIn: ['COMPLETED', 'CANCELLED'] },
          dueDate: { gte: new Date(), lte: endOfWeek },
        },
      });

      // Real leave balance — sum remaining days across all leave types for current year
      const currentYear = new Date().getFullYear();
      const leaveBalances = await db.employeeLeaveBalance.aggregate({
        where: { userId: employeeId, year: currentYear },
        _sum: { remainingDays: true },
      });
      const leaveBalance = Number(leaveBalances._sum.remainingDays ?? 0)

      const stats: DashboardStats = {
        hoursThisWeek: Math.round(hoursThisWeek * 10) / 10,
        attendanceRate,
        activeProjects,
        leaveBalance,
        pendingTasks,
        completedTasks,
        upcomingDeadlines,
      };

      return { stats, recentActivities: await this.getRecentActivities(caller, db) };
    } catch (error) {
      throw new Error('Failed to fetch employee dashboard data');
    }
  }

  private async getRecentActivities(caller: PermissionUser, db: PrismaClient): Promise<DashboardActivity[]> {
    try {
      const activities: DashboardActivity[] = [];

      const leaveWhere: any = {};
      if (!hasPermission(caller, 'leave:view_all')) {
        if (hasPermission(caller, 'leave:view_team')) {
          leaveWhere.user = { managerId: caller.userId };
        } else {
          leaveWhere.userId = caller.userId;
        }
      }

      const recentLeaves = await db.leaveRequest.findMany({
        where: leaveWhere, take: 3, orderBy: { createdAt: 'desc' },
        include: { user: { select: { firstName: true, lastName: true } } },
      });
      for (const leave of recentLeaves) {
        activities.push({
          id: leave.id,
          action: `Leave request ${leave.status.toLowerCase()}`,
          user: `${leave.user.firstName} ${leave.user.lastName}`,
          time: this.getTimeAgo(leave.createdAt),
          type: leave.status === 'APPROVED' ? 'success' : leave.status === 'REJECTED' ? 'error' : 'info',
        });
      }

      const attendanceWhere: any = {};
      if (!hasPermission(caller, 'attendance:view_all')) {
        if (hasPermission(caller, 'attendance:view_team')) {
          attendanceWhere.user = { managerId: caller.userId };
        } else {
          attendanceWhere.userId = caller.userId;
        }
      }

      const recentAttendance = await db.attendance.findMany({
        where: attendanceWhere, take: 2, orderBy: { checkIn: 'desc' },
        include: { user: { select: { firstName: true, lastName: true } } },
      });
      for (const a of recentAttendance) {
        activities.push({
          id: a.id, action: 'Checked in',
          user: `${a.user.firstName} ${a.user.lastName}`,
          time: this.getTimeAgo(a.checkIn!), type: 'success',
        });
      }

      return activities.slice(0, 5);
    } catch {
      return [];
    }
  }

  private getTimeAgo(date: Date): string {
    const diffInMinutes = Math.floor((Date.now() - date.getTime()) / 60000);
    if (diffInMinutes < 60) return `${diffInMinutes} minutes ago`;
    if (diffInMinutes < 1440) { const h = Math.floor(diffInMinutes / 60); return `${h} hour${h > 1 ? 's' : ''} ago`; }
    const d = Math.floor(diffInMinutes / 1440); return `${d} day${d > 1 ? 's' : ''} ago`;
  }
}
