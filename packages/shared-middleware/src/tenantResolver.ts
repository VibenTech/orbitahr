import type { Request, Response, NextFunction } from 'express';
import type { TenantContext } from '@orbitahr/shared-types';

// Redis client type (ioredis) — imported at runtime to avoid hard dependency
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let redis: any = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let masterPrisma: any = null;

const CACHE_TTL_SECONDS = 120; // keep cache short vs admin suspend/update latency

/**
 * Initialize the resolver with shared resources.
 * Call once at service startup.
 */
export function initTenantResolver(options: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  redisClient: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  prismaClient: any;
}) {
  redis = options.redisClient;
  masterPrisma = options.prismaClient;
}

/**
 * Fetch tenant context by slug.
 * Checks Redis cache first (key: tenant:ctx:{slug}), then master DB.
 * Throws on not found or suspended tenant.
 */
export async function getTenantContext(slug: string): Promise<TenantContext> {
  const cacheKey = `tenant:ctx:${slug}`;

  // Try cache
  if (redis) {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached) as TenantContext;
    }
  }

  // Fetch from master DB
  const tenant = await masterPrisma.tenant.findUnique({ where: { slug } });

  if (!tenant) {
    const err = new Error(`Tenant not found: ${slug}`);
    (err as NodeJS.ErrnoException).code = '404';
    throw err;
  }

  if (!tenant.isActive) {
    const err = new Error('Tenant is suspended');
    (err as NodeJS.ErrnoException).code = '403';
    throw err;
  }

  const ctx: TenantContext = {
    slug: tenant.slug,
    tenantId: tenant.id,
    name: tenant.name,
    logoUrl: tenant.logoUrl,
    dbName: tenant.dbName,
    secretsPath: tenant.secretsPath,
    plan: tenant.plan,
    features: tenant.features,
    maxUsers: tenant.maxUsers,
    isActive: tenant.isActive,
    trialEndsAt: tenant.trialEndsAt,
  };

  // Cache result
  if (redis) {
    await redis.set(cacheKey, JSON.stringify(ctx), 'EX', CACHE_TTL_SECONDS);
  }

  return ctx;
}

/**
 * Invalidate cached tenant context (call on tenant update/suspend).
 */
export async function invalidateTenantCache(slug: string): Promise<void> {
  if (redis) {
    await redis.del(`tenant:ctx:${slug}`);
  }
}

/**
 * Express middleware — reads X-Tenant-Slug header (set by Caddy from subdomain),
 * resolves TenantContext, attaches to req.tenant.
 * Applied to ALL tenant-api routes.
 */
export async function resolveTenantMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  let slug = req.headers['x-tenant-slug'] as string | undefined;

  // Fallback: extract slug from Host header if X-Tenant-Slug is missing
  if (!slug) {
    const host = req.headers.host || '';
    const parts = host.split('.');
    
    // Pattern: api.[slug].orbitahr.app or [slug].orbitahr.app
    if (parts.length >= 3) {
      if (parts[0] === 'api') {
        slug = parts[1];
      } else {
        slug = parts[0];
      }
    }
  }

  if (!slug) {
    res.status(400).json({ error: 'Missing X-Tenant-Slug header and could not extract slug from host' });
    return;
  }

  if (!slug || !/^[a-z0-9-]{3,63}$/.test(slug)) {
    res.status(400).json({ success: false, message: 'Invalid workspace identifier' });
    return;
  }

  try {
    req.tenant = await getTenantContext(slug);
    next();
  } catch (err) {
    const error = err as NodeJS.ErrnoException;
    if (error.code === '404') {
      res.status(404).json({ error: 'Workspace not found' });
    } else if (error.code === '403') {
      res.status(403).json({ error: 'This workspace has been suspended' });
    } else {
      next(err);
    }
  }
}
