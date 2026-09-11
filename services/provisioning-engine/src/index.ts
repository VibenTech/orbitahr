import express from 'express';
import { timingSafeEqual } from 'crypto';
import rateLimit from 'express-rate-limit';
import { provisionTenant, deprovisionTenant } from './provision';

const app = express();
app.use(express.json({ limit: '1mb' }));

// Strict rate limiter on provisioning operations (20 requests per 15 min per IP)
const provisionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many provisioning requests from this IP, please try again later' },
});

const PROVISIONING_SECRET = process.env['PROVISIONING_SECRET'];
if (!PROVISIONING_SECRET || PROVISIONING_SECRET.length < 32) {
  console.error('[provisioning-engine] PROVISIONING_SECRET must be at least 32 characters. Refusing to start.');
  process.exit(1);
}

function verifySecret(req: express.Request, res: express.Response): boolean {
  const provided = req.headers['x-provisioning-secret'];
  if (typeof provided !== 'string') {
    res.status(401).json({ error: 'Invalid provisioning secret' });
    return false;
  }
  const a = Buffer.from(provided);
  const b = Buffer.from(PROVISIONING_SECRET!);
  const match = a.length === b.length && timingSafeEqual(a, b);
  if (!match) {
    res.status(401).json({ error: 'Invalid provisioning secret' });
    return false;
  }
  return true;
}

// ── POST /provision ─────────────────────────────────────
app.post('/provision', provisionLimiter, async (req, res) => {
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
app.post('/deprovision', provisionLimiter, async (req, res) => {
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
