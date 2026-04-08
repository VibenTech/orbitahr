import { apiClient } from './api';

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

export const dashboardApi = {
  // Get role-based dashboard data (unified endpoint)
  getDashboard: async (): Promise<DashboardData> => {
    const response = await apiClient.getDashboard();
    return response.data;
  },

  // Get admin dashboard data
  getAdminDashboard: async (): Promise<DashboardData> => {
    const response = await apiClient.getAdminDashboard();
    return response.data;
  },

  // Get HR dashboard data
  getHRDashboard: async (): Promise<DashboardData> => {
    const response = await apiClient.getHRDashboard();
    return response.data;
  },

  // Get manager dashboard data
  getManagerDashboard: async (): Promise<DashboardData> => {
    const response = await apiClient.getManagerDashboard();
    return response.data;
  },

  // Get employee dashboard data
  getEmployeeDashboard: async (): Promise<DashboardData> => {
    const response = await apiClient.getEmployeeDashboard();
    return response.data;
  }
};
