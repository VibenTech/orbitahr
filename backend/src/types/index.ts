import { UserRole, AttendanceStatus, LeaveStatus, PayrollStatus, ProjectStatus, TaskStatus, TaskPriority, JobTypeEnum, JobStatus, ApplicationStatus, InterviewType, InterviewStatus } from '@prisma/client';

// Re-export Prisma enums
export {
  UserRole,
  AttendanceStatus,
  LeaveStatus,
  PayrollStatus,
  ProjectStatus,
  TaskStatus,
  TaskPriority,
  JobTypeEnum,
  JobStatus,
  ApplicationStatus,
  InterviewType,
  InterviewStatus,
};

// Custom types
export interface JWTPayload {
  userId: string;
  email: string;
  role: UserRole;
  companyId: string;
}

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: UserRole;
    companyId: string;
  };
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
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
  role: UserRole;
  companyId: string;
  departmentId?: string;
  positionId?: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  companyName: string;
  companySize: string;
  confirmPassword?: string; // Optional - only used for frontend validation
}

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    companyId: string;
    departmentId?: string | null;
    positionId?: string | null;
    avatar?: string | null;
  };
  token: string;
}

// User types
export interface CreateUserRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  departmentId?: string;
  managerId?: string;
  positionId?: string;
  salary?: number;
  phone?: string;
  address?: string;
  dateOfBirth?: Date;
}

export interface UpdateUserRequest {
  firstName?: string;
  lastName?: string;
  role?: UserRole;
  departmentId?: string;
  managerId?: string;
  positionId?: string;
  salary?: number;
  phone?: string;
  address?: string;
  dateOfBirth?: Date;
  isActive?: boolean;
}

// Attendance types
export interface CreateAttendanceRequest {
  date: Date;
  checkIn?: Date;
  checkOut?: Date;
  status: AttendanceStatus;
  notes?: string;
}

export interface UpdateAttendanceRequest {
  checkIn?: Date;
  checkOut?: Date;
  status?: AttendanceStatus;
  notes?: string;
}

// Leave Request types
export interface CreateLeaveRequestRequest {
  startDate: Date;
  endDate: Date;
  type: string;
  reason: string;
}

export interface UpdateLeaveRequestRequest {
  status: LeaveStatus;
}

// Payroll types
export interface CreatePayrollRequest {
  month: number;
  year: number;
  baseSalary: number;
  allowances?: number;
  deductions?: number;
}

export interface UpdatePayrollRequest {
  baseSalary?: number;
  allowances?: number;
  deductions?: number;
  status?: PayrollStatus;
  payDate?: Date;
}

// Payroll Settings types
export interface CreatePayrollSettingsRequest {
  payrollCycle: 'monthly' | 'bi-weekly' | 'weekly';
  payrollDay: number;
  payrollDayOfWeek?: number;
  specificPayrollDay?: number;
  autoGeneratePayrolls: boolean;
  notificationEnabled: boolean;
  notificationRoles: string[];
  emailTemplate?: string;
  defaultAllowances: number;
  defaultDeductions: number;
  taxRate: number;
  socialSecurityRate: number;
  medicareRate: number;
  currency: string;
}

export interface UpdatePayrollSettingsRequest {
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
}

// Project types
export interface CreateProjectRequest {
  name: string;
  description?: string;
  startDate?: Date;
  endDate?: Date;
  budget?: number;
  departmentId?: string;
}

export interface UpdateProjectRequest {
  name?: string;
  description?: string;
  status?: ProjectStatus;
  startDate?: Date;
  endDate?: Date;
  budget?: number;
  departmentId?: string;
}

// Task types
export interface CreateTaskRequest {
  title: string;
  description?: string;
  priority: TaskPriority;
  dueDate?: Date;
  projectId: string;
  assignedUserIds?: string[];
}

export interface UpdateTaskRequest {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: Date;
  assignedUserIds?: string[];
}

// Message types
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
  role?: UserRole;
  departmentId?: string;
  companyId?: string;
  projectId?: string;
  userId?: string;
  type?: string;
  dateFrom?: string;
  dateTo?: string;
  isActive?: boolean;
  year?: number;
  isRecurring?: boolean;
}

export interface Position {
  id: string;
  title: string;
  description?: string;
  departmentId?: string;
  companyId: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  department?: {
    id: string;
    name: string;
  };
  _count?: {
    users: number;
  };
}

// Job-related types
export interface CreateJobDto {
  title: string;
  description: string;
  department: string;
  location?: string;
  type: JobTypeEnum;
  salaryMin?: number;
  salaryMax?: number;
  salaryRange?: string;
  status?: JobStatus;
  postedDate?: Date;
  deadline?: Date;
  requirements?: string;
  benefits?: string;
  experienceLevel?: string;
  isRemote?: boolean;
  isActive?: boolean;
  companyId: string;
}

export interface UpdateJobDto {
  title?: string;
  description?: string;
  department?: string;
  location?: string;
  type?: JobTypeEnum;
  salaryMin?: number;
  salaryMax?: number;
  salaryRange?: string;
  status?: JobStatus;
  postedDate?: Date;
  deadline?: Date;
  requirements?: string;
  benefits?: string;
  experienceLevel?: string;
  isRemote?: boolean;
  isActive?: boolean;
}

export interface CreateJobApplicationDto {
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  resume?: string;
  coverLetter?: string;
  experience?: string;
  status?: ApplicationStatus;
  rating?: number;
  notes?: string;
}

export interface UpdateJobApplicationDto {
  candidateName?: string;
  candidateEmail?: string;
  candidatePhone?: string;
  resume?: string;
  coverLetter?: string;
  experience?: string;
  status?: ApplicationStatus;
  rating?: number;
  notes?: string;
  reviewedAt?: Date;
  reviewedBy?: string;
  shortlistedAt?: Date;
  shortlistedBy?: string;
  rejectedAt?: Date;
  rejectedBy?: string;
  rejectionReason?: string;
}

export interface CreateInterviewDto {
  jobId: string;
  applicationId: string;
  scheduledDate: Date;
  scheduledTime: string;
  type: InterviewType;
  status?: InterviewStatus;
  interviewer: string;
  interviewerId?: string;
  location?: string;
  meetingLink?: string;
  notes?: string;
  feedback?: string;
  rating?: number;
  duration?: number;
  conductedAt?: Date;
}

export interface UpdateInterviewDto {
  scheduledDate?: Date;
  scheduledTime?: string;
  type?: InterviewType;
  status?: InterviewStatus;
  interviewer?: string;
  interviewerId?: string;
  location?: string;
  meetingLink?: string;
  notes?: string;
  feedback?: string;
  rating?: number;
  duration?: number;
  conductedAt?: Date;
}
