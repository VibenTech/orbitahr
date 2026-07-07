// API client for OrbitaHR backend
//
// All requests are made to relative paths and routed through the Next.js BFF
// proxy at /api/[...path]/route.ts. The proxy injects the auth token (read
// from an httpOnly cookie) and X-Tenant-Slug (derived from subdomain or a
// server-set cookie) before forwarding to tenant-api. The browser never sees
// the backend URL, the token, or the slug.
import type { UserRole } from '@/lib/role-utils'
import { redirectToLogin } from './auth-redirect';

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// User types
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  permissions: string[];
  isSuperAdmin?: boolean;
  avatar?: string;
  avatarUrl?: string;
  departmentId?: string;
  positionId?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  hireDate: string;
  isActive: boolean;
  biometricId?: string | null;
  isOnboarded?: boolean;
  employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACTOR' | 'INTERN';
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID';
  workingHours?: number;
  basicSalary?: number;
  salary?: number;
  currency?: string;
  currencyId?: string | null;
  currencyRef?: {
    id: string;
    code: string;
    name: string;
    symbol: string;
  } | null;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  bankAccountNumber?: string;
  bankName?: string;
  bankBranchCode?: string;
  allowances?: Array<{
    name: string;
    amount: number;
  }>;
  notes?: string;
  company?: {
    id: string;
    name: string;
  };
  department?: {
    id: string;
    name: string;
  };
  position?: {
    id: string;
    title: string;
    description?: string;
  };
  manager?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  salaryAllowances?: Array<{
    id: string;
    name: string;
    amount: number;
    isActive: boolean;
  }>;
  createdAt?: string;
  updatedAt?: string;
}

// Auth types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  companyName: string;
  companySize: string;
  confirmPassword: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  departmentId?: string;
  positionId?: string;
  avatarUrl?: string | null;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  hireDate: string;
  managerId?: string;
  employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACTOR' | 'INTERN';
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID';
  workingHours?: number;
  basicSalary?: number;
  salary?: number;
  currencyId?: string | null;
  allowances?: Array<{
    name: string;
    amount: number;
  }>;
}

/** HR create-employee: password optional (tenant-api generates temp password if omitted). */
export type CreateEmployeeRequest = Omit<RegisterRequest, 'password'> & { password?: string };

export interface AuthResponse {
  user: User;
  token: string;
}

