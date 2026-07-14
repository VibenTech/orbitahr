import type { PrismaClient, BiometricDevice } from '@prisma/tenant-client';
import type { TenantContext, JwtPayload } from '@orbitahr/shared-types';

declare global {
  namespace Express {
    interface Request {
      /** Stable per-request id (see requestId middleware); echoed as X-Request-Id. */
      requestId?: string;
      /** Set by authenticateToken — reloaded from the tenant DB on every request. */
      user?: JwtPayload;
      db?: PrismaClient;
      tenant?: TenantContext;
      /** Populated by deviceAuth middleware on iClock routes. */
      device?: BiometricDevice;
    }
  }
}

export { };
