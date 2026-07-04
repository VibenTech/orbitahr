import fs from 'fs';
import { PrismaClient } from '@prisma/tenant-client';
import type { Request, Response, NextFunction } from 'express';

// Maximum number of tenant PrismaClient instances to keep alive at once.
// When the pool exceeds this limit the oldest entry is evicted and disconnected.
const MAX_CLIENTS = 50;

// LRU pool implemented with insertion-order Map semantics.
// Map iteration order reflects insertion order; the first key is always
// the least-recently-used entry.  On every cache hit the entry is deleted
// and re-inserted so it moves to the "most-recently-used" tail position.
const clientPool = new Map<string, PrismaClient>();

function lruEvictIfNeeded(): void {
  if (clientPool.size <= MAX_CLIENTS) return;
  // The first key in iteration order is the oldest (least-recently-used).
  const oldestKey = clientPool.keys().next().value as string;
  const oldestClient = clientPool.get(oldestKey)!;
  clientPool.delete(oldestKey);
  oldestClient.$disconnect().catch(console.error);
}

/**
 * Missing secrets-file fallback is **local only** and never runs in production.
 *
 * - `NODE_ENV === 'production'` → never use env URL fallback (always require file).
 * - `development` / `test` → allow fallback when TENANT_DEV_DATABASE_URL or
 *   TENANT_DATABASE_URL is set and the secrets file is missing (ENOENT).
 * - Any other NODE_ENV (e.g. unset, staging): only if ORBITAHR_LOCAL_TENANT_DB_FALLBACK=1.
 */
function allowMissingTenantSecretsFileFallback(): boolean {
  const nodeEnv = process.env['NODE_ENV'];
  if (nodeEnv === 'production') return false;
  if (nodeEnv === 'development' || nodeEnv === 'test') return true;
  return process.env['ORBITAHR_LOCAL_TENANT_DB_FALLBACK'] === '1';
}

/**
 * Read DATABASE_URL from the tenant secrets file at:
 *   /run/secrets/tenants/{slug}.env (or SECRETS_DIR in dev)
 */
function readTenantDatabaseUrl(secretsPath: string): string {
  let content: string;
  try {
    content = fs.readFileSync(secretsPath, 'utf-8');
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    const fallback =
      process.env['TENANT_DEV_DATABASE_URL']?.trim() ||
      process.env['TENANT_DATABASE_URL']?.trim();
    if (
      code === 'ENOENT' &&
      fallback &&
      allowMissingTenantSecretsFileFallback()
    ) {
      const src = process.env['TENANT_DEV_DATABASE_URL']?.trim()
        ? 'TENANT_DEV_DATABASE_URL'
        : 'TENANT_DATABASE_URL';
      console.warn(
        `[tenantDb] Missing secrets file (${secretsPath}); using ${src} (local dev fallback only)`,
      );
      return fallback;
    }
    throw err;
  }
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('DATABASE_URL=')) {
      return trimmed.slice('DATABASE_URL='.length);
    }
  }
  throw new Error(`DATABASE_URL not found in secrets file: ${secretsPath}`);
}

async function ensureAdminPermissions(db: PrismaClient): Promise<void> {
  try {
    const rolesToCreate = [
      { name: 'ADMIN', label: 'Admin', isSuperAdmin: true, isSystem: true },
      { name: 'HR', label: 'HR', isSuperAdmin: false, isSystem: true },
      { name: 'MANAGER', label: 'Manager', isSuperAdmin: false, isSystem: true },
      { name: 'EMPLOYEE', label: 'Employee', isSuperAdmin: false, isSystem: true },
      { name: 'GUEST', label: 'Guest', isSuperAdmin: false, isSystem: true },
    ];

    for (const r of rolesToCreate) {
      await db.role.upsert({
        where: { name: r.name },
        update: { isSuperAdmin: r.isSuperAdmin, isSystem: r.isSystem },
        create: { name: r.name, label: r.label, isSuperAdmin: r.isSuperAdmin, isSystem: r.isSystem },
      });
    }

    const adminRole = await db.role.findUnique({ where: { name: 'ADMIN' } });
    if (!adminRole) return;

    const allPermissions = await db.permission.findMany({ select: { id: true } });
    if (allPermissions.length > 0) {
      await db.rolePermission.createMany({
        data: allPermissions.map((p) => ({
          roleId: adminRole.id,
          permissionId: p.id,
        })),
        skipDuplicates: true,
      });
    }
  } catch (error) {
    console.error('[tenantDb] Failed to auto-provision ADMIN permissions:', error);
  }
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
  if (cached) {
    // Promote to MRU position so frequently-used tenants are not evicted.
    clientPool.delete(slug);
    clientPool.set(slug, cached);
    return cached;
  }

  const databaseUrl = readTenantDatabaseUrl(secretsPath);
  const client = new PrismaClient({
    datasources: { db: { url: databaseUrl } },
  });

  await client.$connect();
  await ensureAdminPermissions(client);
  clientPool.set(slug, client);
  lruEvictIfNeeded();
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