// Query types
export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export interface SortQuery {
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface FilterQuery {
  search?: string;
  status?: string;
  role?: UserRole;
  departmentId?: string;
  projectId?: string;
  userId?: string;
  managerId?: string;
  type?: string;
  dateFrom?: string;
  dateTo?: string;
  isActive?: boolean;
  year?: number;
  isRecurring?: boolean;
}

// Public Holiday types
export interface PublicHoliday {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  description?: string;
  isRecurring: boolean;
  createdAt: string;
  updatedAt: string;
}

// Attendance Rules types
export interface AttendanceRules {
  id: string;
  standardCheckInTime: string;
  standardCheckOutTime: string;
  lateThreshold: string;
  halfDayThreshold: string;
  workingHoursPerDay: number;
  breakDurationMinutes: number;
  gracePeriodMinutes: number;
  maxLateArrivalsPerMonth: number;
  autoMarkAbsentAfterHours: number;
  weekendWorking: boolean;
  holidayWorking: boolean;
  flexibleTimings: boolean;
  remoteWorkAllowed: boolean;
  overtimeThreshold: number;
  overtimeMultiplier: number;
  workingDays: number[];
  workingHoursStart: string;
  workingHoursEnd: string;
  requireLocationCheckIn: boolean;
  allowedCheckInRadius?: number | null;
  officeLatitude?: number | null;
  officeLongitude?: number | null;
  lateThresholdMinutes?: number;
  halfDayThresholdMinutes?: number;
  autoCheckOutEnabled?: boolean;
  autoCheckOutTime?: string | null;
  sendLateNotifications: boolean;
  sendOvertimeNotifications: boolean;
  notificationEmail?: string | null;
  requireManagerLeaveApproval: boolean;
  requireHrLeaveApproval: boolean;
  requireAdminLeaveApproval: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveApprovalPolicy {
  requireManagerLeaveApproval: boolean;
  requireHrLeaveApproval: boolean;
  requireAdminLeaveApproval: boolean;
}

export interface PermissionGroup {
  id: string
  name: string
  description?: string
  permissions: Permission[]
}

export interface Position {
  id: string
  title: string
  description?: string
  departmentId?: string | null
  roleId?: string | null
  isActive: boolean
  version: number
  createdAt: Date
  updatedAt: Date
  department?: {
    id: string
    name: string
  }
  role?: {
    id: string
    name: string
    label: string
  }
  permissions: Permission[]
  permissionGroups?: Array<{
    group: PermissionGroup
  }>
  _count?: {
    users: number
  }
}

export interface Department {
  id: string
  name: string
  description?: string
  managerId?: string | null
  isActive?: boolean
  manager?: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
  }
  _count?: {
    users: number
  }
}

export interface Currency {
  id: string
  code: string
  name: string
  symbol: string
  isEnabled: boolean
  isDefault: boolean
}

export interface Space {
  id: string
  name: string
  description?: string
  color?: string
  icon?: string
  isActive?: boolean
  projects?: any[]
  _count?: {
    projects: number
  }
}

export interface Manager {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  positionId?: string
}

export interface Permission {
  id: string
  key: string
  label: string
  group: string
}

export interface Role {
  id: string
  name: string
  label: string
  isSystem: boolean
  version: number
  userCount: number
  permissions: Permission[]
}

// ── Overtime Approval types ───────────────────────────────────────────────────
export interface OvertimeRecord {
  id: string
  source: 'ATTENDANCE' | 'MANUAL'
  userId: string
  date: string
  checkIn: string | null
  checkOut: string | null
  overtimeHours: number | null
  totalHours: number | null
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED'
  approvalNotes: string | null
  approvedAt: string | null
  reason: string | null
  user: {
    id: string
    firstName: string
    lastName: string
    avatarUrl: string | null
    department: { name: string } | null
  }
}

/** @deprecated Use OvertimeRecord */
export type AttendanceWithOvertime = OvertimeRecord

// ── Leave Encashment types ────────────────────────────────────────────────────
export interface LeaveEncashment {
  id: string
  userId: string
  leaveTypeId: string
  year: number
  daysRequested: number
  amountPerDay: number
  totalAmount: number
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  notes: string | null
  reviewNotes: string | null
  reviewedAt: string | null
  user: { id: string; firstName: string; lastName: string }
  leaveType: { id: string; name: string }
  reviewer: { id: string; firstName: string; lastName: string } | null
}

export interface LeaveBalance {
  leaveTypeId: string
  leaveTypeName: string
  totalDays: number
  usedDays: number
  remainingDays: number
}

export interface LeaveTypeOption {
  id: string
  name: string
  maxDaysPerYear: number
  isPaid: boolean
}

export interface PublicJob {
  id: string;
  title: string;
  description: string;
  department: string;
  location: string;
  type: string;
  isRemote: boolean;
  salaryRange?: string;
  postedAt: string;
  requirements?: string;
  benefits?: string;
}

class ApiClient {
  // Singleton refresh promise so concurrent 401s don't trigger multiple refresh calls
  private refreshPromise: Promise<boolean> | null = null;

  private async tryRefreshToken(): Promise<boolean> {
    if (!this.refreshPromise) {
      this.refreshPromise = fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'same-origin',
      })
        .then((r) => r.ok)
        .catch(() => false)
        .finally(() => {
          this.refreshPromise = null;
        });
    }
    return this.refreshPromise;
  }

  async request<T>(
    endpoint: string,
    options: RequestInit = {},
    _isRetry = false,
  ): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    // Only set Content-Type to application/json if not already set and body is not FormData
    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const config: RequestInit = {
      ...options,
      credentials: 'same-origin',
      headers,
    };

    try {
      const response = await fetch(endpoint, config);

      if (!response.ok) {
        // On 401, attempt a silent token refresh then retry once.
        // Skip if we are already on the login page or this is already a retry.
        if (
          response.status === 401 &&
          !_isRetry &&
          typeof window !== 'undefined' &&
          !window.location.pathname.includes('/login')
        ) {
          const refreshed = await this.tryRefreshToken();
          if (refreshed) {
            return this.request<T>(endpoint, options, true);
          }
          redirectToLogin();
          throw new Error('Session expired. Please log in again.');
        }

        let errorMessage = `HTTP error! status: ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorMessage;
        } catch {
          errorMessage = response.statusText || errorMessage;
        }

        // 401 on login page — let the form show the error
        if (response.status === 401 && typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
          redirectToLogin();
        }

        throw new Error(errorMessage);
      }

      const data = await response.json();
      return data;
    } catch (error) {

      if (error instanceof Error) {
        if (error.message.includes('Failed to fetch')) {
          throw new Error('Unable to connect to server. Please check your internet connection and try again.');
        }
        throw error;
      }
      throw new Error('Network error occurred');
    }
  }

  // Auth endpoints
  async signup(userData: SignupRequest): Promise<ApiResponse<AuthResponse>> {
    return this.request('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async login(email: string, password: string, slug?: string): Promise<ApiResponse<AuthResponse>> {
    return this.request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, slug }),
    });
  }

  async register(userData: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
    return this.request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async getProfile(): Promise<ApiResponse<User>> {
    return this.request('/api/auth/profile');
  }

  async updateProfile(updates: Partial<User>): Promise<ApiResponse<User>> {
    return this.request('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<ApiResponse<any>> {
    return this.request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }

  async getMyData(): Promise<ApiResponse<any>> {
    return this.request('/api/auth/my-data');
  }

  async adminResetPassword(userId: string, newPassword?: string): Promise<ApiResponse<{ temporaryPassword?: string }>> {
    return this.request(`/api/auth/admin-reset-password/${userId}`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
  }

  async eraseMyData(): Promise<ApiResponse<any>> {
    return this.request('/api/auth/my-data', { method: 'DELETE' });
  }

  async forgotPassword(email: string): Promise<ApiResponse<any>> {
    return this.request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async resetPassword(token: string, newPassword: string): Promise<ApiResponse<any>> {
    return this.request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
  }

  async acceptInvite(token: string, newPassword: string, profileData: { firstName: string; lastName: string }): Promise<ApiResponse<any>> {
    return this.request('/api/auth/accept-invite', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword, ...profileData }),
    });
  }

  async acceptGuestInvite(
    token: string,
    newPassword: string,
    profileData: { firstName: string; lastName: string; phone?: string; address?: string },
  ): Promise<ApiResponse<any>> {
    return this.request('/api/auth/accept-guest-invite', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword, ...profileData }),
    });
  }

  async inviteProjectGuest(
    projectId: string,
    email: string,
    projectRole: string,
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/projects/${projectId}/invite-guest`, {
      method: 'POST',
      body: JSON.stringify({ email, projectRole }),
    });
  }

  async revokeProjectInvite(
    projectId: string,
    inviteId: string,
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/projects/${projectId}/invites/${inviteId}`, {
      method: 'DELETE',
    });
  }



  async getAuditLogs(params?: Record<string, string | number>): Promise<ApiResponse<any>> {
    const q = params ? '?' + new URLSearchParams(params as Record<string, string>).toString() : '';
    return this.request(`/api/audit-logs${q}`);
  }

  async getAnnouncements(params?: { page?: number; limit?: number }): Promise<ApiResponse<any>> {
    const q = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return this.request(`/api/announcements${q}`);
  }

  async createAnnouncement(data: { title: string; content: string; isPinned?: boolean; targetRole?: string | null; expiresAt?: string | null }): Promise<ApiResponse<any>> {
    return this.request('/api/announcements', { method: 'POST', body: JSON.stringify(data) });
  }

  async updateAnnouncement(id: string, data: Partial<{ title: string; content: string; isPinned: boolean; targetRole: string | null; expiresAt: string | null }>): Promise<ApiResponse<any>> {
    return this.request(`/api/announcements/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  }

  async deleteAnnouncement(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/announcements/${id}`, { method: 'DELETE' });
  }

  async getUpcomingCelebrations(days = 30): Promise<ApiResponse<any>> {
    return this.request(`/api/employees/upcoming-celebrations?days=${days}`);
  }

  async verifyToken(): Promise<ApiResponse<any>> {
    return this.request('/api/auth/verify-token', {
      method: 'POST',
    });
  }

  async logout(): Promise<ApiResponse<any>> {
    return this.request('/api/auth/logout', {
      method: 'POST',
    });
  }

  // Dashboard endpoints
  async getDashboard(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard');
  }

  async getAdminDashboard(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard/admin');
  }

  async getHRDashboard(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard/hr');
  }

  async getManagerDashboard(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard/manager');
  }

  async getEmployeeDashboard(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard/employee');
  }

  // Additional dashboard endpoints
  async getDashboardStats(): Promise<ApiResponse<any>> {
    return this.request('/api/dashboard/stats');
  }

  async getRecentActivities(): Promise<ApiResponse<any[]>> {
    return this.request('/api/dashboard/activities');
  }

  async getUpcomingEvents(): Promise<ApiResponse<any[]>> {
    return this.request('/api/dashboard/events');
  }

  async getNotifications(): Promise<ApiResponse<any[]>> {
    return this.request('/api/notifications');
  }

  // Notification endpoints
  async markNotificationAsRead(notificationId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/notifications/${notificationId}/read`, {
      method: 'PUT',
    });
  }

  async deleteNotification(notificationId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/notifications/${notificationId}`, {
      method: 'DELETE',
    });
  }

  async markAllNotificationsAsRead(): Promise<ApiResponse<unknown>> {
    return this.request('/api/notifications/read-all', {
      method: 'PUT',
    });
  }

  // Enhanced Attendance endpoints with rules validation
  async checkIn(data: { 
    location?: string
    notes?: string
    latitude?: number
    longitude?: number
    locationValidation?: {
      isValid: boolean
      isWithinRadius: boolean
      distance: number
      reason: string
      requiresApproval: boolean
    }
  }): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/enhanced/check-in', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async checkOut(data: { 
    location?: string
    notes?: string
    latitude?: number
    longitude?: number
  }): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/enhanced/check-out', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async startBreak(): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/enhanced/break/start', {
      method: 'POST',
    });
  }

  async endBreak(): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/enhanced/break/end', {
      method: 'POST',
    });
  }

  // Attendance Approval endpoints
  async getPendingApprovals(): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/approval/pending', {
      method: 'GET',
    });
  }

  async getApprovalStats(): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/approval/stats', {
      method: 'GET',
    });
  }

  async getAttendancesByStatus(status: 'PENDING' | 'APPROVED' | 'REJECTED'): Promise<ApiResponse<any>> {
    return this.request(`/api/attendance/approval/status/${status}`, {
      method: 'GET',
    });
  }

  async approveAttendance(attendanceId: string, notes?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/attendance/approval/${attendanceId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  async rejectAttendance(attendanceId: string, notes?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/attendance/approval/${attendanceId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  async bulkApprove(attendanceIds: string[], notes?: string): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/approval/bulk/approve', {
      method: 'POST',
      body: JSON.stringify({ attendanceIds, notes }),
    });
  }

  async bulkReject(attendanceIds: string[], notes?: string): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/approval/bulk/reject', {
      method: 'POST',
      body: JSON.stringify({ attendanceIds, notes }),
    });
  }


  // Get overtime calculation
  async getOvertimeCalculation(query: {
    startDate?: string;
    endDate?: string;
    hourlyRate: number;
  }): Promise<ApiResponse<any>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/attendance/enhanced/overtime-calculation?${queryString}`);
  }


  // Leave request endpoints
  async createLeaveRequest(data: {
    leaveType: string;
    startDate: string;
    endDate: string;
    reason: string;
    isHalfDay?: boolean;
    halfDayType?: 'first_half' | 'second_half';
    unit?: 'DAY' | 'HOUR';
    dayPortion?: number;
    hours?: number;
    attachmentUrl?: string;
    attachmentName?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/leave/requests', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // ── Leave approval delegation ──────────────────────────────────────────────
  async getLeaveDelegations(): Promise<ApiResponse<any[]>> {
    return this.request('/api/leave/delegations');
  }

  async createLeaveDelegation(data: {
    delegateId: string;
    startDate?: string;
    endDate?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/leave/delegations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteLeaveDelegation(id: string): Promise<ApiResponse<null>> {
    return this.request(`/api/leave/delegations/${id}`, { method: 'DELETE' });
  }

  // Additional attendance endpoints
  async getAttendanceRecords(query: {
    page?: number;
    limit?: number;
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
    status?: string;
    type?: string;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/attendance/enhanced/records${queryString ? `?${queryString}` : ''}`);
  }

  async getUserAttendanceRecords(userId: string, query: {
    page?: number;
    limit?: number;
    dateFrom?: string;
    dateTo?: string;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    // Add userId to the query parameters
    params.append('userId', userId);
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/attendance/enhanced/records${queryString ? `?${queryString}` : ''}`);
  }


  async getAttendanceStats(query: {
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
    period?: string;
  } = {}): Promise<ApiResponse<any>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/attendance/enhanced/stats${queryString ? `?${queryString}` : ''}`);
  }

  async getTodayAttendance(): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/enhanced/today');
  }

  async updateAttendanceRecord(id: string, updates: {
    checkIn?: string;
    checkOut?: string;
    checkInTime?: string;
    checkOutTime?: string;
    status?: string;
    notes?: string;
    location?: string;
  }): Promise<ApiResponse<any>> {
    const body = {
      ...updates,
      checkIn: updates.checkIn ?? updates.checkInTime,
      checkOut: updates.checkOut ?? updates.checkOutTime,
    };
    return this.request(`/api/attendance/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  async createAttendanceRecord(data: {
    userId: string;
    date: string;
    checkIn?: string;
    checkOut?: string;
    status?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/attendance', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteAttendanceRecord(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/attendance/${id}`, {
      method: 'DELETE',
    });
  }

  async getLeaveRequests(query: {
    page?: number;
    limit?: number;
    userId?: string;
    status?: string;
    leaveType?: string;
    dateFrom?: string;
    dateTo?: string;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/leave/requests${queryString ? `?${queryString}` : ''}`);
  }

  async getUserLeaveRequests(userId: string, query: {
    page?: number;
    limit?: number;
    status?: string;
    leaveType?: string;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/leave/requests/user/${userId}${queryString ? `?${queryString}` : ''}`);
  }

  async updateLeaveRequest(id: string, updates: {
    status?: string;
    reason?: string;
    notes?: string;
    approvedBy?: string;
    approvedAt?: string;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/requests/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async cancelLeaveRequest(id: string, reason?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/requests/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  async deleteLeaveRequest(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/requests/${id}`, {
      method: 'DELETE',
    });
  }


  // Additional leave management endpoints
  async getTeamLeaveRequests(managerId: string, query: {
    page?: number;
    limit?: number;
    status?: string;
    leaveType?: string;
    dateFrom?: string;
    dateTo?: string;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/leave/requests/team/${managerId}${queryString ? `?${queryString}` : ''}`);
  }

  async getLeaveStats(query: {
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
    period?: string;
  } = {}): Promise<ApiResponse<any>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/leave/stats${queryString ? `?${queryString}` : ''}`);
  }

  async getLeaveTypes(): Promise<ApiResponse<any[]>> {
    return this.request('/api/leave/types');
  }

  // Leave Type Management endpoints
  async createLeaveType(data: {
    name: string;
    description?: string;
    maxDaysPerYear: number;
    isPaid?: boolean;
    requiresApproval?: boolean;
    isActive?: boolean;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/leave-types', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getLeaveTypesList(filters?: {
    isActive?: boolean;
    search?: string;
  }): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    if (filters?.isActive !== undefined) {
      params.append('isActive', filters.isActive.toString());
    }
    if (filters?.search) {
      params.append('search', filters.search);
    }
    
    const queryString = params.toString();
    const url = queryString ? `/api/leave-types?${queryString}` : '/api/leave-types';
    return this.request(url);
  }

  async getLeaveTypeById(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave-types/${id}`);
  }

  async updateLeaveType(id: string, data: {
    name?: string;
    description?: string;
    maxDaysPerYear?: number;
    isPaid?: boolean;
    requiresApproval?: boolean;
    isActive?: boolean;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/leave-types/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteLeaveType(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave-types/${id}`, {
      method: 'DELETE',
    });
  }

  async getLeaveTypeUsageStats(): Promise<ApiResponse<any[]>> {
    return this.request('/api/leave-types/usage-stats');
  }

  async getLeaveBalances(userId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/balances/${userId}`);
  }

  async approveLeaveRequest(id: string, data: {
    comments?: string;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/requests/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async rejectLeaveRequest(id: string, data: {
    rejectionReason: string;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async bulkApproveLeaveRequests(ids: string[], data: {
    approvedBy: string;
    notes?: string;
    comments?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/leave/bulk/approve', {
      method: 'POST',
      body: JSON.stringify({
        ids,
        comments: data.comments ?? data.notes,
      }),
    });
  }

  async bulkRejectLeaveRequests(ids: string[], data: {
    reason: string;
    rejectedBy: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/leave/bulk/reject', {
      method: 'POST',
      body: JSON.stringify({
        ids,
        reason: data.reason,
      }),
    });
  }

  async getLeaveCalendarEvents(query: {
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
    includeHolidays?: boolean;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/leave/calendar${queryString ? `?${queryString}` : ''}`);
  }

  async getLeaveAnalytics(query: {
    userId?: string;
    dateFrom?: string;
    dateTo?: string;
    groupBy?: string;
  } = {}): Promise<ApiResponse<any>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/leave/analytics${queryString ? `?${queryString}` : ''}`);
  }

  async getTeammates(): Promise<ApiResponse<User[]>> {
    return this.request('/api/communication/teammates');
  }

  // Employee endpoints
  async getEmployees(query: PaginationQuery & FilterQuery = {}): Promise<ApiResponse<User[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/employees${queryString ? `?${queryString}` : ''}`);
  }

  async getTeamMembers(managerId: string): Promise<ApiResponse<User[]>> {
    return this.request(`/api/employees?managerId=${managerId}&isActive=true&limit=100`);
  }

  async getEmployee(id: string): Promise<ApiResponse<User>> {
    return this.request(`/api/employees/${id}`);
  }

  async createEmployee(employeeData: CreateEmployeeRequest): Promise<ApiResponse<User>> {
    return this.request('/api/employees', {
      method: 'POST',
      body: JSON.stringify(employeeData),
    });
  }

  async updateEmployee(
    id: string,
    updates: Partial<RegisterRequest> & { isActive?: boolean },
  ): Promise<ApiResponse<User>> {
    return this.request(`/api/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteEmployee(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/employees/${id}`, {
      method: 'DELETE',
    });
  }

  // Department endpoints
  async getDepartments(query: { isActive?: boolean } = {}): Promise<ApiResponse<Department[]>> {
    const params = new URLSearchParams();
    if (query.isActive !== undefined) params.append('isActive', query.isActive.toString());
    const qs = params.toString();
    return this.request(`/api/departments${qs ? `?${qs}` : ''}`);
  }

  async getDepartment(id: string): Promise<ApiResponse<Department>> {
    return this.request(`/api/departments/${id}`);
  }

  async createDepartment(departmentData: Omit<Department, 'id' | 'createdAt' | 'updatedAt' | 'manager' | '_count'>): Promise<ApiResponse<Department>> {
    return this.request('/api/departments', {
      method: 'POST',
      body: JSON.stringify(departmentData),
    });
  }

  async updateDepartment(id: string, updates: Partial<Omit<Department, 'id' | 'createdAt' | 'updatedAt' | 'manager' | '_count'>>): Promise<ApiResponse<Department>> {
    return this.request(`/api/departments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteDepartment(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/departments/${id}`, {
      method: 'DELETE',
    });
  }

  // Currency endpoints
  async getCurrencies(query: { enabled?: boolean } = {}): Promise<ApiResponse<Currency[]>> {
    const qs = query.enabled ? '?enabled=true' : '';
    return this.request(`/api/currencies${qs}`);
  }

  async updateCurrency(id: string, updates: { isEnabled?: boolean; isDefault?: boolean }): Promise<ApiResponse<Currency>> {
    return this.request(`/api/currencies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  // Holiday endpoints
  async getHolidays(query: PaginationQuery & FilterQuery = {}): Promise<ApiResponse<PublicHoliday[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/holidays${queryString ? `?${queryString}` : ''}`);
  }

  async getHoliday(id: string): Promise<ApiResponse<PublicHoliday>> {
    return this.request(`/api/holidays/${id}`);
  }

  async createHoliday(holidayData: Omit<PublicHoliday, 'id' | 'createdAt' | 'updatedAt'>): Promise<ApiResponse<PublicHoliday>> {
    return this.request('/api/holidays', {
      method: 'POST',
      body: JSON.stringify(holidayData),
    });
  }

  async updateHoliday(id: string, updates: Partial<Omit<PublicHoliday, 'id' | 'createdAt' | 'updatedAt'>>): Promise<ApiResponse<PublicHoliday>> {
    return this.request(`/api/holidays/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteHoliday(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/holidays/${id}`, {
      method: 'DELETE',
    });
  }

  // Manager endpoints
  async getDepartmentManagers(): Promise<ApiResponse<Array<{ id: string; firstName: string; lastName: string; email: string; role: string; positionId?: string }>>> {
    return this.request('/api/managers');
  }

  // Enhanced Attendance endpoints
  async getAttendanceSummary(query: {
    startDate?: string;
    endDate?: string;
  } = {}): Promise<ApiResponse<any>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/attendance/enhanced/summary${queryString ? `?${queryString}` : ''}`);
  }

  // Attendance rules endpoints
  async getAttendanceRules(): Promise<ApiResponse<AttendanceRules>> {
    return this.request('/api/attendance/enhanced/rules');
  }

  async updateAttendanceRules(rules: any): Promise<ApiResponse<AttendanceRules>> {
    const endpoint = '/api/attendance/enhanced/rules';
    const options = {
      method: 'PUT',
      body: JSON.stringify(rules),
    };
    return this.request(endpoint, options);
  }

  async resetAttendanceRules(): Promise<ApiResponse<AttendanceRules>> {
    return this.request('/api/attendance-rules/reset', {
      method: 'POST',
    });
  }

  async getLeaveApprovalPolicy(): Promise<ApiResponse<LeaveApprovalPolicy>> {
    return this.request('/api/settings/leave-approval-policy');
  }

  async updateLeaveApprovalPolicy(policy: LeaveApprovalPolicy): Promise<ApiResponse<LeaveApprovalPolicy>> {
    return this.request('/api/settings/leave-approval-policy', {
      method: 'PUT',
      body: JSON.stringify(policy),
    });
  }

  // Position endpoints
  async getPositions(query: PaginationQuery & FilterQuery = {}): Promise<ApiResponse<Position[]>> {
    const params = new URLSearchParams();
    if (query.page) params.append('page', query.page.toString());
    if (query.limit) params.append('limit', query.limit.toString());
    if (query.search) params.append('search', query.search);
    if (query.isActive !== undefined) params.append('isActive', query.isActive.toString());
    if (query.departmentId) params.append('departmentId', query.departmentId);

    const queryString = params.toString();
    return this.request(`/api/positions${queryString ? `?${queryString}` : ''}`);
  }

  async getPosition(id: string): Promise<ApiResponse<Position>> {
    return this.request(`/api/positions/${id}`);
  }

  async createPosition(positionData: {
    title: string;
    description?: string;
    departmentId?: string | null;
    roleId?: string | null;
    permissionIds?: string[];
    permissionGroupIds?: string[];
    isActive?: boolean;
  }): Promise<ApiResponse<Position>> {
    return this.request('/api/positions', {
      method: 'POST',
      body: JSON.stringify(positionData),
    });
  }

  async updatePosition(id: string, updates: {
    title?: string;
    description?: string;
    departmentId?: string | null;
    roleId?: string | null;
    permissionIds?: string[];
    permissionGroupIds?: string[];
    isActive?: boolean;
  }): Promise<ApiResponse<Position>> {
    return this.request(`/api/positions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deletePosition(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/positions/${id}`, {
      method: 'DELETE',
    });
  }

  async getPermissionGroups(): Promise<ApiResponse<PermissionGroup[]>> {
    return this.request('/api/permission-groups');
  }

  async createPermissionGroup(data: { name: string; description?: string; permissionIds?: string[] }): Promise<ApiResponse<any>> {
    return this.request('/api/permission-groups', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePermissionGroup(id: string, data: { name?: string; description?: string; permissionIds?: string[] }): Promise<ApiResponse<any>> {
    return this.request(`/api/permission-groups/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deletePermissionGroup(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/permission-groups/${id}`, {
      method: 'DELETE',
    });
  }

  async getUserOverrides(userId: string): Promise<ApiResponse<any[]>> {
    return this.request(`/api/user-permissions/${userId}`);
  }

  async grantOverride(data: { userId: string; permissionId: string; expiresAt?: string | null }): Promise<ApiResponse<any>> {
    return this.request('/api/user-permissions/grant', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async revokeOverride(data: { userId: string; permissionId: string }): Promise<ApiResponse<any>> {
    return this.request('/api/user-permissions/revoke', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Payroll API methods
  async getPayrolls(query: {
    userId?: string;
    month?: number;
    year?: number;
    status?: string;
    departmentId?: string;
    managerId?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<ApiResponse<any>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value.toString());
      }
    });
    
    const queryString = params.toString();
    const url = queryString ? `/api/payroll?${queryString}` : '/api/payroll';
    return this.request(url);
  }

  async getPayrollById(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/payroll/${id}`);
  }

  async createPayroll(payrollData: {
    userId: string;
    month: number;
    year: number;
    baseSalary: number;
    allowances?: number;
    deductions?: number;
    overtime?: number;
    bonus?: number;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/payroll', {
      method: 'POST',
      body: JSON.stringify(payrollData),
    });
  }

  async updatePayroll(id: string, updates: {
    baseSalary?: number;
    allowances?: number;
    deductions?: number;
    overtime?: number;
    bonus?: number;
    status?: 'PENDING' | 'PROCESSED' | 'PAID';
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/payroll/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deletePayroll(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/payroll/${id}`, {
      method: 'DELETE',
    });
  }

  async getPayrollStats(year?: number): Promise<ApiResponse<any>> {
    const url = year ? `/api/payroll/stats?year=${year}` : '/api/payroll/stats';
    return this.request(url);
  }

  async bulkProcessPayrolls(payrollIds: string[]): Promise<ApiResponse<any>> {
    return this.request('/api/payroll/bulk/process', {
      method: 'POST',
      body: JSON.stringify({ payrollIds }),
    });
  }

  async bulkPayPayrolls(payrollIds: string[]): Promise<ApiResponse<any>> {
    return this.request('/api/payroll/bulk/pay', {
      method: 'POST',
      body: JSON.stringify({ payrollIds }),
    });
  }

  async sendPayrollEmail(payrollId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/payroll/${payrollId}/send-email`, {
      method: 'POST',
    });
  }

  async generatePayrolls(): Promise<ApiResponse<any>> {
    return this.request('/api/payroll/generate', {
      method: 'POST',
    });
  }

  async processPayrolls(): Promise<ApiResponse<any>> {
    return this.request('/api/payroll/process', {
      method: 'POST',
    });
  }

  // Payroll Settings API methods
  async getPayrollSettings(): Promise<ApiResponse<any>> {
    return this.request('/api/payroll-settings');
  }

  async updatePayrollSettings(settings: {
    payrollCycle?: 'monthly' | 'bi-weekly' | 'weekly';
    payrollDay?: number;
    payrollDayOfWeek?: number;
    specificPayrollDay?: number;
    autoGeneratePayrolls?: boolean;
    notificationEnabled?: boolean;
    notificationRoles?: string[];
    emailTemplate?: string;
    defaultAllowances?: number;
    defaultDeductions?: number;
    taxRate?: number;
    socialSecurityRate?: number;
    medicareRate?: number;
    currency?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/payroll-settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  }

  async getNextPayrollDate(): Promise<ApiResponse<any>> {
    return this.request('/api/payroll-settings/next-payroll-date');
  }

  async checkPayrollGeneration(): Promise<ApiResponse<any>> {
    return this.request('/api/payroll-settings/check-generation');
  }

  /** Public career-site API (authenticated HR/Admin): integration secret metadata. */
  async getJobBoardSettings(): Promise<
    ApiResponse<{
      applySecretConfigured: boolean
      applySecretPrefix: string | null
      applySecretIssuedAt: string | null
      allowedCorsOrigins: string[]
    }>
  > {
    return this.request('/api/settings/job-board')
  }

  /** Saves Career API CORS allowlist (HTTPS origins; HTTP only localhost). */
  async updateJobBoardCorsOrigins(origins: string[]): Promise<
    ApiResponse<{
      allowedCorsOrigins: string[]
    }>
  > {
    return this.request('/api/settings/job-board/cors-origins', {
      method: 'PUT',
      body: JSON.stringify({ origins }),
    })
  }

  /** Returns one-time plaintext `applySecret` — store server-side only. */
  async rotateJobBoardApplySecret(): Promise<
    ApiResponse<{
      applySecret: string
      applySecretPrefix: string | null
      applySecretIssuedAt: string | null
    }>
  > {
    return this.request('/api/settings/job-board/rotate-apply-secret', { method: 'POST' })
  }

  // Job Management API methods
  async getJobs(query: {
    status?: string;
    department?: string;
    type?: string;
    isActive?: boolean;
    page?: number;
    limit?: number;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/jobs${queryString ? `?${queryString}` : ''}`);
  }

  async getJob(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/jobs/${id}`);
  }

  async createJob(data: {
    title: string;
    description: string;
    department: string;
    location?: string;
    type: string;
    salaryMin?: number;
    salaryMax?: number;
    salaryRange?: string;
    status?: string;
    postedDate?: string;
    deadline?: string;
    requirements?: string;
    benefits?: string;
    experienceLevel?: string;
    isRemote?: boolean;
    isActive?: boolean;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateJob(id: string, data: {
    title?: string;
    description?: string;
    department?: string;
    location?: string;
    type?: string;
    salaryMin?: number;
    salaryMax?: number;
    salaryRange?: string;
    status?: string;
    postedDate?: string;
    deadline?: string;
    requirements?: string;
    benefits?: string;
    experienceLevel?: string;
    isRemote?: boolean;
    isActive?: boolean;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/jobs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteJob(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/jobs/${id}`, {
      method: 'DELETE',
    });
  }

  async getJobApplications(jobId: string, query: {
    status?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/jobs/${jobId}/applications${queryString ? `?${queryString}` : ''}`);
  }

  async createJobApplication(data: {
    jobId: string;
    candidateName: string;
    candidateEmail: string;
    candidatePhone?: string;
    resume?: string;
    resumeUrl?: string;
    coverLetter?: string;
    experience?: string;
    status?: string;
    rating?: number;
    notes?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/jobs/applications', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateJobApplication(id: string, data: {
    candidateName?: string;
    candidateEmail?: string;
    candidatePhone?: string;
    resume?: string;
    resumeUrl?: string;
    coverLetter?: string;
    experience?: string;
    status?: string;
    rating?: number;
    notes?: string;
    rejectionReason?: string;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/jobs/applications/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async getInterviews(query: {
    status?: string;
    interviewerId?: string;
    jobId?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/jobs/interviews${queryString ? `?${queryString}` : ''}`);
  }

  async createInterview(data: {
    jobId: string;
    applicationId: string;
    scheduledDate: string;
    scheduledTime: string;
    type: string;
    status?: string;
    interviewer: string;
    interviewerId?: string;
    location?: string;
    meetingLink?: string;
    notes?: string;
    feedback?: string;
    rating?: number;
    duration?: number;
    round?: number;
    recommendation?: string;
    scorecard?: any[];
  }): Promise<ApiResponse<any>> {
    return this.request('/api/jobs/interviews', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateInterview(id: string, data: {
    scheduledDate?: string;
    scheduledTime?: string;
    type?: string;
    status?: string;
    interviewer?: string;
    interviewerId?: string;
    location?: string;
    meetingLink?: string;
    notes?: string;
    feedback?: string;
    rating?: number;
    duration?: number;
    round?: number;
    recommendation?: string;
    scorecard?: any[];
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/jobs/interviews/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteInterview(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/jobs/interviews/${id}`, {
      method: 'DELETE',
    });
  }

  async getEligibleInterviewers(): Promise<ApiResponse<any[]>> {
    return this.request('/api/jobs/interviewers/eligible');
  }

  async getJobStats(): Promise<ApiResponse<any>> {
    return this.request('/api/jobs/stats/overview');
  }

  // Offer endpoints
  async getOffer(applicationId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/jobs/applications/${applicationId}/offer`);
  }

  async createOffer(applicationId: string, data: {
    salary: number;
    joiningDate: string;
    position: string;
    department: string;
    managerId?: string;
    expiryDate: string;
    notes?: string;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/jobs/applications/${applicationId}/offer`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateOfferStatus(applicationId: string, data: {
    status: string;
    notes?: string;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/jobs/applications/${applicationId}/offer/status`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // Hire candidate endpoint
  async hireCandidate(applicationId: string, data: {
    joiningDate: string;
    departmentId?: string;
    positionId?: string;
    managerId?: string;
    salary?: number;
    accountMode: 'INVITE' | 'DIRECT';
    password?: string;
    initiateOnboarding?: boolean;
    assetIds?: string[];
    sendAnnouncement?: boolean;
    sendWelcomeEmail?: boolean;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/jobs/applications/${applicationId}/hire`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Project endpoints
  async getProjects(query: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    departmentId?: string;
    spaceId?: string;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    const queryString = params.toString();
    return this.request(`/api/projects${queryString ? `?${queryString}` : ''}`);
  }

  async getProject(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/projects/${id}`);
  }

  async createProject(data: {
    name: string;
    description?: string;
    status?: string;
    departmentId?: string;
    spaceId?: string;
    startDate?: string;
    endDate?: string;
    budget?: number;
    sourceProjectId?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProject(id: string, data: {
    name?: string;
    description?: string;
    status?: string;
    departmentId?: string;
    spaceId?: string;
    startDate?: string;
    endDate?: string;
    budget?: number;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // Space endpoints
  async getSpaces(query: { isActive?: boolean } = {}): Promise<ApiResponse<Space[]>> {
    const params = new URLSearchParams();
    if (query.isActive !== undefined) params.append('isActive', query.isActive.toString());
    const qs = params.toString();
    return this.request(`/api/spaces${qs ? `?${qs}` : ''}`);
  }

  async getSpace(id: string): Promise<ApiResponse<Space>> {
    return this.request(`/api/spaces/${id}`);
  }

  async createSpace(data: { name: string; description?: string; color?: string; icon?: string }): Promise<ApiResponse<Space>> {
    return this.request('/api/spaces', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateSpace(id: string, data: Partial<{ name: string; description: string; color: string; icon: string; isActive: boolean }>): Promise<ApiResponse<Space>> {
    return this.request(`/api/spaces/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteSpace(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/spaces/${id}`, {
      method: 'DELETE',
    });
  }

  async updateProjectKanbanColumns(
    id: string,
    kanbanColumns: { id: string; label: string; color: string; position: number }[],
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/projects/${id}/kanban-columns`, {
      method: 'PATCH',
      body: JSON.stringify({ kanbanColumns }),
    });
  }

  async updateProjectTaskPriorities(
    id: string,
    taskPriorities: { id: string; label: string; color: string; position: number }[],
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/projects/${id}/task-priorities`, {
      method: 'PATCH',
      body: JSON.stringify({ taskPriorities }),
    });
  }

  async deleteProject(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/projects/${id}`, {
      method: 'DELETE',
    });
  }

  async addProjectMember(
    id: string,
    data: { userId: string; role?: string },
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/projects/${id}/members`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async removeProjectMember(id: string, userId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/projects/${id}/members/${userId}`, {
      method: 'DELETE',
    });
  }

  // My Tasks (tasks assigned to the current user)
  async getMyTasks(query: {
    status?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    if (query.status) params.append('status', query.status);
    if (query.page) params.append('page', query.page.toString());
    if (query.limit) params.append('limit', query.limit.toString());
    const qs = params.toString();
    return this.request(`/api/projects/my-tasks${qs ? `?${qs}` : ''}`);
  }

  // Upcoming public holidays
  async getUpcomingHolidays(limit = 5): Promise<ApiResponse<PublicHoliday[]>> {
    return this.request(`/api/holidays/upcoming?limit=${limit}`);
  }

  // ── Task endpoints ────────────────────────────────────────────────────────
  async getTasksByProject(projectId: string): Promise<ApiResponse<any[]>> {
    return this.request(`/api/tasks/project/${projectId}`);
  }

  async getTask(taskId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/tasks/${taskId}`);
  }

  async createTask(data: {
    title: string;
    description?: string;
    status?: string;
    priority?: string;
    storyPoints?: number | null;
    dueDate?: string;
    projectId: string;
    assignedUserIds?: string[];
    tags?: string[];
    estimatedHours?: number | null;
    actualHours?: number | null;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateTask(
    taskId: string,
    data: {
      title?: string;
      description?: string;
      status?: string;
      priority?: string;
      storyPoints?: number | null;
      dueDate?: string | null;
      assignedUserIds?: string[];
      tags?: string[];
      estimatedHours?: number | null;
      actualHours?: number | null;
    },
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteTask(taskId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/tasks/${taskId}`, { method: 'DELETE' });
  }

  async addTaskComment(taskId: string, content: string): Promise<ApiResponse<any>> {
    return this.request(`/api/tasks/${taskId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  }

  async deleteTaskComment(taskId: string, commentId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/tasks/${taskId}/comments/${commentId}`, { method: 'DELETE' });
  }

  // Health check
  async healthCheck(): Promise<ApiResponse<any>> {
    return this.request('/health');
  }

  // ── Asset endpoints ───────────────────────────────────────────────────────
  async getAssets(query: {
    search?: string;
    status?: string;
    category?: string;
    assignedToId?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<ApiResponse<any>> {
    const params = new URLSearchParams();
    if (query.search) params.append('search', query.search);
    if (query.status) params.append('status', query.status);
    if (query.category) params.append('category', query.category);
    if (query.assignedToId) params.append('assignedToId', query.assignedToId);
    if (query.page) params.append('page', query.page.toString());
    if (query.limit) params.append('limit', query.limit.toString());
    const qs = params.toString();
    return this.request(`/api/assets${qs ? `?${qs}` : ''}`);
  }

  async getAsset(assetId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/assets/${assetId}`);
  }

  async getAssetStats(): Promise<ApiResponse<any>> {
    return this.request('/api/assets/stats');
  }

  async getAssetCategories(): Promise<ApiResponse<string[]>> {
    return this.request('/api/assets/categories');
  }

  async createAsset(data: {
    name: string;
    category: string;
    description?: string;
    serialNumber?: string;
    purchaseDate?: string;
    purchasePrice?: number;
    currentValue?: number;
    condition?: string;
    location?: string;
    notes?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/assets', { method: 'POST', body: JSON.stringify(data) });
  }

  async updateAsset(id: string, data: {
    name?: string;
    category?: string;
    description?: string;
    serialNumber?: string;
    purchaseDate?: string;
    purchasePrice?: number;
    currentValue?: number;
    condition?: string;
    status?: string;
    location?: string;
    notes?: string;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/assets/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  }

  async assignAsset(id: string, data: { assignedToId: string; notes?: string }): Promise<ApiResponse<any>> {
    return this.request(`/api/assets/${id}/assign`, { method: 'POST', body: JSON.stringify(data) });
  }

  async unassignAsset(id: string, notes?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/assets/${id}/unassign`, { method: 'POST', body: JSON.stringify({ notes }) });
  }

  async deleteAsset(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/assets/${id}`, { method: 'DELETE' });
  }

  async getPublicAssetByTag(assetTag: string): Promise<ApiResponse<any>> {
    return this.request(`/api/assets/public/tag/${encodeURIComponent(assetTag)}`);
  }

  // ── Roles & Permissions ────────────────────────────────────────────────────

  async getRoles(): Promise<ApiResponse<Role[]>> {
    return this.request('/api/roles');
  }

  async getPermissions(): Promise<ApiResponse<Permission[]>> {
    return this.request('/api/roles/permissions');
  }

  async createRole(data: { name: string; label: string; permissionIds: string[] }): Promise<ApiResponse<Role>> {
    return this.request('/api/roles', { method: 'POST', body: JSON.stringify(data) });
  }

  async updateRole(id: string, data: { label: string }): Promise<ApiResponse<Role>> {
    return this.request(`/api/roles/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  }

  async updateRolePermissions(id: string, permissionIds: string[]): Promise<ApiResponse<Role>> {
    return this.request(`/api/roles/${id}/permissions`, { method: 'PUT', body: JSON.stringify({ permissionIds }) });
  }

  async deleteRole(id: string): Promise<ApiResponse<void>> {
    return this.request(`/api/roles/${id}`, { method: 'DELETE' });
  }

  async getAnalyticsSummary(query?: Record<string, string | number>): Promise<ApiResponse<any>> {
    const q = query ? new URLSearchParams(query as any).toString() : '';
    return this.request(`/api/analytics/summary${q ? `?${q}` : ''}`);
  }

  getAnalyticsExportUrl(format: 'csv' | 'pdf'): string {
    const q = new URLSearchParams({ format }).toString();
    return `/api/analytics/export?${q}`;
  }

  async getOrgChart(): Promise<ApiResponse<any>> {
    return this.request('/api/employees/org-chart');
  }

  async getLeaveCalendar(params: { from: string; to: string; departmentId?: string; managerId?: string }): Promise<ApiResponse<any>> {
    const q = new URLSearchParams(params as any).toString();
    return this.request(`/api/leave/calendar?${q}`);
  }

  async listDocuments(userId?: string): Promise<ApiResponse<any>> {
    const q = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return this.request(`/api/documents${q}`);
  }

  async listPolicyDocuments(): Promise<ApiResponse<any>> {
    return this.request('/api/documents/policies');
  }

  async createDocument(data: {
    userId: string;
    category: string;
    title: string;
    fileUrl: string;
    objectKey?: string;
    mimeType?: string;
    sizeBytes?: number;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/documents', { method: 'POST', body: JSON.stringify(data) });
  }

  async deleteDocument(id: string): Promise<ApiResponse<void>> {
    return this.request(`/api/documents/${id}`, { method: 'DELETE' });
  }

  async listPerformanceCycles(): Promise<ApiResponse<any>> {
    return this.request('/api/performance/cycles');
  }

  async listMyReviewAssignments(cycleId?: string): Promise<ApiResponse<any>> {
    const q = cycleId ? `?cycleId=${encodeURIComponent(cycleId)}` : '';
    return this.request(`/api/performance/assignments/me${q}`);
  }

  async submitPerformanceReview(assignmentId: string, body: Record<string, unknown>): Promise<ApiResponse<any>> {
    return this.request(`/api/performance/responses/${assignmentId}`, { method: 'POST', body: JSON.stringify(body) });
  }

  async listPerformanceGoals(cycleId?: string, userId?: string): Promise<ApiResponse<any>> {
    const p = new URLSearchParams();
    if (cycleId) p.set('cycleId', cycleId);
    if (userId) p.set('userId', userId);
    const q = p.toString();
    return this.request(`/api/performance/goals${q ? `?${q}` : ''}`);
  }

  /** FormData upload to tenant-api (do not use JSON Content-Type). */
  async uploadFile(
    file: File,
    options?: {
      category?: 'avatars' | 'documents' | 'payslips' | 'resumes' | 'logos';
      entityType?: string;
      entityId?: string;
    },
  ): Promise<ApiResponse<{ url: string; objectKey: string; category?: string }>> {
    const form = new FormData();
    form.append('file', file);
    form.append('category', options?.category ?? 'documents');
    if (options?.entityType) form.append('entityType', options.entityType);
    if (options?.entityId) form.append('entityId', options.entityId);

    const response = await fetch('/api/uploads', {
      method: 'POST',
      credentials: 'same-origin',
      body: form,
    });
    if (!response.ok) {
      if (response.status === 401 && typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
        const refreshed = await this.tryRefreshToken();
        if (refreshed) {
          // Retry the upload once after refresh
          const retryResponse = await fetch('/api/uploads', {
            method: 'POST',
            credentials: 'same-origin',
            body: form,
          });
          if (retryResponse.ok) return retryResponse.json();
        }
        redirectToLogin();
        throw new Error('Session expired. Please log in again.');
      }
      let errorMessage = `HTTP error! status: ${response.status}`;
      try {
        const errorData = await response.json();
        errorMessage = errorData.message || errorMessage;
      } catch {
        errorMessage = response.statusText || errorMessage;
      }
      throw new Error(errorMessage);
    }
    return response.json();
  }

  // ── Public Jobs ───────────────────────────────────────────────────────────

  async getPublicJobs(): Promise<ApiResponse<PublicJob[]>> {
    return this.request('/api/public/jobs/v1/listings');
  }

  async getPublicJob(id: string): Promise<ApiResponse<PublicJob>> {
    return this.request(`/api/public/jobs/v1/listings/${encodeURIComponent(id)}`);
  }

  async applyForJob(data: FormData): Promise<ApiResponse<any>> {
    return this.request('/api/public/jobs/v1/applications', {
      method: 'POST',
      body: data,
    });
  }

  async getTenantSettings(): Promise<ApiResponse<{ name: string; logoUrl: string | null }>> {
    return this.request('/api/tenant/settings');
  }

  async updateTenantSettings(data: { name: string; logoUrl: string | null }): Promise<ApiResponse<{ name: string; logoUrl: string | null }>> {
    return this.request('/api/tenant/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // ── Communication (tenant feature: communication) ─────────────────────────

  async listCommunicationThreads(): Promise<ApiResponse<any[]>> {
    return this.request('/api/communication/messages/direct/threads');
  }

  async getDirectMessages(peerId: string, page = 1, limit = 100): Promise<ApiResponse<any[]>> {
    return this.request(
      `/api/communication/messages/direct/${encodeURIComponent(peerId)}?page=${page}&limit=${limit}`,
    );
  }

  async sendCommunicationMessage(body: {
    content: string;
    receiverId?: string;
    groupId?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/communication/messages', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async markMessageRead(messageId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/communication/messages/${encodeURIComponent(messageId)}/read`, {
      method: 'PATCH',
    });
  }

  async markDirectThreadRead(peerId: string): Promise<ApiResponse<any>> {
    return this.request('/api/communication/messages/direct/read', {
      method: 'PATCH',
      body: JSON.stringify({ peerId }),
    });
  }

  async getCommunicationGroups(): Promise<ApiResponse<any[]>> {
    return this.request('/api/communication/groups');
  }

  async getCommunicationGroup(groupId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/communication/groups/${encodeURIComponent(groupId)}`);
  }

  async createCommunicationGroup(body: {
    name: string;
    description?: string;
    memberIds?: string[];
  }): Promise<ApiResponse<any>> {
    return this.request('/api/communication/groups', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getGroupMessages(groupId: string, page = 1, limit = 150): Promise<ApiResponse<any[]>> {
    return this.request(
      `/api/communication/groups/${encodeURIComponent(groupId)}/messages?page=${page}&limit=${limit}`,
    );
  }

  async markGroupChannelRead(groupId: string): Promise<ApiResponse<{ created: number }>> {
    return this.request(`/api/communication/groups/${encodeURIComponent(groupId)}/read`, {
      method: 'PATCH',
    });
  }

  async deleteDirectChat(peerId: string): Promise<ApiResponse<null>> {
    return this.request(`/api/communication/messages/direct/${encodeURIComponent(peerId)}`, {
      method: 'DELETE',
    });
  }

  async updateCommunicationGroup(groupId: string, body: { name?: string; description?: string; onlyAdminsCanPost?: boolean }): Promise<ApiResponse<any>> {
    return this.request(`/api/communication/groups/${encodeURIComponent(groupId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  async deleteCommunicationGroup(groupId: string): Promise<ApiResponse<null>> {
    return this.request(`/api/communication/groups/${encodeURIComponent(groupId)}`, {
      method: 'DELETE',
    });
  }

  async ensureDepartmentChannel(departmentId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/communication/groups/channel/department/${encodeURIComponent(departmentId)}`, {
      method: 'POST',
    });
  }

  async ensureProjectChannel(projectId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/communication/groups/channel/project/${encodeURIComponent(projectId)}`, {
      method: 'POST',
    });
  }

  // ── Performance (HR) ───────────────────────────────────────────────────────

  async listPerformanceRatingScales(): Promise<ApiResponse<any[]>> {
    return this.request('/api/performance/rating-scales');
  }

  async createPerformanceRatingScale(body: { name: string; levels: unknown }): Promise<ApiResponse<any>> {
    return this.request('/api/performance/rating-scales', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async createPerformanceCycle(body: Record<string, unknown>): Promise<ApiResponse<any>> {
    return this.request('/api/performance/cycles', { method: 'POST', body: JSON.stringify(body) });
  }

  async updatePerformanceCycle(id: string, body: Record<string, unknown>): Promise<ApiResponse<any>> {
    return this.request(`/api/performance/cycles/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  async createPerformanceGoal(body: Record<string, unknown>): Promise<ApiResponse<any>> {
    return this.request('/api/performance/goals', { method: 'POST', body: JSON.stringify(body) });
  }

  async updatePerformanceGoal(id: string, body: Record<string, unknown>): Promise<ApiResponse<any>> {
    return this.request(`/api/performance/goals/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  async deletePerformanceGoal(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/performance/goals/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async nominatePeer(body: { cycleId: string; reviewerUserId: string }): Promise<ApiResponse<any>> {
    return this.request('/api/performance/peer-nominations', { method: 'POST', body: JSON.stringify(body) });
  }

  // ── Contract Templates ─────────────────────────────────────────────────────

  async getContractTemplates(): Promise<ApiResponse<any>> {
    return this.request('/api/contracts');
  }

  async getContractTemplate(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/contracts/${encodeURIComponent(id)}`);
  }

  async createContractTemplate(body: Record<string, unknown>): Promise<ApiResponse<any>> {
    return this.request('/api/contracts', { method: 'POST', body: JSON.stringify(body) });
  }

  async updateContractTemplate(id: string, body: Record<string, unknown>): Promise<ApiResponse<any>> {
    return this.request(`/api/contracts/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) });
  }

  async deleteContractTemplate(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/contracts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async generateContract(templateId: string, employeeId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/contracts/${encodeURIComponent(templateId)}/generate/${encodeURIComponent(employeeId)}`, { method: 'POST' });
  }

  // ── Payslip PDF download ───────────────────────────────────────────────────

  async downloadPayslipPdf(payrollId: string, filename: string): Promise<void> {
    const response = await fetch(`/api/payroll/${encodeURIComponent(payrollId)}/payslip`, {
      credentials: 'same-origin',
    });
    if (!response.ok) throw new Error(`Failed to download payslip: ${response.status}`);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async seedPerformanceAssignments(cycleId: string, subjectUserId: string): Promise<ApiResponse<any>> {
    return this.request(
      `/api/performance/cycles/${encodeURIComponent(cycleId)}/seed/${encodeURIComponent(subjectUserId)}`,
      { method: 'POST' },
    );
  }

  async createPerformanceAssignment(body: Record<string, unknown>): Promise<ApiResponse<any>> {
    return this.request('/api/performance/assignments', { method: 'POST', body: JSON.stringify(body) });
  }

  async listPerformanceCycleAssignments(cycleId: string): Promise<ApiResponse<any[]>> {
    return this.request(
      `/api/performance/cycles/${encodeURIComponent(cycleId)}/assignments`,
    );
  }

  async getPerformanceSubjectSummary(cycleId: string, subjectUserId: string): Promise<ApiResponse<any>> {
    return this.request(
      `/api/performance/cycles/${encodeURIComponent(cycleId)}/subjects/${encodeURIComponent(subjectUserId)}/summary`,
    );
  }

  // ── Timesheet endpoints ────────────────────────────────────────────────────

  async getTimesheetWeek(weekStart?: string): Promise<ApiResponse<{
    entries: {
      id: string;
      taskId: string;
      userId: string;
      date: string;
      hours: number;
      description: string | null;
      task: { id: string; title: string; project: { id: string; name: string } };
    }[];
    totalHours: number;
    weekStart: string;
    weekEnd: string;
  }>> {
    const q = weekStart ? `?weekStart=${encodeURIComponent(weekStart)}` : '';
    return this.request(`/api/timesheets/week${q}`);
  }

  async logTime(data: {
    taskId: string;
    date: string;
    hours: number;
    description?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/timesheets', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateTimeEntry(id: string, data: {
    hours?: number;
    description?: string;
  }): Promise<ApiResponse<any>> {
    return this.request(`/api/timesheets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteTimeEntry(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/timesheets/${id}`, {
      method: 'DELETE',
    });
  }

  // ── Overtime Approval ─────────────────────────────────────────────────────

  async getOvertimeRecords(query: { status?: string; page?: number } = {}): Promise<ApiResponse<OvertimeRecord[]>> {
    const params = new URLSearchParams();
    if (query.status) params.append('status', query.status);
    if (query.page) params.append('page', query.page.toString());
    const qs = params.toString();
    return this.request(`/api/overtime${qs ? `?${qs}` : ''}`);
  }

  async createOvertimeRequest(data: {
    workDate: string;
    overtimeHours: number;
    reason: string;
    checkInTime?: string;
    checkOutTime?: string;
  }): Promise<ApiResponse<OvertimeRecord>> {
    return this.request('/api/overtime/requests', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async cancelOvertimeRequest(id: string): Promise<ApiResponse<void>> {
    return this.request(`/api/overtime/requests/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  async approveOvertime(id: string, notes?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/overtime/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  async rejectOvertime(id: string, notes?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/overtime/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  async getOvertimeStats(): Promise<ApiResponse<{ pending: number; approved: number; rejected: number }>> {
    return this.request('/api/overtime/stats');
  }

  // ── Leave Encashment ──────────────────────────────────────────────────────

  async getLeaveEncashments(query: { status?: string; page?: number } = {}): Promise<ApiResponse<LeaveEncashment[]>> {
    const params = new URLSearchParams();
    if (query.status) params.append('status', query.status);
    if (query.page) params.append('page', query.page.toString());
    const qs = params.toString();
    return this.request(`/api/leave-encashments${qs ? `?${qs}` : ''}`);
  }

  async requestLeaveEncashment(data: {
    leaveTypeId: string;
    daysRequested: number;
    amountPerDay: number;
    notes?: string;
  }): Promise<ApiResponse<LeaveEncashment>> {
    return this.request('/api/leave-encashments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async approveLeaveEncashment(id: string, reviewNotes?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave-encashments/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ reviewNotes }),
    });
  }

  async rejectLeaveEncashment(id: string, reviewNotes?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave-encashments/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reviewNotes }),
    });
  }

  async cancelLeaveEncashment(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave-encashments/${id}`, {
      method: 'DELETE',
    });
  }

  // ── Expense Claims ─────────────────────────────────────────────────────────

  async getExpenseClaims(params?: {
    status?: string;
    page?: number;
  }): Promise<ApiResponse<any[]>> {
    const p = new URLSearchParams();
    if (params?.status) p.set('status', params.status);
    if (params?.page) p.set('page', String(params.page));
    const q = p.toString();
    return this.request(`/api/expenses${q ? `?${q}` : ''}`);
  }

  async getExpenseClaim(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/expenses/${encodeURIComponent(id)}`);
  }

  async createExpenseClaim(body: {
    title: string;
    description?: string;
    travelTripId?: string | null;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/expenses', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async submitExpenseClaim(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/expenses/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
    });
  }

  async approveExpenseClaim(id: string, notes?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/expenses/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  async rejectExpenseClaim(id: string, notes?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/expenses/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  async markExpensePaid(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/expenses/${encodeURIComponent(id)}/mark-paid`, {
      method: 'POST',
    });
  }

  async deleteExpenseClaim(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/expenses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  async addExpenseItem(
    claimId: string,
    body: {
      description: string;
      amount: number;
      category: string;
      date: string;
      receiptUrl?: string | null;
      receiptKey?: string | null;
    },
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/expenses/${encodeURIComponent(claimId)}/items`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async removeExpenseItem(claimId: string, itemId: string): Promise<ApiResponse<any>> {
    return this.request(
      `/api/expenses/${encodeURIComponent(claimId)}/items/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
    );
  }

  // ── Extended Expense Management Endpoints ──

  async getExpenseAnalytics(): Promise<ApiResponse<any>> {
    return this.request('/api/expenses/analytics');
  }

  async getExpensePolicies(): Promise<ApiResponse<any[]>> {
    return this.request('/api/expenses/policies');
  }

  async updateExpensePolicy(body: {
    category: string;
    maxAmount: number;
    requireReceipt: boolean;
    isActive: boolean;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/expenses/policies', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }

  async getTravelTrips(): Promise<ApiResponse<any[]>> {
    return this.request('/api/expenses/trips');
  }

  async createTravelTrip(body: {
    name: string;
    purpose?: string;
    startDate: string;
    endDate: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/expenses/trips', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }

  async getCorporateCards(): Promise<ApiResponse<any[]>> {
    return this.request('/api/expenses/cards');
  }

  async getCardTransactions(cardId: string): Promise<ApiResponse<any[]>> {
    return this.request(`/api/expenses/cards/${encodeURIComponent(cardId)}/transactions`);
  }

  async linkCardTransaction(claimId: string, transactionId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/expenses/${encodeURIComponent(claimId)}/link-transaction`, {
      method: 'POST',
      body: JSON.stringify({ transactionId })
    });
  }

  async getExpenseSyncSettings(): Promise<ApiResponse<any>> {
    return this.request('/api/expenses/sync/settings');
  }

  async updateExpenseSyncSettings(body: {
    provider: string;
    status: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/expenses/sync/settings', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }

  async triggerExpenseSync(): Promise<ApiResponse<any>> {
    return this.request('/api/expenses/sync/trigger', {
      method: 'POST'
    });
  }

  async ocrReceiptUpload(filename: string): Promise<ApiResponse<any>> {
    return this.request('/api/expenses/ocr', {
      method: 'POST',
      body: JSON.stringify({ filename })
    });
  }

  async getPerDiemTiers(): Promise<ApiResponse<any[]>> {
    return this.request('/api/expenses/per-diem/tiers');
  }

  // ── Global Compliance & Multi-Entity Management ──

  async getLegalEntities(): Promise<ApiResponse<any[]>> {
    return this.request('/api/compliance/entities');
  }

  async createLegalEntity(body: {
    name: string;
    country: string;
    currency: string;
    taxId: string;
    registrationNumber: string;
    address?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/compliance/entities', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }

  async assignEmployeeEntity(userId: string, legalEntityId: string | null): Promise<ApiResponse<any>> {
    return this.request(`/api/compliance/employees/${encodeURIComponent(userId)}/assign-entity`, {
      method: 'POST',
      body: JSON.stringify({ legalEntityId })
    });
  }

  async getWorkVisas(params?: { expiringSoon?: boolean; userId?: string }): Promise<ApiResponse<any[]>> {
    const p = new URLSearchParams();
    if (params?.expiringSoon !== undefined) p.set('expiringSoon', String(params.expiringSoon));
    if (params?.userId) p.set('userId', params.userId);
    const q = p.toString();
    return this.request(`/api/compliance/visas${q ? `?${q}` : ''}`);
  }

  async createWorkVisa(body: {
    userId: string;
    visaType: string;
    visaNumber: string;
    issueDate: string;
    expiryDate: string;
    status: string;
    issuingCountry: string;
    documentUrl?: string | null;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/compliance/visas', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }

  async updateWorkVisa(id: string, body: any): Promise<ApiResponse<any>> {
    return this.request(`/api/compliance/visas/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body)
    });
  }

  async getGdprRequests(): Promise<ApiResponse<any[]>> {
    return this.request('/api/compliance/gdpr');
  }

  async createGdprRequest(body: {
    requestType: string;
    notes?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/compliance/gdpr', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }

  async processGdprRequest(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/compliance/gdpr/${encodeURIComponent(id)}/process`, {
      method: 'POST'
    });
  }

  async getComplianceRules(country: string): Promise<ApiResponse<any[]>> {
    const p = new URLSearchParams();
    p.set('country', country);
    return this.request(`/api/compliance/rules?${p.toString()}`);
  }

  async toggleComplianceRule(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/compliance/rules/${encodeURIComponent(id)}/toggle`, {
      method: 'POST'
    });
  }

  async getTaxForms(userId?: string): Promise<ApiResponse<any[]>> {
    const q = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return this.request(`/api/compliance/tax-forms${q}`);
  }

  async submitTaxForm(body: {
    formName: string;
    taxYear: number;
    fileUrl?: string | null;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/compliance/tax-forms', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  }



  // ── Pulse / eNPS ───────────────────────────────────────────────────────────

  async getPulseCurrent(): Promise<ApiResponse<{
    survey: {
      id: string
      title: string
      prompt: string | null
      closesAt: string | null
      createdAt: string
    } | null
    alreadyResponded: boolean
  }>> {
    return this.request('/api/pulse/current');
  }

  async submitPulseResponse(body: {
    score: number
    comment?: string
    surveyId?: string
  }): Promise<ApiResponse<unknown>> {
    return this.request('/api/pulse/respond', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async createPulseSurvey(body: {
    title: string
    prompt?: string
    closesAt?: string
  }): Promise<ApiResponse<unknown>> {
    return this.request('/api/pulse/surveys', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getPulseStats(surveyId?: string): Promise<ApiResponse<{
    survey: {
      id: string
      title: string
      prompt: string | null
      isActive: boolean
      closesAt: string | null
      createdAt: string
    } | null
    total: number
    promoters: number
    passives: number
    detractors: number
    enps: number | null
  }>> {
    const q = surveyId ? `?surveyId=${encodeURIComponent(surveyId)}` : '';
    return this.request(`/api/pulse/stats${q}`);
  }

  // ── Succession planning (HR) ────────────────────────────────────────────────

  async listSuccessionCandidates(): Promise<ApiResponse<any[]>> {
    return this.request('/api/succession');
  }

  async createSuccessionCandidate(body: {
    positionId: string
    userId: string
    readiness?: string
    notes?: string
  }): Promise<ApiResponse<any>> {
    return this.request('/api/succession', { method: 'POST', body: JSON.stringify(body) });
  }

  async deleteSuccessionCandidate(id: string): Promise<ApiResponse<null>> {
    return this.request(`/api/succession/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async togglePositionCriticality(positionId: string, isCritical: boolean): Promise<ApiResponse<any>> {
    return this.request(`/api/succession/positions/${encodeURIComponent(positionId)}/criticality`, {
      method: 'PATCH',
      body: JSON.stringify({ isCritical }),
    });
  }

  async listTalentProfiles(): Promise<ApiResponse<any[]>> {
    return this.request('/api/succession/talent-profiles');
  }

  async getTalentProfile(userId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/succession/talent-profiles/${encodeURIComponent(userId)}`);
  }

  async upsertTalentProfile(
    userId: string,
    body: {
      performance: string;
      potential: string;
      riskOfLeaving: string;
      impactOfLoss: string;
      notes?: string;
    },
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/succession/talent-profiles/${encodeURIComponent(userId)}`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async listDevelopmentPlans(userId?: string): Promise<ApiResponse<any[]>> {
    const q = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return this.request(`/api/succession/development-plans${q}`);
  }

  async createDevelopmentPlan(body: {
    userId: string;
    targetRole: string;
    notes?: string;
    steps: Array<{ title: string; description?: string; targetDate?: string }>;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/succession/development-plans', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async updateDevelopmentStep(planId: string, stepId: string, status: string): Promise<ApiResponse<any>> {
    return this.request(
      `/api/succession/development-plans/${encodeURIComponent(planId)}/steps/${encodeURIComponent(stepId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    );
  }

  async listMobilityLogs(): Promise<ApiResponse<any[]>> {
    return this.request('/api/succession/mobility');
  }

  async logMobilityEvent(body: {
    userId: string;
    type: string;
    fromPosition?: string;
    toPosition: string;
    fromDept?: string;
    toDept: string;
    effectiveDate: string;
    notes?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/succession/mobility', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getSuccessionRoi(): Promise<ApiResponse<any>> {
    return this.request('/api/succession/analytics/roi');
  }


  // ── Work shifts ─────────────────────────────────────────────────────────────

  async listWorkShifts(weekStart: string, userId?: string): Promise<ApiResponse<any[]>> {
    const p = new URLSearchParams({ weekStart });
    if (userId) p.set('userId', userId);
    return this.request(`/api/shifts?${p.toString()}`);
  }

  async upsertWorkShift(body: {
    userId: string
    workDate: string
    startTime: string
    endTime: string
    label?: string
  }): Promise<ApiResponse<any>> {
    return this.request('/api/shifts', { method: 'POST', body: JSON.stringify(body) });
  }

  async deleteWorkShift(id: string): Promise<ApiResponse<null>> {
    return this.request(`/api/shifts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  // ── Salary Revisions ──────────────────────────────────────────────────────

  async getSalaryRevisions(userId?: string): Promise<ApiResponse<any>> {
    const path = userId ? `/api/salary-revisions/${userId}` : '/api/salary-revisions'
    return this.request(path)
  }

  async createSalaryRevision(data: { userId: string; previousSalary: number; newSalary: number; effectiveDate: string; reason?: string }): Promise<ApiResponse<any>> {
    return this.request('/api/salary-revisions', { method: 'POST', body: JSON.stringify(data) })
  }

  // ── Disciplinary Actions ──────────────────────────────────────────────────

  async getDisciplinaryActions(filters?: { userId?: string; status?: string; type?: string }): Promise<ApiResponse<any>> {
    const params = new URLSearchParams()
    if (filters?.userId) params.set('userId', filters.userId)
    if (filters?.status) params.set('status', filters.status)
    if (filters?.type) params.set('type', filters.type)
    const query = params.toString()
    return this.request(`/api/disciplinary${query ? `?${query}` : ''}`)
  }

  async createDisciplinaryAction(data: { userId: string; type: string; description: string; actionDate: string; notes?: string }): Promise<ApiResponse<any>> {
    return this.request('/api/disciplinary', { method: 'POST', body: JSON.stringify(data) })
  }

  async updateDisciplinaryAction(id: string, data: { status?: string; notes?: string; resolvedAt?: string }): Promise<ApiResponse<any>> {
    return this.request(`/api/disciplinary/${id}`, { method: 'PUT', body: JSON.stringify(data) })
  }

  async deleteDisciplinaryAction(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/disciplinary/${id}`, { method: 'DELETE' })
  }

  // ── Offboarding ────────────────────────────────────────────────────────────

  async listOffboardingProcesses(): Promise<ApiResponse<any>> {
    return this.request('/api/offboarding');
  }

  async getOffboardingProcess(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/offboarding/${encodeURIComponent(id)}`);
  }

  async initiateOffboarding(body: { userId: string; reason: string; lastWorkingDate: string; notes?: string }): Promise<ApiResponse<any>> {
    return this.request('/api/offboarding', { method: 'POST', body: JSON.stringify(body) });
  }

  async updateOffboardingStatus(id: string, status: string): Promise<ApiResponse<any>> {
    return this.request(`/api/offboarding/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
  }

  async toggleOffboardingTask(taskId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/offboarding/tasks/${encodeURIComponent(taskId)}/toggle`, { method: 'PATCH' });
  }

  async submitExitInterview(processId: string, body: { responses: Record<string, string>; rating?: number }): Promise<ApiResponse<any>> {
    return this.request(`/api/offboarding/${encodeURIComponent(processId)}/exit-interview`, { method: 'POST', body: JSON.stringify(body) });
  }

  // ── Recognition ────────────────────────────────────────────────────────────

  async listRecognitionFeed(params?: { limit?: number; cursor?: string }): Promise<ApiResponse<any>> {
    const q = new URLSearchParams()
    if (params?.limit) q.set('limit', String(params.limit))
    if (params?.cursor) q.set('cursor', params.cursor)
    const qs = q.toString() ? `?${q.toString()}` : ''
    return this.request(`/api/recognition${qs}`)
  }

  async getMyRecognitions(): Promise<ApiResponse<any>> {
    return this.request('/api/recognition/me')
  }

  async getUserRecognitions(userId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/recognition/user/${encodeURIComponent(userId)}`)
  }

  async getRecognitionLeaderboard(): Promise<ApiResponse<any>> {
    return this.request('/api/recognition/leaderboard')
  }

  async giveRecognition(body: { toUserId: string; badge: string; message: string; isPublic?: boolean }): Promise<ApiResponse<any>> {
    return this.request('/api/recognition', { method: 'POST', body: JSON.stringify(body) })
  }

  async deleteRecognition(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/recognition/${encodeURIComponent(id)}`, { method: 'DELETE' })
  }

  // ── Onboarding ─────────────────────────────────────────────────────────────

  async listOnboardingProcesses(): Promise<ApiResponse<any>> {
    return this.request('/api/onboarding');
  }

  async getOnboardingProcess(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/onboarding/${encodeURIComponent(id)}`);
  }

  async getOnboardingProcessByUserId(userId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/onboarding/employee/${encodeURIComponent(userId)}`);
  }

  async initiateOnboarding(body: { userId: string; startDate: string; targetDate?: string; notes?: string }): Promise<ApiResponse<any>> {
    return this.request('/api/onboarding', { method: 'POST', body: JSON.stringify(body) });
  }

  async updateOnboardingStatus(id: string, status: string): Promise<ApiResponse<any>> {
    return this.request(`/api/onboarding/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
  }

  async toggleOnboardingTask(taskId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/onboarding/tasks/${encodeURIComponent(taskId)}/toggle`, { method: 'PATCH' });
  }

  // ── Benefits ───────────────────────────────────────────────────────────────

  async listBenefitPlans(): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/plans');
  }

  async listBenefitPlansWithEnrollment(): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/plans/me');
  }

  async createBenefitPlan(body: {
    name: string;
    description?: string;
    type: string;
    isActive?: boolean;
    carrier?: string;
    deductible?: number;
    copay?: number;
    coinsurance?: number;
    outOfPocketMax?: number;
    employerContribution?: number;
    employeeCost?: number;
    coverageDetails?: any;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/plans', { method: 'POST', body: JSON.stringify(body) });
  }

  async updateBenefitPlan(
    id: string,
    body: Partial<{
      name: string;
      description: string;
      type: string;
      isActive: boolean;
      carrier: string;
      deductible: number;
      copay: number;
      coinsurance: number;
      outOfPocketMax: number;
      employerContribution: number;
      employeeCost: number;
      coverageDetails: any;
    }>,
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/benefits/plans/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
  }

  async deleteBenefitPlan(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/benefits/plans/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async enrollBenefit(body: {
    planId: string;
    status: string;
    userId?: string;
    coverageLevel?: string;
    contributionAmount?: number;
    startDate?: string;
    endDate?: string;
    metadata?: any;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/enroll', { method: 'POST', body: JSON.stringify(body) });
  }

  async listBenefitEnrollments(userId?: string): Promise<ApiResponse<any>> {
    const q = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return this.request(`/api/benefits/enrollments${q}`);
  }

  async getActiveOpenEnrollment(): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/open-enrollment');
  }

  async createOpenEnrollment(body: {
    name: string;
    startDate: string;
    endDate: string;
    isActive?: boolean;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/open-enrollment', { method: 'POST', body: JSON.stringify(body) });
  }

  async listCobraRecords(): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/cobra');
  }

  async updateCobraRecord(
    id: string,
    body: Partial<{
      status: string;
      premium: number;
      coverageStart: string;
      coverageEnd: string;
      noticeSentAt: string;
      electedAt: string;
    }>,
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/benefits/cobra/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
  }

  async listAcaReports(): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/aca');
  }

  async generateAcaReport(year: number): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/aca/generate', { method: 'POST', body: JSON.stringify({ year }) });
  }

  async listCarrierIntegrations(): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/carriers');
  }

  async createCarrierIntegration(body: {
    carrierName: string;
    planType: string;
    apiKey?: string;
    syncInterval: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/carriers', { method: 'POST', body: JSON.stringify(body) });
  }

  async syncCarrier(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/benefits/carriers/${encodeURIComponent(id)}/sync`, { method: 'POST' });
  }

  async getCostAnalytics(): Promise<ApiResponse<any>> {
    return this.request('/api/benefits/analytics/cost');
  }

  // ── Wellness & Engagement ──────────────────────────────────────────────

  async listWellnessPrograms(): Promise<ApiResponse<any[]>> {
    return this.request('/api/wellness/programs');
  }

  async createWellnessProgram(body: {
    title: string;
    description?: string;
    category: string;
    startDate?: string;
    endDate?: string;
    resources?: any;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/wellness/programs', { method: 'POST', body: JSON.stringify(body) });
  }

  async updateWellnessProgram(
    id: string,
    body: Partial<{
      title: string;
      description: string;
      category: string;
      startDate: string;
      endDate: string;
      isActive: boolean;
      resources: any;
    }>,
  ): Promise<ApiResponse<any>> {
    return this.request(`/api/wellness/programs/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) });
  }

  async deleteWellnessProgram(id: string): Promise<ApiResponse<null>> {
    return this.request(`/api/wellness/programs/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async listWellnessChallenges(): Promise<ApiResponse<any[]>> {
    return this.request('/api/wellness/challenges');
  }

  async listWellnessChallengesWithUserStatus(): Promise<ApiResponse<any[]>> {
    return this.request('/api/wellness/challenges/user');
  }

  async createWellnessChallenge(body: {
    programId: string;
    title: string;
    description?: string;
    type: string;
    targetValue: number;
    unit: string;
    startDate: string;
    endDate: string;
    rewardPoints?: number;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/wellness/challenges', { method: 'POST', body: JSON.stringify(body) });
  }

  async joinWellnessChallenge(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/wellness/challenges/${encodeURIComponent(id)}/join`, { method: 'POST' });
  }

  async logWellnessChallengeProgress(id: string, progressValue: number): Promise<ApiResponse<any>> {
    return this.request(`/api/wellness/challenges/${encodeURIComponent(id)}/progress`, {
      method: 'POST',
      body: JSON.stringify({ progressValue }),
    });
  }

  async getWellnessChallengeLeaderboard(id: string): Promise<ApiResponse<any[]>> {
    return this.request(`/api/wellness/challenges/${encodeURIComponent(id)}/leaderboard`);
  }

  async listWellnessGoals(): Promise<ApiResponse<any[]>> {
    return this.request('/api/wellness/goals');
  }

  async createWellnessGoal(body: {
    title: string;
    type: string;
    targetValue: number;
    unit: string;
    startDate: string;
    endDate: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/wellness/goals', { method: 'POST', body: JSON.stringify(body) });
  }

  async updateWellnessGoalProgress(id: string, currentValue: number): Promise<ApiResponse<any>> {
    return this.request(`/api/wellness/goals/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ currentValue }),
    });
  }

  async listWellnessSurveys(): Promise<ApiResponse<any[]>> {
    return this.request('/api/wellness/surveys');
  }

  async listWellnessSurveysWithUserStatus(): Promise<ApiResponse<any[]>> {
    return this.request('/api/wellness/surveys/user');
  }

  async createWellnessSurvey(body: {
    title: string;
    description?: string;
    questions: any[];
    isAnonymous?: boolean;
    closesAt?: string;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/wellness/surveys', { method: 'POST', body: JSON.stringify(body) });
  }

  async submitWellnessSurveyResponse(id: string, answers: any): Promise<ApiResponse<any>> {
    return this.request(`/api/wellness/surveys/${encodeURIComponent(id)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    });
  }

  async getWellnessSurveyAnalytics(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/wellness/surveys/${encodeURIComponent(id)}/analytics`);
  }

  async getWellnessRoi(): Promise<ApiResponse<any>> {
    return this.request('/api/wellness/analytics/roi');
  }

  // ── Advanced Workforce Planning ───────────────────────────────────────────

  async getWorkforceAnalytics(): Promise<ApiResponse<any>> {
    return this.request('/api/workforce/analytics');
  }

  async getWorkforceONA(): Promise<ApiResponse<any[]>> {
    return this.request('/api/workforce/ona');
  }

  async getWorkforceScenarios(): Promise<ApiResponse<any[]>> {
    return this.request('/api/workforce/scenarios');
  }

  async getWorkforceScenario(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/scenarios/${encodeURIComponent(id)}`);
  }

  async createWorkforceScenario(body: { name: string; description?: string; budget?: number }): Promise<ApiResponse<any>> {
    return this.request('/api/workforce/scenarios', { method: 'POST', body: JSON.stringify(body) });
  }

  async updateWorkforceScenario(id: string, body: { name?: string; description?: string; status?: string; budget?: number }): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/scenarios/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) });
  }

  async deleteWorkforceScenario(id: string): Promise<ApiResponse<void>> {
    return this.request(`/api/workforce/scenarios/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async applyWorkforceScenario(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/scenarios/${encodeURIComponent(id)}/apply`, { method: 'POST' });
  }

  // Scenario Departments
  async createScenarioDepartment(id: string, body: { name: string; description?: string; managerId?: string; parentId?: string }): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/scenarios/${encodeURIComponent(id)}/departments`, { method: 'POST', body: JSON.stringify(body) });
  }

  async updateScenarioDepartment(id: string, deptId: string, body: { name?: string; description?: string; managerId?: string; parentId?: string }): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/scenarios/${encodeURIComponent(id)}/departments/${encodeURIComponent(deptId)}`, { method: 'PUT', body: JSON.stringify(body) });
  }

  async deleteScenarioDepartment(id: string, deptId: string): Promise<ApiResponse<void>> {
    return this.request(`/api/workforce/scenarios/${encodeURIComponent(id)}/departments/${encodeURIComponent(deptId)}`, { method: 'DELETE' });
  }

  // Scenario Positions
  async createScenarioPosition(id: string, body: { title: string; description?: string; departmentId?: string; roleId?: string; basicSalary?: number; count?: number }): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/scenarios/${encodeURIComponent(id)}/positions`, { method: 'POST', body: JSON.stringify(body) });
  }

  async updateScenarioPosition(id: string, posId: string, body: { title?: string; description?: string; roleId?: string; basicSalary?: number; count?: number }): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/scenarios/${encodeURIComponent(id)}/positions/${encodeURIComponent(posId)}`, { method: 'PUT', body: JSON.stringify(body) });
  }

  async deleteScenarioPosition(id: string, posId: string): Promise<ApiResponse<void>> {
    return this.request(`/api/workforce/scenarios/${encodeURIComponent(id)}/positions/${encodeURIComponent(posId)}`, { method: 'DELETE' });
  }

  // Budgets & Forecast
  async listDepartmentBudgets(): Promise<ApiResponse<any[]>> {
    return this.request('/api/workforce/budgets');
  }

  async upsertDepartmentBudget(body: { departmentId: string; fiscalYear: string; quarter?: string; amount: number }): Promise<ApiResponse<any>> {
    return this.request('/api/workforce/budgets', { method: 'POST', body: JSON.stringify(body) });
  }

  async deleteDepartmentBudget(id: string): Promise<ApiResponse<void>> {
    return this.request(`/api/workforce/budgets/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async getHeadcountForecast(): Promise<ApiResponse<any>> {
    return this.request('/api/workforce/forecast');
  }

  // Headcounts
  async listHeadcountRequests(params?: { departmentId?: string; status?: string }): Promise<ApiResponse<any[]>> {
    const p = new URLSearchParams();
    if (params?.departmentId) p.set('departmentId', params.departmentId);
    if (params?.status) p.set('status', params.status);
    const q = p.toString();
    return this.request(`/api/workforce/headcounts${q ? `?${q}` : ''}`);
  }

  async createHeadcountRequest(body: { departmentId: string; title: string; salary: number; currency?: string; targetHireDate: string; status?: string }): Promise<ApiResponse<any>> {
    return this.request('/api/workforce/headcounts', { method: 'POST', body: JSON.stringify(body) });
  }

  async updateHeadcountRequest(id: string, body: { title?: string; salary?: number; currency?: string; targetHireDate?: string; status?: string; hiredUserId?: string }): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/headcounts/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) });
  }

  async deleteHeadcountRequest(id: string): Promise<ApiResponse<void>> {
    return this.request(`/api/workforce/headcounts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  // Skills
  async listSkills(): Promise<ApiResponse<any[]>> {
    return this.request('/api/workforce/skills');
  }

  async createSkill(body: { name: string; category: string; description?: string }): Promise<ApiResponse<any>> {
    return this.request('/api/workforce/skills', { method: 'POST', body: JSON.stringify(body) });
  }

  async updateSkill(id: string, body: { name?: string; category?: string; description?: string }): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/skills/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) });
  }

  async deleteSkill(id: string): Promise<ApiResponse<void>> {
    return this.request(`/api/workforce/skills/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  async getSkillsGapAnalysis(): Promise<ApiResponse<any[]>> {
    return this.request('/api/workforce/skills/gap-analysis');
  }

  // Employee Skills
  async getEmployeeSkills(userId: string): Promise<ApiResponse<any[]>> {
    return this.request(`/api/workforce/skills/employee/${encodeURIComponent(userId)}`);
  }

  async upsertEmployeeSkill(userId: string, body: { skillId: string; level: number }): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/skills/employee/${encodeURIComponent(userId)}`, { method: 'POST', body: JSON.stringify(body) });
  }

  async deleteEmployeeSkill(userId: string, skillId: string): Promise<ApiResponse<void>> {
    return this.request(`/api/workforce/skills/employee/${encodeURIComponent(userId)}/${encodeURIComponent(skillId)}`, { method: 'DELETE' });
  }

  // Position Skills
  async getPositionSkills(positionId: string): Promise<ApiResponse<any[]>> {
    return this.request(`/api/workforce/skills/position/${encodeURIComponent(positionId)}`);
  }

  async upsertPositionSkill(positionId: string, body: { skillId: string; minLevel: number }): Promise<ApiResponse<any>> {
    return this.request(`/api/workforce/skills/position/${encodeURIComponent(positionId)}`, { method: 'POST', body: JSON.stringify(body) });
  }

  async deletePositionSkill(positionId: string, skillId: string): Promise<ApiResponse<void>> {
    return this.request(`/api/workforce/skills/position/${encodeURIComponent(positionId)}/${encodeURIComponent(skillId)}`, { method: 'DELETE' });
  }

  // ── Biometric / ZKTeco ────────────────────────────────────────────────────

  async getBiometricDevices(): Promise<ApiResponse<any[]>> {
    return this.request('/api/biometric/devices');
  }

  async getBiometricDevice(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/biometric/devices/${id}`);
  }

  async registerBiometricDevice(data: {
    name: string; serialNumber: string; commKey?: string;
    model?: string; location?: string; timezone?: number;
  }): Promise<ApiResponse<any>> {
    return this.request('/api/biometric/devices', { method: 'POST', body: JSON.stringify(data) });
  }

  async updateBiometricDevice(id: string, data: Partial<{
    name: string; location: string; model: string; commKey: string; timezone: number; isActive: boolean;
  }>): Promise<ApiResponse<any>> {
    return this.request(`/api/biometric/devices/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  }

  async deleteBiometricDevice(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/biometric/devices/${id}`, { method: 'DELETE' });
  }

  async getDeviceSettings(id: string): Promise<ApiResponse<any>> {
    return this.request(`/api/biometric/devices/${id}/settings`);
  }

  async getDeviceLogs(id: string, params: { page?: number; limit?: number } = {}): Promise<ApiResponse<any>> {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString();
    return this.request(`/api/biometric/devices/${id}/logs${qs ? `?${qs}` : ''}`);
  }

  async getRecentBiometricLogs(params: { limit?: number; deviceId?: string } = {}): Promise<ApiResponse<any[]>> {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString();
    return this.request(`/api/biometric/logs${qs ? `?${qs}` : ''}`);
  }

  async sendDeviceCommand(id: string, command: string, params?: Record<string, unknown>): Promise<ApiResponse<any>> {
    return this.request(`/api/biometric/devices/${id}/command`, { method: 'POST', body: JSON.stringify({ command, params }) });
  }

  async getDeviceCommands(id: string, status?: string): Promise<ApiResponse<any>> {
    const qs = status ? `?status=${status}` : '';
    return this.request(`/api/biometric/devices/${id}/commands${qs}`);
  }

  async getBiometricAttendance(params: { page?: number; limit?: number; deviceId?: string; from?: string; to?: string } = {}): Promise<ApiResponse<any>> {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString();
    return this.request(`/api/biometric/attendance${qs ? `?${qs}` : ''}`);
  }

  async getUnlinkedBiometricEmployees(): Promise<ApiResponse<any[]>> {
    return this.request('/api/biometric/employees/unlinked');
  }

  async linkBiometricEmployee(userId: string, biometricId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/biometric/employees/${userId}/link`, { method: 'PUT', body: JSON.stringify({ biometricId }) });
  }

  async unlinkBiometricEmployee(userId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/biometric/employees/${userId}/link`, { method: 'DELETE' });
  }

  async getOnlineBiometricDevices(): Promise<ApiResponse<any[]>> {
    return this.request('/api/biometric/devices/online');
  }

  async reprocessDeviceOperlog(id: string): Promise<ApiResponse<{ logs: number; upserted: number }>> {
    return this.request(`/api/biometric/devices/${id}/reprocess-operlog`, { method: 'POST' });
  }

  async getDeviceEnrolledUsers(id: string): Promise<ApiResponse<any[]>> {
    return this.request(`/api/biometric/devices/${id}/enrolled-users`);
  }
}


// Create and export API client instance
export const apiClient = new ApiClient();

// Helper function to handle API errors
export function handleApiError(error: any): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'An unexpected error occurred';
}
