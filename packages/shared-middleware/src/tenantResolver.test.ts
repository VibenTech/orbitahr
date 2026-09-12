import { describe, expect, it, mock } from 'bun:test';
import type { NextFunction, Request, Response } from 'express';
import { getTenantContext, initTenantResolver, invalidateTenantCache, resolveTenantMiddleware } from './tenantResolver';

const tenant = {
  id: 'tenant-acme',
  slug: 'acme',
  name: 'Acme',
  logoUrl: null,
  dbName: 'tenant_acme',
  secretsPath: '/run/secrets/tenants/acme.env',
  plan: 'GROWTH' as const,
  features: ['payroll'],
  maxUsers: 100,
  isActive: true,
  trialEndsAt: new Date('2026-10-01T00:00:00Z'),
};

function resources(overrides: Partial<typeof tenant> = {}) {
  const cache = new Map<string, string>();
  const redis = {
    get: mock(async (key: string) => cache.get(key) ?? null),
    set: mock(async (key: string, value: string) => { cache.set(key, value); return 'OK'; }),
    del: mock(async (key: string) => cache.delete(key)),
  };
  const prisma = {
    tenant: { findUnique: mock(async () => ({ ...tenant, ...overrides })) },
  };
  return { cache, redis, prisma };
}

function response() {
  const value = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) { value.statusCode = code; return value; },
    json(body: unknown) { value.body = body; return value; },
  };
  return value as unknown as Response & { statusCode: number; body: unknown };
}

describe.serial('tenant resolver isolation invariants', () => {
  it('accepts a valid slug, resolves it through the master DB, and caches the exact tenant prefix', async () => {
    const { cache, redis, prisma } = resources();
    initTenantResolver({ redisClient: redis, prismaClient: prisma });
    const context = await getTenantContext('acme');
    expect(context.tenantId).toBe('tenant-acme');
    expect(prisma.tenant.findUnique).toHaveBeenCalledWith({ where: { slug: 'acme' } });
    expect(cache.has('tenant:ctx:acme')).toBe(true);
  });

  it('rejects invalid slugs before any cache or database access', async () => {
    const { redis, prisma } = resources();
    initTenantResolver({ redisClient: redis, prismaClient: prisma });
    for (const slug of ['ACME', '../acme', 'ab', 'a'.repeat(64), 'acme.example']) {
      const req = { headers: { 'x-tenant-slug': slug } } as unknown as Request;
      const res = response();
      const next = mock(() => {});
      await resolveTenantMiddleware(req, res, next as NextFunction);
      expect(res.statusCode).toBe(400);
      expect(next).not.toHaveBeenCalled();
    }
    expect(redis.get).not.toHaveBeenCalled();
    expect(prisma.tenant.findUnique).not.toHaveBeenCalled();
  });

  it('does not trust a cached context for another slug or malformed inactive data', async () => {
    const { cache, redis, prisma } = resources();
    cache.set('tenant:ctx:acme', JSON.stringify({ ...tenant, slug: 'other' }));
    initTenantResolver({ redisClient: redis, prismaClient: prisma });
    expect((await getTenantContext('acme')).slug).toBe('acme');
    expect(redis.del).toHaveBeenCalledWith('tenant:ctx:acme');
    expect(prisma.tenant.findUnique).toHaveBeenCalledTimes(1);

    cache.set('tenant:ctx:acme', JSON.stringify({ ...tenant, isActive: false }));
    await getTenantContext('acme');
    expect(prisma.tenant.findUnique).toHaveBeenCalledTimes(2);
  });

  it('restores cached dates as Date objects and invalidates the precise slug key', async () => {
    const { cache, redis, prisma } = resources({ id: 'database-result' });
    cache.set('tenant:ctx:acme', JSON.stringify({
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
    }));
    initTenantResolver({ redisClient: redis, prismaClient: prisma });
    const context = await getTenantContext('acme');
    expect(context.trialEndsAt).toBeInstanceOf(Date);
    expect(context.tenantId).toBe('tenant-acme');
    await invalidateTenantCache('acme');
    expect(redis.del).toHaveBeenLastCalledWith('tenant:ctx:acme');
  });

  it('refuses suspended tenants from the authoritative master record', async () => {
    const { redis, prisma } = resources({ isActive: false });
    initTenantResolver({ redisClient: redis, prismaClient: prisma });
    await expect(getTenantContext('acme')).rejects.toMatchObject({ code: '403' });
    expect(redis.set).not.toHaveBeenCalled();
  });
});
