import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { PrismaClient } from '@prisma/master-client';
import Redis from 'ioredis';
import { initTenantResolver } from '@orbitahr/shared-middleware';
import { bootstrapPlatformAdmin } from './bootstrap';
import authRoutes from './routes/auth';
import demoRequestRoutes from './routes/demoRequests';
import tenantRoutes from './routes/tenants';
import adminRoutes from './routes/admins';
import metricsRoutes from './routes/metrics';
import publicDemoRoutes from './routes/publicDemo';
import publicTenantLookupRoutes from './routes/publicTenantLookup';
import publicContactRoutes from './routes/publicContact';
import settingsRoutes from './routes/settings';
import marketingRoutes from './routes/marketing';
import { adminCmsRoutes, publicCmsRoutes } from './routes/cms';

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      const raw = process.env['PLATFORM_CORS_ORIGINS'];
      const allowed = raw?.split(',').map((s) => s.trim()).filter(Boolean) ?? [];
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowed.length === 0) {
        if (process.env['NODE_ENV'] === 'production') {
          callback(new Error('Not allowed by CORS'));
          return;
        }
        // In development, allow localhost origins and configured platform web URL
        const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
        callback(null, isLocal);
        return;
      }
      callback(null, allowed.includes(origin));
    },
  }),
);
// Allow the dedicated CMS media upload endpoint to receive bounded inline images.
app.use('/api/platform/cms/media', express.json({ limit: '12mb' }));
app.use(express.json({ limit: '1mb' }));
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  next();
});

export const masterPrisma = new PrismaClient({
  datasources: { db: { url: process.env['MASTER_DATABASE_URL'] } },
});

export const redis = process.env['REDIS_URL'] ? new Redis(process.env['REDIS_URL']) : null;
if (redis) {
  redis.on('error', (err) => console.error('[Redis] connection error:', err.message));
}
initTenantResolver({ redisClient: redis ?? undefined, prismaClient: masterPrisma });

// Platform admin routes (authenticated via PLATFORM_JWT_SECRET)
app.use('/api/platform/auth', authRoutes);
app.use('/api/platform/demo-requests', demoRequestRoutes);
app.use('/api/platform/tenants', tenantRoutes);
app.use('/api/platform/admins', adminRoutes);
app.use('/api/platform/metrics', metricsRoutes);
app.use('/api/platform/settings', settingsRoutes);
app.use('/api/platform/marketing', marketingRoutes);
app.use('/api/platform/cms', adminCmsRoutes);

// Public routes — strict rate limit, no auth
const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/public/demo', publicLimiter, publicDemoRoutes);
app.use('/api/public/tenant', publicLimiter, publicTenantLookupRoutes);
app.use('/api/public/contact', publicLimiter, publicContactRoutes);
app.use('/api/public/content', publicCmsRoutes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[platform-api] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env['PORT'] ?? 4001;

async function start() {
  await bootstrapPlatformAdmin(masterPrisma);
  app.listen(PORT, () => {
    console.log(`[platform-api] Running on port ${PORT}`);
  });
}

start().catch(console.error);

export default app;
