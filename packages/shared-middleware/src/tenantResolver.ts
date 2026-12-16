import type { Request, Response, NextFunction } from 'express';
import { PLAN_WORKSPACE_LIMITS, type TenantContext } from '@orbitahr/shared-types';

type RedisClient = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: 'EX', ttlSeconds: number): Promise<unknown>;
  del(key: string): Promise<unknown>;
};

type MasterPrismaClient = {
  tenant: {
    findUnique(args: { where: { slug: string } }): Promise<{
      id: string;
      slug: string;
      name: string;
      logoUrl: string | null;
      dbName: string | null;
      secretsPath: string | null;
      plan: TenantContext['plan'];
      features: string[];
      maxUsers: number;
      isActive: boolean;
      trialEndsAt: Date | null;
    } | null>;
  };
};

let redis: RedisClient | null = null;
let masterPrisma: MasterPrismaClient | null = null;

const CACHE_TTL_SECONDS = 120; // keep cache short vs admin suspend/update latency
const TENANT_PLANS = new Set<TenantContext['plan']>([
  'FREE', 'STARTER', 'PROFESSIONAL', 'GROWTH', 'ENTERPRISE',
]);

/**
 * Initialize the resolver with shared resources.
 * Call once at service startup.
 */
export function initTenantResolver(options: {
  redisClient?: RedisClient;
  prismaClient: MasterPrismaClient;
}) {
  redis = options.redisClient ?? null;
  masterPrisma = options.prismaClient;
}

function parseTenantContext(value: unknown): TenantContext | null {
  if (!value || typeof value !== 'object') return null;
  const context = value as Partial<TenantContext>;
  if (!(
    typeof context.slug === 'string' &&
    typeof context.tenantId === 'string' &&
    typeof context.name === 'string' &&
    typeof context.dbName === 'string' &&
    typeof context.secretsPath === 'string' &&
    typeof context.plan === 'string' && TENANT_PLANS.has(context.plan as TenantContext['plan']) &&
    Array.isArray(context.features) && context.features.every((feature) => typeof feature === 'string') &&
    typeof context.maxUsers === 'number' &&
    context.isActive === true
  )) return null;

  const trialEndsAt = context.trialEndsAt == null ? null : new Date(context.trialEndsAt);
  if (trialEndsAt && Number.isNaN(trialEndsAt.getTime())) return null;
  // From the plan, not the cache, so a changed limit applies at once.
  return { ...context, maxWorkspaces: PLAN_WORKSPACE_LIMITS[context.plan], trialEndsAt } as TenantContext;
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
      try {
        const parsed = parseTenantContext(JSON.parse(cached));
        if (parsed?.slug === slug) return parsed;
      } catch {
        // Treat malformed cache data as a miss and replace it from the master DB.
      }
      await redis.del(cacheKey);
    }
  }

  // Fetch from master DB
  if (!masterPrisma) throw new Error('Tenant resolver has not been initialized');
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

  if (!tenant.dbName || !tenant.secretsPath) {
    throw new Error(`Tenant database configuration is incomplete: ${slug}`);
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
    maxWorkspaces: PLAN_WORKSPACE_LIMITS[tenant.plan],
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
      res.status(404).json({ success: false, code: 'TENANT_NOT_FOUND', message: 'Workspace not found. Check the workspace address and try again.' });
    } else if (error.code === '403') {
      res.status(403).json({ success: false, code: 'TENANT_SUSPENDED', message: 'Your workspace has been suspended. Please contact your administrator to reactivate it.' });
    } else {
      next(err);
    }
  }
}
