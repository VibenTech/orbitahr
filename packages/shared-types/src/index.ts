// ─────────────────────────────────────────────────────────
// SHARED TYPES — used across all services
// ─────────────────────────────────────────────────────────

export type PlanType = 'FREE' | 'STARTER' | 'GROWTH' | 'ENTERPRISE';

export * from './rbacSeed';
export * from './currencySeed';
export * from './geoSeed';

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
  isActive: boolean;
  trialEndsAt: Date | null;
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
