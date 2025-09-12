import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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
  additionalData?: any;
}

export class DashboardService {
  // Admin Dashboard Data
  async getAdminDashboard(companyId: string): Promise<DashboardData> {
    try {
      // Get basic company stats
      const totalEmployees = await prisma.user.count({
        where: { companyId }
      });

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const todayAttendance = await prisma.attendance.count({
        where: {
          user: { companyId },
          checkIn: {
            gte: today,
            lt: tomorrow
          }
        }
      });

      const pendingRequests = await prisma.leaveRequest.count({
        where: {
          user: { companyId },
          status: 'PENDING'
        }
      });

      const activeProjects = await prisma.project.count({
        where: {
          companyId,
          status: 'IN_PROGRESS'
        }
      });

      const totalDepartments = await prisma.department.count({
        where: { companyId }
      });

      // Mock additional stats for now
      const monthlyRevenue = 125000;
      const upcomingHolidays = 3;
      const systemAlerts = 2;

      const stats: DashboardStats = {
        totalEmployees,
        todayAttendance,
        pendingRequests,
        activeProjects,
        totalDepartments,
        monthlyRevenue,
        upcomingHolidays,
        systemAlerts
      };

      // Get recent activities
      const recentActivities = await this.getRecentActivities(companyId, 'admin');

      return {
        stats,
        recentActivities
      };
    } catch (error) {
      console.error('Error getting admin dashboard data:', error);
      throw new Error('Failed to fetch admin dashboard data');
    }
  }

  // HR Dashboard Data
  async getHRDashboard(companyId: string): Promise<DashboardData> {
    try {
      const totalEmployees = await prisma.user.count({
        where: { companyId }
      });

      const newHires = await prisma.user.count({
        where: {
          companyId,
          createdAt: {
            gte: new Date(new Date().setMonth(new Date().getMonth() - 1))
          }
        }
      });

      const pendingLeaves = await prisma.leaveRequest.count({
        where: {
          user: { companyId },
          status: 'PENDING'
        }
      });

      const activeJobPostings = await prisma.job.count({
        where: {
          companyId,
          isActive: true
        }
      });

      // Calculate attendance rate
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const todayAttendance = await prisma.attendance.count({
        where: {
          user: { companyId },
          checkIn: {
            gte: today,
            lt: tomorrow
          }
        }
      });

      const attendanceRate = totalEmployees > 0 ? Math.round((todayAttendance / totalEmployees) * 100) : 0;

      const stats: DashboardStats = {
        totalEmployees,
        newHires,
        pendingLeaves,
        activeJobPostings,
        attendanceRate,
        payrollProcessed: 98,
        upcomingReviews: 15,
        departmentCount: 8
      };

      const recentActivities = await this.getRecentActivities(companyId, 'hr');

      return {
        stats,
        recentActivities
      };
    } catch (error) {
      console.error('Error getting HR dashboard data:', error);
      throw new Error('Failed to fetch HR dashboard data');
    }
  }

  // Manager Dashboard Data
  async getManagerDashboard(managerId: string, companyId: string): Promise<DashboardData> {
    try {
      // Get team members (direct reports)
      const teamMembers = await prisma.user.findMany({
        where: {
          companyId,
          managerId
        },
        select: { id: true }
      });

      const teamSize = teamMembers.length;

      // Get today's team attendance
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const teamAttendance = await prisma.attendance.count({
        where: {
          user: {
            companyId,
            managerId
          },
          checkIn: {
            gte: today,
            lt: tomorrow
          }
        }
      });

      const teamProjects = await prisma.project.count({
        where: {
          companyId,
          OR: [
            { createdById: managerId },
            { users: { some: { userId: { in: teamMembers.map(m => m.id) } } } }
          ]
        }
      });

      const pendingApprovals = await prisma.leaveRequest.count({
        where: {
          user: { managerId },
          status: 'PENDING'
        }
      });

      const stats: DashboardStats = {
        teamSize,
        teamAttendance,
        teamProjects,
        pendingApprovals,
        teamProductivity: 87,
        overdueTasks: 2,
        upcomingDeadlines: 4,
        teamSatisfaction: 4.2
      };

      const recentActivities = await this.getRecentActivities(companyId, 'manager', managerId);

      return {
        stats,
        recentActivities
      };
    } catch (error) {
      console.error('Error getting manager dashboard data:', error);
      throw new Error('Failed to fetch manager dashboard data');
    }
  }

