import type { PrismaClient, UserRole, BiometricDevice } from '@prisma/tenant-client';
import type { TenantContext } from '@orbitahr/shared-types';

declare global {
  namespace Express {
    interface Request {
      /** Stable per-request id (see requestId middleware); echoed as X-Request-Id. */
      requestId?: string;
      user?: {
        userId: string;
        email: string;
        role: UserRole;
        roleId: string;
        departmentId?: string | null;
        permissions: string[];
        tenantSlug: string;
        isSuperAdmin: boolean;
      };
      db?: PrismaClient;
      tenant?: TenantContext;
      /** Populated by deviceAuth middleware on iClock routes. */
      device?: BiometricDevice;
    }
  }
}

export { };

