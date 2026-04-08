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
