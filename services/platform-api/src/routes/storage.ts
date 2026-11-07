import { Router, type Request, type Response, type NextFunction } from 'express';
import { Prisma } from '@prisma/master-client';
import { masterPrisma } from '../db';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformAreaPermission } from '../middleware/requirePlatformPermission';
import { cmsMediaStorage } from '../services/cmsMediaStorage';
import { platformFail, platformOk } from '../utils/platformJson';

const router = Router();
router.use(requirePlatformAuth, requirePlatformAreaPermission('storage'));
const bytes = (value: unknown): bigint | null => {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  try { const parsed = BigInt(value); return parsed >= 0n ? parsed : null; } catch { return null; }
};

async function auditTenantMediaAccess(req: Request, tenantId: string, action: string, details: Record<string, unknown>): Promise<void> {
  const actorAdminId = req.platformAdmin?.adminId;
  if (!actorAdminId) throw new Error('Authenticated platform admin identity is missing');
  await masterPrisma.platformAccessEvent.create({
    data: { actorAdminId, target: `tenant:${tenantId}`, action, details: details as Prisma.InputJsonValue },
  });
}

router.get('/website-media', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
    const assets = await masterPrisma.cmsMediaAsset.findMany({
      where: q ? { OR: [{ filename: { contains: q, mode: 'insensitive' } }, { altText: { contains: q, mode: 'insensitive' } }] } : undefined,
      orderBy: { createdAt: 'desc' }, take: 200,
      select: { id: true, filename: true, mimeType: true, sizeBytes: true, width: true, height: true, altText: true, createdAt: true },
    });
    platformOk(res, assets.map((asset) => ({ ...asset, url: `/api/public/content/media/${asset.id}`, previewUrl: `/api/platform/storage/website-media/${asset.id}/file` })));
  } catch (error) { next(error); }
});

router.get('/website-media/:id/file', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const asset = await masterPrisma.cmsMediaAsset.findUnique({ where: { id: String(req.params['id']) }, select: { storageKey: true, data: true, mimeType: true } });
    if (!asset) return platformFail(res, 404, 'Website media not found');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', asset.mimeType);
    if (asset.storageKey) (await cmsMediaStorage.get(asset.storageKey)).pipe(res);
    else if (asset.data) res.send(Buffer.from(asset.data));
    else platformFail(res, 404, 'Website media file is missing');
  } catch (error) { next(error); }
});

router.get('/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [plans, tenants, websiteMedia, media] = await Promise.all([
      masterPrisma.tenantStoragePolicy.findMany({ orderBy: { plan: 'asc' } }),
      masterPrisma.tenant.findMany({ where: { deletedAt: null }, select: { id: true, slug: true, name: true, plan: true, storageUsage: true }, orderBy: { name: 'asc' } }),
      masterPrisma.cmsMediaAsset.aggregate({ _sum: { sizeBytes: true }, _count: { _all: true } }),
      cmsMediaStorage.listTenantObjects().catch(() => null),
    ]);
    const usageBySlug = new Map<string, { usedBytes: bigint; objectCount: number }>();
    if (media) for (const item of media) {
      const slug = item.objectKey.split('/')[1];
      if (!slug) continue;
      const usage = usageBySlug.get(slug) ?? { usedBytes: 0n, objectCount: 0 };
      usage.usedBytes += BigInt(item.sizeBytes);
      usage.objectCount += 1;
      usageBySlug.set(slug, usage);
    }
    const result = tenants.map((tenant) => {
      const usage = usageBySlug.get(tenant.slug);
      const liveBytes = media ? usage?.usedBytes ?? 0n : tenant.storageUsage?.usedBytes ?? 0n;
      const policy = plans.find((item) => item.plan === tenant.plan);
      const limit = tenant.storageUsage?.overrideLimitBytes ?? policy?.limitBytes ?? null;
      return {
        id: tenant.id, slug: tenant.slug, name: tenant.name, plan: tenant.plan,
        usedBytes: liveBytes.toString(), limitBytes: limit?.toString() ?? null,
        overrideLimitBytes: tenant.storageUsage?.overrideLimitBytes?.toString() ?? null,
        objectCount: media ? usage?.objectCount ?? 0 : tenant.storageUsage?.objectCount ?? 0,
        inventorySource: media ? 'minio' : 'ledger', reconciledAt: tenant.storageUsage?.reconciledAt ?? null,
      };
    });
    platformOk(res, {
      plans: plans.map((item) => ({ plan: item.plan, limitBytes: item.limitBytes?.toString() ?? null })),
      tenants: result,
      tenantMediaAvailable: media !== null,
      websiteMedia: { assetCount: websiteMedia._count._all, usedBytes: String(websiteMedia._sum.sizeBytes ?? 0) },
    });
  } catch (error) { next(error); }
});

