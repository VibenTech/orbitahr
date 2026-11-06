import { Router } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import type { Request, Response } from 'express';
import { masterPrisma } from '../lib/masterPrisma';
import { invalidateTenantCache } from '@orbitahr/shared-middleware';
import { logApiError } from '../lib/logger';

const router = Router();

// GET /api/tenant/features
// Returns the feature flags enabled for this tenant.
// req.tenant is populated by resolveTenantMiddleware (runs before all /api routes).
router.get('/features', authenticateToken, (req: Request, res: Response) => {
  const features: string[] = req.tenant?.features ?? [];
  res.json({ success: true, data: { features } });
});

// GET /api/tenant/settings
// Returns the company settings (name and logoUrl) for this tenant.
router.get('/settings', authenticateToken, (req: Request, res: Response) => {
  if (!req.tenant) {
    res.status(404).json({ success: false, message: 'Tenant context not found' });
    return;
  }
  res.json({
    success: true,
    data: {
      name: req.tenant.name,
      logoUrl: req.tenant.logoUrl,
    },
  });
});

// PUT /api/tenant/settings
// Updates company settings (name and logoUrl) in the master database.
router.put('/settings', authenticateToken, requirePermission('settings:edit'), async (req: Request, res: Response) => {
  try {
    if (!req.tenant?.slug) {
      res.status(404).json({ success: false, message: 'Tenant context not found' });
      return;
    }
    const { name, logoUrl } = req.body;
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ success: false, message: 'Company name is required' });
      return;
    }

    // Update in Master DB
    await masterPrisma.tenant.update({
      where: { slug: req.tenant.slug },
      data: {
        name: name.trim(),
        logoUrl: logoUrl !== undefined ? (logoUrl ? String(logoUrl).trim() : null) : undefined,
      },
    });

    // Invalidate Redis/middleware cache
    await invalidateTenantCache(req.tenant.slug);

    res.json({
      success: true,
      message: 'Company settings updated successfully',
      data: {
        name: name.trim(),
        logoUrl: logoUrl || null,
      },
    });
  } catch (error) {
    // Don't leak the raw error text to the client (the global handler scrubs
    // 5xx detail; this route hand-rolls its response so it must too).
    logApiError(req, 'tenant-context.PUT_settings', error);
    res.status(500).json({ success: false, message: 'Failed to update company settings' });
  }
});

export default router;
