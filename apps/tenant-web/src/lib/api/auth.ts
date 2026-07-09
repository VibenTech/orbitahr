// Auth domain — user shape, auth request/response types, and the auth request group.
import type { UserRole } from "@/lib/role-utils";
import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  /** Role.name from the tenant DB (e.g. "Super Admin"). */
  roleName?: string;
  roleId?: string;
  employeeId?: string | null;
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
  employmentType?: "FULL_TIME" | "PART_TIME" | "CONTRACTOR" | "INTERN";
  jobType?: "ONSITE" | "REMOTE" | "HYBRID";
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
  allowances?: Array<{ name: string; amount: number }>;
  notes?: string;
  company?: { id: string; name: string };
  department?: { id: string; name: string };
  position?: { id: string; title: string; description?: string };
  manager?: { id: string; firstName: string; lastName: string; email: string };
  salaryAllowances?: Array<{ id: string; name: string; amount: number; isActive: boolean }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  slug?: string;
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

export interface AuthResponse {
  user: User;
  token: string;
}

/**
 * Auth request group. Login/logout/refresh talk to the Next.js BFF routes
 * (which manage the httpOnly cookies); the rest are proxied through to tenant-api.
 */
export const authApi = {
  login(email: string, password: string, slug?: string): Promise<ApiResponse<{ user: User }>> {
    return apiRequest<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, slug }),
    });
  },

  signup(userData: SignupRequest): Promise<ApiResponse<AuthResponse>> {
    return apiRequest<AuthResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(userData),
    });
  },

  getProfile(): Promise<ApiResponse<User>> {
    return apiRequest<User>("/api/auth/profile");
  },

  updateProfile(updates: Partial<User>): Promise<ApiResponse<User>> {
    return apiRequest<User>("/api/auth/profile", {
      method: "PUT",
      body: JSON.stringify(updates),
    });
  },

  changePassword(currentPassword: string, newPassword: string): Promise<ApiResponse<unknown>> {
    return apiRequest("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  verifyToken(): Promise<ApiResponse<unknown>> {
    return apiRequest("/api/auth/verify-token", { method: "POST" });
  },

  forgotPassword(email: string): Promise<ApiResponse<unknown>> {
    return apiRequest("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(token: string, newPassword: string): Promise<ApiResponse<unknown>> {
    return apiRequest("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, newPassword }),
    });
  },
};
