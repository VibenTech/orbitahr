import { Router, type NextFunction, type Request, type Response } from 'express';
import { masterPrisma } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformAreaPermission } from '../middleware/requirePlatformPermission';
import { getTenantDb } from '@orbitahr/shared-middleware';
import { platformOk } from '../utils/platformJson';

const router = Router();
router.use(requirePlatformAuth, requirePlatformAreaPermission('dashboard'));

// GET /api/platform/metrics
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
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

    const tenants = await masterPrisma.tenant.findMany({
      where: { isActive: true },
      select: { slug: true, secretsPath: true },
    });

    let totalUsers = 0;
    await Promise.allSettled(
      tenants.map(async (t) => {
        if (!t.secretsPath) return;
        const db = await getTenantDb(t.slug, t.secretsPath);
        const count = await db.user.count({ where: { status: 'ACTIVE', deletedAt: null } });
        totalUsers += count;
      }),
    );

    platformOk(res, {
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
  } catch (err) {
    next(err);
  }
});

export default router;
