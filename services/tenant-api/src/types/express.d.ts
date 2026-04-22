import type { PrismaClient, UserRole } from '@prisma/tenant-client';
import type { TenantContext } from '@worksyncpro/shared-types';

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
        role: UserRole;
        tenantSlug: string;
      };
      db?: PrismaClient;
      tenant?: TenantContext;
    }
  }
}

export { };

