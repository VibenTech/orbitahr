// API client for WorkSyncPro backend
import Cookies from 'js-cookie'

// Determine API base URL based on environment
const getApiBaseUrl = () => {
  // If we're in the browser and on ngrok, use the ngrok backend URL
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname.includes('ngrok')) {
      // Replace the frontend ngrok URL with backend ngrok URL
      // You'll need to update this with your actual backend ngrok URL
      return 'https://your-backend-ngrok-url.ngrok-free.app';
    }
  }
  
  // Default to environment variable or localhost
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
};

const API_BASE_URL = getApiBaseUrl();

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
  role: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  companyId: string;
  avatar?: string;
  departmentId?: string;
  position?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  hireDate: string;
  isActive: boolean;
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID';
  workingHours?: number;
  basicSalary?: number;
  salary?: number;
  company?: {
    id: string;
    name: string;
  };
  department?: {
    id: string;
    name: string;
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
}

// Auth types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  companyId: string;
  departmentId?: string;
  position?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  hireDate: string;
  managerId?: string;
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID';
  workingHours?: number;
  basicSalary?: number;
  salary?: number;
  allowances?: Array<{
    name: string;
    amount: number;
  }>;
}

export interface AuthResponse {
  user: User;
  token: string;
}

// Attendance types
export interface Attendance {
  id: string;
  userId: string;
  date: string;
  checkIn?: string;
  checkOut?: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'SICK_LEAVE' | 'VACATION';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAttendanceRequest {
  date: string;
  checkIn?: string;
  checkOut?: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'SICK_LEAVE' | 'VACATION';
  notes?: string;
}

// Leave Request types
export interface LeaveRequest {
  id: string;
  userId: string;
  startDate: string;
  endDate: string;
  type: string;
  reason: string;
  status: 'PENDING' | 'MANAGER_APPROVED' | 'HR_APPROVED' | 'ADMIN_APPROVED' | 'REJECTED' | 'CANCELLED';
  daysRequested: number;
  isHalfDay: boolean;
  halfDayType?: string;
  managerApprovedBy?: string;
  managerApprovedAt?: string;
  managerComments?: string;
  hrApprovedBy?: string;
  hrApprovedAt?: string;
  hrComments?: string;
  adminApprovedBy?: string;
  adminApprovedAt?: string;
  adminComments?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    department?: {
      id: string;
      name: string;
    };
  };
  managerApprover?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  hrApprover?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  adminApprover?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  rejector?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
}

export interface CreateLeaveRequestRequest {
  startDate: string;
  endDate: string;
  type: string;
  reason: string;
  isHalfDay?: boolean;
  halfDayType?: string;
}

// Public Holiday types
export interface PublicHoliday {
  id: string;
  name: string;
  date: string;
  description?: string;
  isRecurring: boolean;
}

// Payroll types
export interface Payroll {
  id: string;
  userId: string;
  month: number;
  year: number;
  baseSalary: number;
  allowances: number;
  deductions: number;
  netSalary: number;
  status: 'PENDING' | 'PROCESSED' | 'PAID';
  payDate?: string;
  processedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePayrollRequest {
  month: number;
  year: number;
  baseSalary: number;
  allowances?: number;
  deductions?: number;
}

// Project types
export interface Project {
  id: string;
  name: string;
  description?: string;
  status: 'PLANNING' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
  startDate?: string;
  endDate?: string;
  budget?: number;
  companyId: string;
  departmentId?: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  department?: {
    id: string;
    name: string;
  };
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

export interface CreateProjectRequest {
  name: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
  departmentId?: string;
}

// Task types
export interface Task {
  id: string;
  title: string;
  description?: string;
  status: 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'COMPLETED' | 'CANCELLED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  dueDate?: string;
  projectId: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  project?: {
    id: string;
    name: string;
  };
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

export interface CreateTaskRequest {
  title: string;
  description?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  dueDate?: string;
  projectId: string;
  assignedUserIds?: string[];
}

// Message types
export interface Message {
  id: string;
  content: string;
  senderId: string;
  receiverId?: string;
  groupId?: string;
  isRead: boolean;
  createdAt: string;
  sender?: {
    id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
  };
  receiver?: {
    id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
  };
}

export interface CreateMessageRequest {
  content: string;
  receiverId?: string;
  groupId?: string;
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
  role?: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  departmentId?: string;
  companyId?: string;
  projectId?: string;
}

class ApiClient {
  private baseURL: string;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    
    // Get token from cookies
    const token = typeof window !== 'undefined' ? Cookies.get('auth_token') : null;
    
    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    };