router.get('/tenants/:tenantId/objects', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: String(req.params['tenantId']) }, select: { id: true, slug: true, name: true } });
    if (!tenant) { platformFail(res, 404, 'Tenant not found'); return; }
    const objects = await cmsMediaStorage.listTenantObjects(`tenants/${tenant.slug}/`);
    const tenantObjects = objects.filter((item) => item.objectKey.startsWith(`tenants/${tenant.slug}/`)).map((item) => ({
      objectKey: item.objectKey,
      category: item.objectKey.split('/')[2] ?? 'other',
      filename: item.objectKey.split('/').at(-1) ?? item.objectKey,
      sizeBytes: item.sizeBytes,
      lastModified: item.lastModified,
    })).sort((a, b) => (b.lastModified?.getTime() ?? 0) - (a.lastModified?.getTime() ?? 0));
    await auditTenantMediaAccess(req, tenant.id, 'tenant_storage.media.listed', { objectCount: tenantObjects.length });
    platformOk(res, { tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug }, objects: tenantObjects, readOnly: true });
  } catch (error) { next(error); }
});

router.get('/tenants/:tenantId/object-file', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: String(req.params['tenantId']) }, select: { slug: true } });
    const key = typeof req.query['key'] === 'string' ? req.query['key'] : '';
    if (!tenant || !key.startsWith(`tenants/${tenant.slug}/`)) { platformFail(res, 404, 'Tenant media not found'); return; }
    const object = await cmsMediaStorage.getTenantObject(key);
    await auditTenantMediaAccess(req, String(req.params['tenantId']), 'tenant_storage.media.viewed', { objectKey: key, sizeBytes: object.size });
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `inline; filename="${key.split('/').at(-1)?.replace(/["\\\r\n]/g, '_') ?? 'tenant-file'}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', object.mimeType);
    res.setHeader('Content-Length', String(object.size));
    object.stream.on('error', (error) => { if (res.headersSent) res.destroy(error); else next(error); });
    object.stream.pipe(res);
  } catch (error) { next(error); }
});

router.put('/limits/:plan', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const plan = String(req.params['plan']).toUpperCase();
    const validPlans = ['FREE', 'STARTER', 'PROFESSIONAL', 'GROWTH', 'ENTERPRISE'];
    if (!validPlans.includes(plan)) { platformFail(res, 400, 'Unknown plan'); return; }
    const limitBytes = bytes(req.body?.limitBytes);
    if (req.body?.limitBytes !== null && req.body?.limitBytes !== undefined && limitBytes === null) { platformFail(res, 400, 'Storage limit must be a non-negative integer number of bytes or null'); return; }
    const policy = await masterPrisma.tenantStoragePolicy.upsert({ where: { plan: plan as never }, create: { plan: plan as never, limitBytes }, update: { limitBytes } });
    platformOk(res, { plan: policy.plan, limitBytes: policy.limitBytes?.toString() ?? null });
  } catch (error) { next(error); }
});

router.put('/tenants/:tenantId/limit', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenantId = String(req.params['tenantId']);
    if (!await masterPrisma.tenant.findUnique({ where: { id: tenantId }, select: { id: true } })) { platformFail(res, 404, 'Tenant not found'); return; }
    const limitBytes = bytes(req.body?.limitBytes);
    if (req.body?.limitBytes !== null && req.body?.limitBytes !== undefined && limitBytes === null) { platformFail(res, 400, 'Storage limit must be a non-negative integer number of bytes or null'); return; }
    const usage = await masterPrisma.tenantStorageUsage.upsert({ where: { tenantId }, create: { tenantId, overrideLimitBytes: limitBytes }, update: { overrideLimitBytes: limitBytes } });
    platformOk(res, { tenantId, limitBytes: usage.overrideLimitBytes?.toString() ?? null });
  } catch (error) { next(error); }
});

export default router;
