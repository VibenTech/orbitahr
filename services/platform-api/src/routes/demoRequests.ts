import { Router, type NextFunction, type Request, type Response } from 'express';
import axios from 'axios';
import { masterPrisma } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';

const router = Router();
router.use(requirePlatformAuth);

// GET /api/platform/demo-requests
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status, page = '1', limit = '20' } = req.query as Record<string, string>;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [items, total] = await Promise.all([
      masterPrisma.demoRequest.findMany({
        where: status ? { status: status as never } : undefined,
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit),
      }),
      masterPrisma.demoRequest.count({
        where: status ? { status: status as never } : undefined,
      }),
    ]);

    res.json({ data: items, pagination: { page: parseInt(page), limit: parseInt(limit), total } });
  } catch (err) {
    next(err);
  }
});

// GET /api/platform/demo-requests/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const item = await masterPrisma.demoRequest.findUnique({ where: { id: req.params['id'] } });
    if (!item) { res.status(404).json({ error: 'Not found' }); return; }
    res.json(item);
  } catch (err) {
    next(err);
  }
});

// PUT /api/platform/demo-requests/:id
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status, notes } = req.body as { status?: string; notes?: string };
    const updated = await masterPrisma.demoRequest.update({
      where: { id: req.params['id'] },
      data: { ...(status && { status: status as never }), ...(notes !== undefined && { notes }) },
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/demo-requests/:id/convert
router.post('/:id/convert', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug, plan, features, adminPassword } = req.body as {
      slug: string; plan: string; features: string[]; adminPassword: string;
    };

    const demoReq = await masterPrisma.demoRequest.findUnique({ where: { id: req.params['id'] } });
    if (!demoReq) { res.status(404).json({ error: 'Demo request not found' }); return; }

    const provisionUrl = `${process.env['PROVISIONING_URL']}/provision`;
    const result = await axios.post(provisionUrl, {
      slug, name: demoReq.companyName, adminEmail: demoReq.email,
      adminPassword, plan, features: features ?? [],
    }, {
      headers: { 'x-provisioning-secret': process.env['PROVISIONING_SECRET'] },
    });

    if (!result.data.success) {
      res.status(500).json({ error: result.data.error });
      return;
    }

    await masterPrisma.demoRequest.update({
      where: { id: demoReq.id },
      data: { status: 'CONVERTED', convertedTenantId: result.data.tenantId },
    });

    res.json(result.data);
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status ?? 500;
      const message = err.response?.data?.error ?? err.response?.data?.message ?? err.message;
      res.status(status).json({ error: message });
      return;
    }
    next(err);
  }
});

export default router;