  // Employee Dashboard Data
  async getEmployeeDashboard(employeeId: string, companyId: string): Promise<DashboardData> {
    try {
      // Get employee's attendance for this week
      const startOfWeek = new Date();
      startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
      startOfWeek.setHours(0, 0, 0, 0);

      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(endOfWeek.getDate() + 7);

      const weeklyAttendance = await prisma.attendance.findMany({
        where: {
          userId: employeeId,
          checkIn: {
            gte: startOfWeek,
            lt: endOfWeek
          }
        },
        select: {
          checkIn: true,
          checkOut: true
        }
      });

      // Calculate hours this week
      let hoursThisWeek = 0;
      weeklyAttendance.forEach(attendance => {
        if (attendance.checkIn && attendance.checkOut) {
          const checkIn = new Date(attendance.checkIn);
          const checkOut = new Date(attendance.checkOut);
          const hours = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60);
          hoursThisWeek += hours;
        }
      });

      // Calculate attendance rate for this month
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const monthlyAttendance = await prisma.attendance.count({
        where: {
          userId: employeeId,
          checkIn: {
            gte: startOfMonth
          }
        }
      });

      const workingDaysThisMonth = Math.floor((new Date().getDate() / 7) * 5); // Rough calculation
      const attendanceRate = workingDaysThisMonth > 0 ? Math.round((monthlyAttendance / workingDaysThisMonth) * 100) : 0;

      // Get employee's projects
      const activeProjects = await prisma.project.count({
        where: {
          companyId,
          users: {
            some: { userId: employeeId }
          },
          status: 'IN_PROGRESS'
        }
      });

      // Get leave balance (mock for now)
      const leaveBalance = 12;

      const stats: DashboardStats = {
        hoursThisWeek: Math.round(hoursThisWeek * 10) / 10,
        attendanceRate,
        activeProjects,
        leaveBalance,
        pendingTasks: 3,
        completedTasks: 15,
        upcomingDeadlines: 2,
        performanceScore: 4.3
      };

      const recentActivities = await this.getRecentActivities(companyId, 'employee', employeeId);

      return {
        stats,
        recentActivities
      };
    } catch (error) {
      console.error('Error getting employee dashboard data:', error);
      throw new Error('Failed to fetch employee dashboard data');
    }
  }

  // Get recent activities based on role
  private async getRecentActivities(companyId: string, role: string, userId?: string): Promise<DashboardActivity[]> {
    try {
      const activities: DashboardActivity[] = [];

      // Get recent leave requests
      const recentLeaves = await prisma.leaveRequest.findMany({
        where: {
          user: { companyId },
          ...(role === 'manager' && userId ? { user: { managerId: userId } } : {}),
          ...(role === 'employee' && userId ? { userId: userId } : {})
        },
        take: 3,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: { firstName: true, lastName: true }
          }
        }
      });

      recentLeaves.forEach(leave => {
        activities.push({
          id: leave.id,
          action: `Leave request ${leave.status.toLowerCase()}`,
          user: `${leave.user.firstName} ${leave.user.lastName}`,
          time: this.getTimeAgo(leave.createdAt),
          type: leave.status === 'ADMIN_APPROVED' ? 'success' : leave.status === 'REJECTED' ? 'error' : 'info'
        });
      });

      // Get recent attendance records
      const recentAttendance = await prisma.attendance.findMany({
        where: {
          user: { companyId },
          ...(role === 'manager' && userId ? { user: { managerId: userId } } : {}),
          ...(role === 'employee' && userId ? { userId: userId } : {})
        },
        take: 2,
        orderBy: { checkIn: 'desc' },
        include: {
          user: {
            select: { firstName: true, lastName: true }
          }
        }
      });

      recentAttendance.forEach(attendance => {
        activities.push({
          id: attendance.id,
          action: 'Checked in',
          user: `${attendance.user.firstName} ${attendance.user.lastName}`,
          time: this.getTimeAgo(attendance.checkIn!),
          type: 'success'
        });
      });

      // Sort by time and return top 5
      return activities
        .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
        .slice(0, 5);
    } catch (error) {
      console.error('Error getting recent activities:', error);
      return [];
    }
  }

  private getTimeAgo(date: Date): string {
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

    if (diffInMinutes < 60) {
      return `${diffInMinutes} minutes ago`;
    } else if (diffInMinutes < 1440) {
      const hours = Math.floor(diffInMinutes / 60);
      return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    } else {
      const days = Math.floor(diffInMinutes / 1440);
      return `${days} day${days > 1 ? 's' : ''} ago`;
    }
  }
}
