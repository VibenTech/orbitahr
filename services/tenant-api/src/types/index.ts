import {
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
} from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';
import type { TenantContext } from '@worksyncpro/shared-types';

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

// JWT payload — companyId removed; tenant is determined by DB connection
export interface JWTPayload {
  userId: string;
  email: string;
  role: UserRole;
  roleId: string;
  departmentId?: string | null;
  permissions: string[];
  tenantSlug: string;
}

// Authenticated request — all handlers use req.user + req.db
export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: UserRole;
    tenantSlug: string;
  };
  db?: PrismaClient;
  tenant?: TenantContext;
}

// API response shapes
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  /** Echoed from X-Request-Id for client ↔ ops correlation on failures. */
  requestId?: string;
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
  departmentId?: string;
  positionId?: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    departmentId?: string | null;
    positionId?: string | null;
    avatar?: string | null;
    avatarUrl?: string | null;
    isOnboarded?: boolean;
    permissions: string[];
  };
  token: string;
}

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
  dateOfBirth?: string;
}

// Pagination and filter query helpers
export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export interface FilterQuery {
  search?: string;
}

// Job DTOs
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

// Job Application DTOs
export interface CreateJobApplicationDto {
  jobId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone?: string;
  resume?: string;
  resumeUrl?: string;
  coverLetter?: string;
  experience?: string;
  status?: ApplicationStatus;
}

export interface UpdateJobApplicationDto {
  candidateName?: string;
  candidateEmail?: string;
  candidatePhone?: string;
  resume?: string;
  resumeUrl?: string;
  coverLetter?: string;
  experience?: string;
  status?: ApplicationStatus;
  rating?: number;
  notes?: string;
  reviewedBy?: string;
  shortlistedBy?: string;
  rejectedBy?: string;
  rejectionReason?: string;
}

// Interview DTOs
export interface CreateInterviewDto {
  jobId: string;
  applicationId: string;
  scheduledDate: Date;
  scheduledTime: string;
  type?: InterviewType;
  status?: InterviewStatus;
  interviewer: string;
  interviewerId?: string;
  location?: string;
  meetingLink?: string;
  notes?: string;
  duration?: number;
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
