import type { Request } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';

/**
 * Get the tenant-scoped Prisma client from a request.
 * Throws if the tenant middleware hasn't run yet.
 */
export function getDb(req: Request): PrismaClient {
  if (!req.db) {
    throw new Error('[getDb] Tenant DB not initialized — getTenantDbMiddleware must run first');
  }
  return req.db as PrismaClient;
}

export function getTenantSlug(req: Request): string {
  return req.tenant?.slug ?? '';
}
