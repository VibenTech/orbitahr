import express from 'express';
import { provisionTenant, deprovisionTenant } from './provision';

const app = express();
app.use(express.json());

const PROVISIONING_SECRET = process.env['PROVISIONING_SECRET'];

function verifySecret(req: express.Request, res: express.Response): boolean {
  const secret = req.headers['x-provisioning-secret'];
  if (!PROVISIONING_SECRET || secret !== PROVISIONING_SECRET) {
    res.status(401).json({ error: 'Invalid provisioning secret' });
    return false;
  }
  return true;
}

// ── POST /provision ─────────────────────────────────────
app.post('/provision', async (req, res) => {
  if (!verifySecret(req, res)) return;

  const { slug, name, adminEmail, adminPassword, plan, features } = req.body as {
    slug: string;
    name: string;
    adminEmail: string;
    adminPassword: string;
    plan: 'FREE' | 'STARTER' | 'GROWTH' | 'ENTERPRISE';
    features: string[];
  };

  if (!slug || !name || !adminEmail || !adminPassword || !plan) {
    res.status(400).json({ error: 'Missing required fields: slug, name, adminEmail, adminPassword, plan' });
    return;
  }

  console.log(`[provision] Starting provisioning for slug: ${slug}`);
  const result = await provisionTenant({ slug, name, adminEmail, adminPassword, plan, features: features ?? [] });

  if (result.success) {
    console.log(`[provision] Success: ${slug} → ${result.subdomain}`);
    res.status(201).json(result);
  } else {
    console.error(`[provision] Failed: ${slug} — ${result.error}`);
    res.status(500).json(result);
  }
});

// ── POST /deprovision ────────────────────────────────────
app.post('/deprovision', async (req, res) => {
  if (!verifySecret(req, res)) return;

  const { slug } = req.body as { slug: string };
  if (!slug) {
    res.status(400).json({ error: 'Missing required field: slug' });
    return;
  }

  console.log(`[deprovision] Starting deprovisioning for slug: ${slug}`);
  const result = await deprovisionTenant({ slug });

  if (result.success) {
    console.log(`[deprovision] Success: ${slug}`);
    res.json(result);
  } else {
    console.error(`[deprovision] Failed: ${slug} — ${result.error}`);
    res.status(500).json(result);
  }
});

// ── GET /health ──────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const PORT = process.env['PORT'] ?? 5000;
app.listen(PORT, () => {
  console.log(`[provisioning-engine] Running on port ${PORT}`);
});

export default app;
