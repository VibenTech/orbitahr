// ─────────────────────────────────────────────────────────
// SHARED TYPES — used across all services
// ─────────────────────────────────────────────────────────

/** Keep in sync with the master database PlanType enum. */
export type PlanType = 'FREE' | 'STARTER' | 'PROFESSIONAL' | 'GROWTH' | 'ENTERPRISE';

/**
 * How many workspaces each package allows. Enforced when one is created; a company
 * already over its number keeps every workspace it has.
 * Mirrored for the admin portal in apps/admin-web/lib/plans.ts.
 */
export const PLAN_WORKSPACE_LIMITS: Record<PlanType, number> = {
  FREE: 1,
  STARTER: 1,
  PROFESSIONAL: 2,
  GROWTH: 2,
  ENTERPRISE: 3,
};

export * from './rbacSeed';
export * from './currencySeed';
export * from './geoSeed';
export * from './emailTheme';

/** Canonical tenant-scoped role (UPPERCASE). Matches `UserRole` in `prisma-tenant` and tenant-api JWT payloads. */
export type UserRole = 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE' | 'GUEST';

/** Runtime list for validation / normalization (order matches Prisma enum). */
export const USER_ROLES = ['ADMIN', 'MANAGER', 'HR', 'EMPLOYEE', 'GUEST'] as const satisfies readonly UserRole[];

/** Narrowing guard for JWT/API role strings already normalized to uppercase ASCII. */
export function isUserRole(value: string): value is UserRole {
  return (USER_ROLES as readonly string[]).includes(value)
}

// Generic API response shapes — shared across all services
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

// Tenant context attached to every request in tenant-api
export interface TenantContext {
  slug: string;
  tenantId: string;
  name: string;
  logoUrl: string | null;
  dbName: string;
  secretsPath: string;
  plan: PlanType;
  features: string[];
  maxUsers: number;
  maxWorkspaces: number;
  isActive: boolean;
  trialEndsAt: Date | null;
}

/** Row-visibility scope as exposed to the UI/permission-input layer. */
export type RbacScope = 'own' | 'team' | 'department' | 'all';
/** Field-level visibility mode for a single module:action grant. */
export type RbacFieldMode = 'all' | 'include' | 'exclude';

/** One resolved module/action/scope/field grant — role + position merged,
 *  DENY-aware. Feeds server-side field filtering and the frontend's
 *  field-level visibility resolution (resolvePermissions() in rbac.ts). */
export interface DetailedPermission {
  module: string;
  action: string;
  scope: RbacScope;
  fields: { mode: RbacFieldMode; list: string[] };
}

// Authenticated tenant user attached to req.user (loaded fresh from the tenant
// DB by tenant-api's authenticateToken middleware — not decoded blindly from JWT)
export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  /** Role.name of the primary assigned role (e.g. "Super Admin"). */
  roleName?: string;
  roleId: string;
  employeeId?: string | null;
  departmentId?: string | null;
  /** Active workspace context — every tenant request is scoped to one workspace. */
  workspaceId?: string;
  permissions: string[];
  /** Full module/action/scope/field rows — used by fieldAccess.ts to filter
   *  responses and reject writes to non-editable fields server-side. */
  detailedPermissions?: DetailedPermission[];
  tenantSlug: string;
  isSuperAdmin?: boolean;
}

// JWT payload for platform super admins
export interface PlatformJwtPayload {
  adminId: string;
  email: string;
  role: 'SUPER_ADMIN';
}

// Augment Express Request with tenant context and DB client
declare global {
  namespace Express {
    interface Request {
      tenant?: TenantContext;
      // db is typed as any here; tenant-api imports PrismaClient directly for full types
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      db?: any;
      user?: JwtPayload;
      platformAdmin?: PlatformJwtPayload;
    }
  }
}
