import type { PrismaClient } from '@prisma/tenant-client';
import type { TenantContext } from '@worksyncpro/shared-types';
import type { JWTPayload } from './index';

declare global {
  namespace Express {
    interface Request {
      /** Stable per-request id (see requestId middleware); echoed as X-Request-Id. */
      requestId?: string;
      user?: JWTPayload;
      db?: PrismaClient;
      tenant?: TenantContext;
    }
  }
}

export { };

