import type { Permission } from "@/lib/orbita/rbac";
// Dashboard domain — summary payload for the dynamic panels, per-role panel
// configuration, and the role catalog used by the panel configurator.
// Shapes mirror services/tenant-api/src/services/dashboardService.ts.
import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface AttendanceToday {
  scheduled: number;
  present: number;
  late: number;
  onLeave: number;
  absent: number;
  percent: number;
}

/** Self-service block — always the signed-in employee's own records. */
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
  /** Team/all-scope aggregate only — an 'own'-scope viewer sees their own pay
   *  via `me.payslip` instead, so this is null for them. */
  compensation: { headcount: number; monthlyTotals: { currencySymbol: string | null; amount: number }[] } | null;
  /** null when the signed-in user has no employee record. */
  me: MySummary | null;
}

export interface PanelConfigResponse {
  roleId: string;
  panels: string[];
}

export interface RoleSummary {
  permissions: Permission[];
  id: string;
  name: string;
  description: string | null;
  color: string;
  isSystem: boolean;
  userCount: number;
}

export const dashboardApi = {
  getSummary(): Promise<ApiResponse<DashboardSummary>> {
    return apiRequest<DashboardSummary>("/api/dashboard/summary");
  },

  /** Panel layout for the logged-in user's role. Empty list → use defaults. */
  getMyPanels(): Promise<ApiResponse<PanelConfigResponse>> {
    return apiRequest<PanelConfigResponse>("/api/dashboard/panels");
  },

  getRolePanels(roleId: string): Promise<ApiResponse<PanelConfigResponse>> {
    return apiRequest<PanelConfigResponse>(`/api/dashboard/panels/${roleId}`);
  },

  saveRolePanels(
    roleId: string,
    panels: Array<{ id: string; title: string; category: string }>,
  ): Promise<ApiResponse<PanelConfigResponse>> {
    return apiRequest<PanelConfigResponse>(`/api/dashboard/panels/${roleId}`, {
      method: "PUT",
      body: JSON.stringify({ panels }),
    });
  },
};

export const rolesApi = {
  list(): Promise<ApiResponse<RoleSummary[]>> {
    return apiRequest<RoleSummary[]>("/api/roles");
  },
};
