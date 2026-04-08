import { Router } from 'express';
import { masterPrisma } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { getTenantDb } from '@worksyncpro/shared-middleware';

const router = Router();
router.use(requirePlatformAuth);

// GET /api/platform/metrics
router.get('/', async (_req, res) => {
  const [totalTenants, activeTenants, trialTenants, demoRequests] = await Promise.all([
    masterPrisma.tenant.count(),
    masterPrisma.tenant.count({ where: { isActive: true } }),
    masterPrisma.tenant.count({
      where: { isActive: true, trialEndsAt: { gt: new Date() } },
    }),
    masterPrisma.demoRequest.count({ where: { status: 'NEW' } }),
  ]);

  const planBreakdown = await masterPrisma.tenant.groupBy({
    by: ['plan'],
    _count: { id: true },
  });

  // Sum active users across all tenant DBs
  const tenants = await masterPrisma.tenant.findMany({
    where: { isActive: true },
    select: { slug: true, secretsPath: true },
  });

  let totalUsers = 0;
  await Promise.allSettled(
    tenants.map(async (t) => {
      const db = await getTenantDb(t.slug, t.secretsPath);
      const count = await db.user.count({ where: { isActive: true } });
      totalUsers += count;
    }),
  );

  res.json({
    tenants: {
      total: totalTenants,
      active: activeTenants,
      trial: trialTenants,
      suspended: totalTenants - activeTenants,
    },
    planBreakdown: planBreakdown.map((p) => ({ plan: p.plan, count: p._count.id })),
    users: { total: totalUsers },
    demoRequests: { pending: demoRequests },
  });
});

export default router;
