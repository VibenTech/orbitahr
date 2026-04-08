import { Router } from 'express';
import { masterPrisma } from '../index';

const router = Router();

// GET /api/public/tenant/lookup?slug=acme-corp
// Used by the login page to verify the workspace exists before submitting credentials
router.get('/lookup', async (req, res) => {
  const { slug } = req.query as { slug?: string };

  if (!slug) {
    res.status(400).json({ error: 'slug query param is required' });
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
    res.status(403).json({ error: 'This workspace has been suspended' });
    return;
  }

  // Return minimal info — enough for login page to greet the user
  res.json({ slug: tenant.slug, name: tenant.name, subdomain: tenant.subdomain });
});

export default router;
