import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/tenant-client';
import type { Request, Response, NextFunction } from 'express';

// In-memory Prisma client pool: slug → PrismaClient
const clientPool = new Map<string, PrismaClient>();

/**
 * Read DATABASE_URL from the tenant secrets file at:
 *   /run/secrets/tenants/{slug}.env
 */
function readTenantDatabaseUrl(secretsPath: string): string {
  const content = fs.readFileSync(secretsPath, 'utf-8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('DATABASE_URL=')) {
      return trimmed.slice('DATABASE_URL='.length);
    }
  }
  throw new Error(`DATABASE_URL not found in secrets file: ${secretsPath}`);
}

/**
 * Get or create a PrismaClient for a given tenant slug.
 * Clients are cached in-memory for the lifetime of the process.
 */
export async function getTenantDb(
  slug: string,
  secretsPath: string,
): Promise<PrismaClient> {
  const cached = clientPool.get(slug);
  if (cached) return cached;

  const databaseUrl = readTenantDatabaseUrl(secretsPath);
  const client = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
  });

  await client.$connect();
  clientPool.set(slug, client);
  return client;
}

/**
 * Disconnect and remove a tenant Prisma client from the pool.
 * Called when a tenant is suspended or deprovisioned.
 */
export async function disconnectTenantDb(slug: string): Promise<void> {
  const client = clientPool.get(slug);
  if (client) {
    await client.$disconnect();
    clientPool.delete(slug);
  }
}

/**
 * Express middleware — resolves the tenant Prisma client and attaches
 * it to req.db. Must run AFTER resolveTenantMiddleware (req.tenant must exist).
 */
export async function getTenantDbMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.tenant) {
    res.status(500).json({ error: 'Tenant context not resolved before DB middleware' });
    return;
  }

  try {
    req.db = await getTenantDb(req.tenant.slug, req.tenant.secretsPath);
    next();
  } catch (err) {
    next(err);
  }
}
