// Auth domain — user shape, auth request/response types, and the auth request group.
import type { UserRole } from "@/lib/role-utils";
import { apiRequest, type ApiResponse } from "@/lib/api/client";
import type { Permission } from "@/lib/orbita/rbac";

/** One workspace the user can operate in (from WorkspaceMembership). */
export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  isDefault: boolean;
}

export interface User {
  /** Active workspace this session is scoped to. */
  workspaceId?: string | null;
  /** All workspaces the user holds an ACTIVE membership in. */
  workspaces?: WorkspaceSummary[];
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
  /** Full module/action/scope/fieldMode rows (role + position merged) — feeds field-level UI visibility. */
  permissionRules?: Permission[];
  /** Widest scope this user holds for `leave:approve` ('team' = reporting manager, 'all' = HR/Admin) — null if they can't approve leave. */
  leaveApprovalScope?: "own" | "team" | "department" | "all" | null;
  isSuperAdmin?: boolean;
  avatar?: string;
  avatarUrl?: string;
  departmentId?: string;
  positionId?: string;
  phone?: string;
  address?: string;
  bio?: string | null;
  linkedinUrl?: string | null;
  githubUrl?: string | null;
  websiteUrl?: string | null;
  location?: string | null;
  jobTitle?: string | null;
  /** The workspace's admin login whose employee record is only a stand-in: not listed on people pages. */
  isPlaceholderOwner?: boolean;
  lastLoginAt?: string | null;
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
  /** Enabled feature flags from tenant (master DB) — gates module visibility in nav/routes. */
  features?: string[];
  /** The package allows no more workspaces. */
  workspaceLimitReached?: boolean;
  maxWorkspaces?: number | null;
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

  /**
   * Re-scope the session to another workspace. Goes through the BFF route so
   * the httpOnly auth_token cookie is replaced with the re-scoped token.
   */
  switchWorkspace(workspaceId: string): Promise<ApiResponse<{ user: User }>> {
    return apiRequest<{ user: User }>("/api/auth/switch-workspace", {
      method: "POST",
      body: JSON.stringify({ workspaceId }),
    });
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

  forgotPassword(email: string, slug?: string): Promise<ApiResponse<unknown>> {
    return apiRequest("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email, slug }),
    });
  },

  resetPassword(token: string, newPassword: string, slug?: string): Promise<ApiResponse<unknown>> {
    return apiRequest("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, newPassword, slug }),
    });
  },
};
