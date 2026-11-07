import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { masterPrisma } from '../index';

const router = Router();

const lookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many lookup requests. Please try again later.' },
});

// GET /api/public/tenant/lookup?slug=acme-corp
// Used by the login page to verify the workspace exists before submitting credentials
router.get('/lookup', lookupLimiter, async (req, res) => {
  const { slug } = req.query as { slug?: string };

  if (!slug || !/^[a-z0-9-]{3,63}$/.test(slug)) {
    res.status(400).json({ error: 'Valid workspace slug is required' });
    return;
  }

  const tenant = await masterPrisma.tenant.findUnique({
    where: { slug },
    select: { slug: true, name: true, subdomain: true, isActive: true },
  });

  if (!tenant) {
    res.status(404).json({ error: 'Workspace not found' });
    return;
  }

  if (!tenant.isActive) {
    res.status(403).json({ success: false, code: 'TENANT_SUSPENDED', message: 'Your workspace has been suspended. Please contact your administrator to reactivate it.' });
    return;
  }

  res.json({ slug: tenant.slug, name: tenant.name, subdomain: tenant.subdomain });
});

export default router;
