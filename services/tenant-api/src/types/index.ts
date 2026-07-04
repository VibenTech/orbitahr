import {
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
  InterviewRecommendation,
} from '@prisma/tenant-client';

export type UserRole = 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE' | 'GUEST';
export const UserRole = {
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  HR: 'HR',
  EMPLOYEE: 'EMPLOYEE',
  GUEST: 'GUEST',
} as const;
import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse, TenantContext } from '@orbitahr/shared-types';
export type { ApiResponse, PaginatedResponse };

// Re-export Prisma enums
export {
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
  InterviewRecommendation,
};

// JWT payload — companyId removed; tenant is determined by DB connection
export interface JWTPayload {
  userId: string;
  email: string;
  role?: UserRole;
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
  reviewedAt?: Date;
  shortlistedAt?: Date;
  rejectedAt?: Date;
}

// Offer DTOs
export interface CreateOfferDto {
  salary: number;
  joiningDate: string; // ISO date string
  position: string;
  department: string;
  managerId?: string;
  expiryDate: string; // ISO date string
  notes?: string;
}

export interface UpdateOfferStatusDto {
  status: 'APPROVED' | 'REJECTED' | 'ACCEPTED' | 'DECLINED';
  notes?: string;
}

// Hire Candidate DTO
export interface HireCandidateDto {
  /** ISO date the new employee starts */
  joiningDate: string;
  /** Which department the employee joins */
  departmentId?: string;
  /** Position/title */
  positionId?: string;
  /** Direct manager's user ID */
  managerId?: string;
  /** Gross salary */
  salary?: number;
  /** User creation mode */
  accountMode: 'INVITE' | 'DIRECT';
  /** Only used when accountMode = DIRECT */
  password?: string;
  /** Whether to auto-start onboarding process */
  initiateOnboarding?: boolean;
  /** Asset IDs to assign on hire */
  assetIds?: string[];
  /** Send a company-wide announcement */
  sendAnnouncement?: boolean;
  /** Send a welcome email */
  sendWelcomeEmail?: boolean;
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
  round?: number;
  recommendation?: InterviewRecommendation;
  scorecard?: any;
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
  round?: number;
  recommendation?: InterviewRecommendation;
  scorecard?: any;
}
