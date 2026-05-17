import type { PrismaClient, UserRole } from '@prisma/tenant-client';
import type { TenantContext } from '@worksyncpro/shared-types';

declare global {
  namespace Express {
    interface Request {
      /** Stable per-request id (see requestId middleware); echoed as X-Request-Id. */
      requestId?: string;
      user?: {
        userId: string;
        email: string;
        role: UserRole;
        tenantSlug: string;
        departmentId?: string | null;
      };
      db?: PrismaClient;
      tenant?: TenantContext;
    }
  }
}

export { };

