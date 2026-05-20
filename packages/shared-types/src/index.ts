// ─────────────────────────────────────────────────────────
// SHARED TYPES — used across all services
// ─────────────────────────────────────────────────────────

export type PlanType = 'FREE' | 'STARTER' | 'GROWTH' | 'ENTERPRISE';

export type UserRole = 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';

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
  dbName: string;
  secretsPath: string;
  plan: PlanType;
  features: string[];
  maxUsers: number;
  isActive: boolean;
  trialEndsAt: Date | null;
}

// JWT payload for authenticated tenant users
export interface JwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  roleId: string;
  departmentId?: string | null;
  permissions: string[];
  tenantSlug: string;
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