    try {
      console.log('Making API request to:', url);
      const response = await fetch(url, config);
      
      // Check if response is ok before trying to parse JSON
      if (!response.ok) {
        // Handle authentication errors
        if (response.status === 401) {
          // Clear invalid token from cookies
          if (typeof window !== 'undefined') {
            Cookies.remove('auth_token');
          }
          throw new Error('Authentication failed. Please login again.');
        }

        // Try to get error message from response
        let errorMessage = `HTTP error! status: ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorMessage;
        } catch {
          // If we can't parse JSON, use the status text
          errorMessage = response.statusText || errorMessage;
        }
        
        throw new Error(errorMessage);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('API request failed:', error);
      
      if (error instanceof Error) {
        // Check for specific network errors
        if (error.message.includes('Failed to fetch')) {
          throw new Error('Unable to connect to server. Please check your internet connection and try again.');
        }
        throw error;
      }
      throw new Error('Network error occurred');
    }
  }

  // Auth endpoints
  async login(email: string, password: string): Promise<ApiResponse<AuthResponse>> {
    return this.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async register(userData: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
    return this.request('/api/auth/register', {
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

  // User management endpoints (Admin/HR only)
  async createUser(userData: Omit<RegisterRequest, 'companyId'>): Promise<ApiResponse<AuthResponse>> {
    return this.request('/api/auth/create-user', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async getUsers(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<User[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.sortBy) params.append('sortBy', query.sortBy);
    if (query?.sortOrder) params.append('sortOrder', query.sortOrder);
    if (query?.search) params.append('search', query.search);
    if (query?.status) params.append('status', query.status);
    if (query?.role) params.append('role', query.role);
    if (query?.departmentId) params.append('departmentId', query.departmentId);

    return this.request(`/api/users?${params.toString()}`);
  }

  async getUserById(userId: string): Promise<ApiResponse<User>> {
    return this.request(`/api/users/${userId}`);
  }

  async updateUser(userId: string, updates: Partial<User>): Promise<ApiResponse<User>> {
    return this.request(`/api/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteUser(userId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/users/${userId}`, {
      method: 'DELETE',
    });
  }

  // Attendance endpoints
  async getAttendance(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<Attendance[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.sortBy) params.append('sortBy', query.sortBy);
    if (query?.sortOrder) params.append('sortOrder', query.sortOrder);
    if (query?.search) params.append('search', query.search);
    if (query?.status) params.append('status', query.status);
    if (query?.departmentId) params.append('departmentId', query.departmentId);

    return this.request(`/api/attendance?${params.toString()}`);
  }

  async getAttendanceById(attendanceId: string): Promise<ApiResponse<Attendance>> {
    return this.request(`/api/attendance/${attendanceId}`);
  }

  async createAttendance(data: CreateAttendanceRequest): Promise<ApiResponse<Attendance>> {
    return this.request('/api/attendance', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateAttendance(attendanceId: string, updates: Partial<CreateAttendanceRequest>): Promise<ApiResponse<Attendance>> {
    return this.request(`/api/attendance/${attendanceId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteAttendance(attendanceId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/attendance/${attendanceId}`, {
      method: 'DELETE',
    });
  }

  // Leave Request endpoints
  async getLeaveRequests(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<LeaveRequest[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.sortBy) params.append('sortBy', query.sortBy);
    if (query?.sortOrder) params.append('sortOrder', query.sortOrder);
    if (query?.search) params.append('search', query.search);
    if (query?.status) params.append('status', query.status);
    if (query?.departmentId) params.append('departmentId', query.departmentId);

    return this.request(`/api/leave-requests?${params.toString()}`);
  }

  async getLeaveRequestById(leaveRequestId: string): Promise<ApiResponse<LeaveRequest>> {
    return this.request(`/api/leave-requests/${leaveRequestId}`);
  }

  async createLeaveRequest(data: CreateLeaveRequestRequest): Promise<ApiResponse<LeaveRequest>> {
    return this.request('/api/leave-requests', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateLeaveRequest(leaveRequestId: string, updates: Partial<CreateLeaveRequestRequest>): Promise<ApiResponse<LeaveRequest>> {
    return this.request(`/api/leave-requests/${leaveRequestId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async approveLeaveRequest(leaveRequestId: string, approved: boolean): Promise<ApiResponse<LeaveRequest>> {
    return this.request(`/api/leave-requests/${leaveRequestId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ approved }),
    });
  }

  async deleteLeaveRequest(leaveRequestId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave-requests/${leaveRequestId}`, {
      method: 'DELETE',
    });
  }

  // Payroll endpoints
  async getPayrolls(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<Payroll[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.sortBy) params.append('sortBy', query.sortBy);
    if (query?.sortOrder) params.append('sortOrder', query.sortOrder);
    if (query?.search) params.append('search', query.search);
    if (query?.status) params.append('status', query.status);
    if (query?.departmentId) params.append('departmentId', query.departmentId);

    return this.request(`/api/payroll?${params.toString()}`);
  }

  async getPayrollById(payrollId: string): Promise<ApiResponse<Payroll>> {
    return this.request(`/api/payroll/${payrollId}`);
  }

  async createPayroll(data: CreatePayrollRequest): Promise<ApiResponse<Payroll>> {
    return this.request('/api/payroll', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updatePayroll(payrollId: string, updates: Partial<CreatePayrollRequest>): Promise<ApiResponse<Payroll>> {
    return this.request(`/api/payroll/${payrollId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async processPayroll(payrollId: string): Promise<ApiResponse<Payroll>> {
    return this.request(`/api/payroll/${payrollId}/process`, {
      method: 'POST',
    });
  }

  async deletePayroll(payrollId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/payroll/${payrollId}`, {
      method: 'DELETE',
    });
  }

  // Project endpoints
  async getProjects(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<Project[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.sortBy) params.append('sortBy', query.sortBy);
    if (query?.sortOrder) params.append('sortOrder', query.sortOrder);
    if (query?.search) params.append('search', query.search);
    if (query?.status) params.append('status', query.status);
    if (query?.departmentId) params.append('departmentId', query.departmentId);

    return this.request(`/api/projects?${params.toString()}`);
  }

  async getProjectById(projectId: string): Promise<ApiResponse<Project>> {
    return this.request(`/api/projects/${projectId}`);
  }

  async createProject(data: CreateProjectRequest): Promise<ApiResponse<Project>> {
    return this.request('/api/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProject(projectId: string, updates: Partial<CreateProjectRequest>): Promise<ApiResponse<Project>> {
    return this.request(`/api/projects/${projectId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteProject(projectId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/projects/${projectId}`, {
      method: 'DELETE',
    });
  }

  // Task endpoints
  async getTasks(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<Task[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.sortBy) params.append('sortBy', query.sortBy);
    if (query?.sortOrder) params.append('sortOrder', query.sortOrder);
    if (query?.search) params.append('search', query.search);
    if (query?.status) params.append('status', query.status);
    if (query?.projectId) params.append('projectId', query.projectId);

    return this.request(`/api/tasks?${params.toString()}`);
  }

  async getTaskById(taskId: string): Promise<ApiResponse<Task>> {
    return this.request(`/api/tasks/${taskId}`);
  }

  async createTask(data: CreateTaskRequest): Promise<ApiResponse<Task>> {
    return this.request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateTask(taskId: string, updates: Partial<CreateTaskRequest>): Promise<ApiResponse<Task>> {
    return this.request(`/api/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteTask(taskId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/tasks/${taskId}`, {
      method: 'DELETE',
    });
  }

  // Message endpoints
  async getMessages(query?: PaginationQuery & FilterQuery): Promise<ApiResponse<Message[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.search) params.append('search', query.search);

    return this.request(`/api/messages?${params.toString()}`);
  }

  async getMessageById(messageId: string): Promise<ApiResponse<Message>> {
    return this.request(`/api/messages/${messageId}`);
  }

  async createMessage(data: CreateMessageRequest): Promise<ApiResponse<Message>> {
    return this.request('/api/messages', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async markMessageAsRead(messageId: string): Promise<ApiResponse<Message>> {
    return this.request(`/api/messages/${messageId}/read`, {
      method: 'POST',
    });
  }

  async deleteMessage(messageId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/messages/${messageId}`, {
      method: 'DELETE',
    });
  }

  // Employee management endpoints
  async getEmployees(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<User[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.departmentId) params.append('departmentId', query.departmentId);
    if (query?.role) params.append('role', query.role);
    if (query?.isActive !== undefined) params.append('isActive', query.isActive.toString());
    if (query?.search) params.append('search', query.search);

    return this.request(`/api/employees?${params.toString()}`);
  }

  async getEmployeeById(employeeId: string): Promise<ApiResponse<User>> {
    return this.request(`/api/employees/${employeeId}`);
  }

  async createEmployee(data: Omit<RegisterRequest, 'companyId'>): Promise<ApiResponse<AuthResponse>> {
    return this.request('/api/employees', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateEmployee(employeeId: string, updates: Partial<RegisterRequest>): Promise<ApiResponse<User>> {
    return this.request(`/api/employees/${employeeId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteEmployee(employeeId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/employees/${employeeId}`, {
      method: 'DELETE',
    });
  }

  async getDepartments(): Promise<ApiResponse<any[]>> {
    return this.request('/api/employees/departments');
  }

  async getManagers(): Promise<ApiResponse<any[]>> {
    return this.request('/api/employees/managers');
  }

  // Attendance management endpoints
  async getAttendance(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.userId) params.append('userId', query.userId);
    if (query?.departmentId) params.append('departmentId', query.departmentId);
    if (query?.status) params.append('status', query.status);
    if (query?.dateFrom) params.append('dateFrom', query.dateFrom);
    if (query?.dateTo) params.append('dateTo', query.dateTo);
    if (query?.search) params.append('search', query.search);

    return this.request(`/api/attendance?${params.toString()}`);
  }

  async getAttendanceById(attendanceId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/attendance/${attendanceId}`);
  }

  async createAttendance(data: any): Promise<ApiResponse<any>> {
    return this.request('/api/attendance', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateAttendance(attendanceId: string, updates: any): Promise<ApiResponse<any>> {
    return this.request(`/api/attendance/${attendanceId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteAttendance(attendanceId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/attendance/${attendanceId}`, {
      method: 'DELETE',
    });
  }

  async checkIn(): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/check-in', {
      method: 'POST',
    });
  }

  async checkOut(): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/check-out', {
      method: 'POST',
    });
  }

  async getTodayAttendance(): Promise<ApiResponse<any>> {
    return this.request('/api/attendance/today');
  }

  async getAttendanceStats(dateFrom?: string, dateTo?: string): Promise<ApiResponse<any>> {
    const params = new URLSearchParams();
    if (dateFrom) params.append('dateFrom', dateFrom);
    if (dateTo) params.append('dateTo', dateTo);

    return this.request(`/api/attendance/stats?${params.toString()}`);
  }

  async checkInForUser(userId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/attendance/check-in/${userId}`, {
      method: 'POST',
    });
  }

  async checkOutForUser(userId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/attendance/check-out/${userId}`, {
      method: 'POST',
    });
  }

  // Settings management endpoints
  async getDepartments(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.search) params.append('search', query.search);
    if (query?.isActive !== undefined) params.append('isActive', query.isActive.toString());

    return this.request(`/api/settings/departments?${params.toString()}`);
  }

  async getDepartmentById(departmentId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/settings/departments/${departmentId}`);
  }

  async createDepartment(data: any): Promise<ApiResponse<any>> {
    return this.request('/api/settings/departments', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateDepartment(departmentId: string, updates: any): Promise<ApiResponse<any>> {
    return this.request(`/api/settings/departments/${departmentId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteDepartment(departmentId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/settings/departments/${departmentId}`, {
      method: 'DELETE',
    });
  }

  async getDepartmentManagers(): Promise<ApiResponse<any[]>> {
    return this.request('/api/settings/departments/managers');
  }

  async getAttendanceRules(): Promise<ApiResponse<any>> {
    return this.request('/api/settings/attendance-rules');
  }

  async updateAttendanceRules(data: any): Promise<ApiResponse<any>> {
    return this.request('/api/settings/attendance-rules', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async resetAttendanceRules(): Promise<ApiResponse<any>> {
    return this.request('/api/settings/attendance-rules/reset', {
      method: 'POST',
    });
  }

  // Leave management endpoints
  async getLeaveRequests(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.userId) params.append('userId', query.userId);
    if (query?.type) params.append('type', query.type);
    if (query?.status) params.append('status', query.status);
    if (query?.dateFrom) params.append('dateFrom', query.dateFrom);
    if (query?.dateTo) params.append('dateTo', query.dateTo);
    if (query?.search) params.append('search', query.search);

    return this.request(`/api/leave/requests?${params.toString()}`);
  }

  async getLeaveRequestById(leaveRequestId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/requests/${leaveRequestId}`);
  }

  async createLeaveRequest(data: any): Promise<ApiResponse<any>> {
    return this.request('/api/leave/requests', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateLeaveRequest(leaveRequestId: string, updates: any): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/requests/${leaveRequestId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async cancelLeaveRequest(leaveRequestId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/requests/${leaveRequestId}/cancel`, {
      method: 'POST',
    });
  }

  async approveLeaveRequest(leaveRequestId: string, comments?: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/requests/${leaveRequestId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ comments }),
    });
  }

  async rejectLeaveRequest(leaveRequestId: string, rejectionReason: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/requests/${leaveRequestId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ rejectionReason }),
    });
  }

  async getLeaveStats(userId?: string): Promise<ApiResponse<any>> {
    const params = new URLSearchParams();
    if (userId) params.append('userId', userId);

    return this.request(`/api/leave/stats?${params.toString()}`);
  }

  // Public holiday management endpoints
  async getHolidays(query?: PaginationQuery & SortQuery & FilterQuery): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    if (query?.year) params.append('year', query.year.toString());
    if (query?.isRecurring !== undefined) params.append('isRecurring', query.isRecurring.toString());
    if (query?.search) params.append('search', query.search);

    return this.request(`/api/leave/holidays?${params.toString()}`);
  }

  async getHolidayById(holidayId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/holidays/${holidayId}`);
  }

  async createHoliday(data: any): Promise<ApiResponse<any>> {
    return this.request('/api/leave/holidays', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateHoliday(holidayId: string, updates: any): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/holidays/${holidayId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteHoliday(holidayId: string): Promise<ApiResponse<any>> {
    return this.request(`/api/leave/holidays/${holidayId}`, {
      method: 'DELETE',
    });
  }

  async getUpcomingHolidays(limit?: number): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams();
    if (limit) params.append('limit', limit.toString());

    return this.request(`/api/leave/holidays/upcoming?${params.toString()}`);
  }

  async createRecurringHolidays(year: number): Promise<ApiResponse<any>> {
    return this.request('/api/leave/holidays/recurring', {
      method: 'POST',
      body: JSON.stringify({ year }),
    });
  }

  // Health check
  async healthCheck(): Promise<ApiResponse<any>> {
    return this.request('/health');
  }
}

// Create and export API client instance
export const apiClient = new ApiClient(API_BASE_URL);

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


