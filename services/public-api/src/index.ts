import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { PrismaClient } from '@prisma/master-client';
import demoRoutes from './routes/demo';
import tenantLookupRoutes from './routes/tenantLookup';

const app = express();

app.use(cors());
app.use(express.json());

// Strict rate limit for public endpoints
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
app.use(limiter);

export const masterPrisma = new PrismaClient({
  datasources: { db: { url: process.env['MASTER_DATABASE_URL'] } },
});

app.use('/api/public/demo', demoRoutes);
app.use('/api/public/tenant', tenantLookupRoutes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

const PORT = process.env['PORT'] ?? 4000;
app.listen(PORT, () => console.log(`[public-api] Running on port ${PORT}`));

export default app;
