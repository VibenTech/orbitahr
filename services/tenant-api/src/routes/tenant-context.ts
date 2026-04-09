import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import type { Request, Response } from 'express';

const router = Router();

// GET /api/tenant/features
// Returns the feature flags enabled for this tenant.
// req.tenant is populated by resolveTenantMiddleware (runs before all /api routes).
router.get('/features', authenticateToken, (req: Request, res: Response) => {
  const features: string[] = req.tenant?.features ?? [];
  res.json({ success: true, data: { features } });
});

export default router;
