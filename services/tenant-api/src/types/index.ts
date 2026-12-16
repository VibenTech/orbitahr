import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse, TenantContext } from '@orbitahr/shared-types';
import type { PermissionInput } from '../services/rbacShared';

export type { ApiResponse, PaginatedResponse };

/** Canonical role the UI understands. Actual roles are DB rows (Role model). */
export type UserRole = 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE' | 'GUEST';
export const UserRole = {
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  HR: 'HR',
  EMPLOYEE: 'EMPLOYEE',
  GUEST: 'GUEST',
} as const;

// JWT payload — companyId removed; tenant is determined by DB connection.
// Permissions are deliberately NOT in the token: middleware reloads them from
// the DB per request, and embedding them blows the 4 KB browser cookie limit
// (an admin token with ~200 permission strings is ~4.6 KB → silently dropped).
export interface JWTPayload {
  userId: string;
  email: string;
  roleId: string;
  tenantSlug: string;
  /** Active workspace the token is scoped to. */
  workspaceId: string;
}

/** One workspace the user can operate in (from WorkspaceMembership). */
export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  isDefault: boolean;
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

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  firstName: string;
  lastName: string;
  /** Canonical role for the UI (ADMIN | HR | MANAGER | EMPLOYEE | GUEST). */
  role: UserRole;
  /** Actual role name from the Role table (e.g. "Super Admin"). */
  roleName: string;
  roleId: string;
  isSuperAdmin: boolean;
  /** `${module}:${action}` strings (scope resolved server-side per request). */
  permissions: string[];
  /** Full module/action/scope/fieldMode rows (role + position merged) — feeds field-level UI visibility. */
  permissionRules: PermissionInput[];
  /** Widest scope this user holds for `leave:approve` ('team' = reporting manager, 'all' = HR/Admin) — null if they can't approve leave at all. */
  leaveApprovalScope: 'own' | 'team' | 'department' | 'all' | null;
  avatarUrl?: string | null;
  employeeId?: string | null;
  departmentId?: string | null;
  positionId?: string | null;
  status: string;
  /** Active workspace context for this session. */
  workspaceId: string | null;
  /** All workspaces the user holds an ACTIVE membership in. */
  workspaces: WorkspaceSummary[];
  /** Enabled feature flags from the tenant (master DB) — gates module visibility in nav/routes. */
  features: string[];
  /** The package allows no more workspaces, so the app stops offering to create one. */
  workspaceLimitReached: boolean;
  /** Workspaces the package allows; null when the plan couldn't be read. */
  maxWorkspaces: number | null;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

export interface CreateUserRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  /** Role name (Role.name) or canonical alias (ADMIN/HR/MANAGER/EMPLOYEE). */
  role: string;
  departmentId?: string;
  managerId?: string;
  positionId?: string;
  jobTitle?: string;
  salary?: number;
  phone?: string;
}

// Pagination and filter query helpers
export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export interface FilterQuery {
  search?: string;
}
