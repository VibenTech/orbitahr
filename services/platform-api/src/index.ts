import express from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/master-client';
import { bootstrapPlatformAdmin } from './bootstrap';
import authRoutes from './routes/auth';
import demoRequestRoutes from './routes/demoRequests';
import tenantRoutes from './routes/tenants';
import adminRoutes from './routes/admins';
import metricsRoutes from './routes/metrics';

const app = express();

app.use(cors());
app.use(express.json());

// Attach master Prisma to app locals so routes can access it
export const masterPrisma = new PrismaClient({
  datasources: { db: { url: process.env['MASTER_DATABASE_URL'] } },
});

app.use('/api/platform/auth', authRoutes);
app.use('/api/platform/demo-requests', demoRequestRoutes);
app.use('/api/platform/tenants', tenantRoutes);
app.use('/api/platform/admins', adminRoutes);
app.use('/api/platform/metrics', metricsRoutes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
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
