import { PrismaClient as MasterPrismaClient } from '@prisma/master-client';
import {
    getTenantDbMiddleware,
    initTenantResolver,
    requireActiveTenant,
    resolveTenantMiddleware,
} from '@worksyncpro/shared-middleware';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import Redis from 'ioredis';
import morgan from 'morgan';
import { config } from './config/server';
import { setupSwagger } from './config/swagger';
import { checkDatabaseSchema } from './utils/db-setup';

// Routes
import attendanceApprovalRoutes from './routes/attendance-approval';
import attendanceCrudRoutes from './routes/attendance-crud';
import attendanceRulesRoutes from './routes/attendance-rules';
import authRoutes from './routes/auth';
import dashboardRoutes from './routes/dashboard';
import departmentRoutes from './routes/departments';
import employeeRoutes from './routes/employees';
import enhancedAttendanceRoutes from './routes/enhanced-attendance';
import holidayRoutes from './routes/holidays';
import jobRoutes from './routes/jobs';
import leaveRoutes from './routes/leave';
import leaveTypeRoutes from './routes/leave-types';
import managerRoutes from './routes/managers';
import payrollRoutes from './routes/payroll';
import payrollSettingsRoutes from './routes/payroll-settings';
import positionRoutes from './routes/positions';
import settingsRoutes from './routes/settings';
import tenantContextRoutes from './routes/tenant-context';
import testRoutes from './routes/tests';

// ── Bootstrap shared-middleware with Redis + master DB ──────────────────────
const redis = process.env['REDIS_URL'] ? new Redis(process.env['REDIS_URL']) : null;
if (redis) {
  redis.on('error', (err) => console.warn('[Redis] connection error:', err.message));
}
const masterPrisma = new MasterPrismaClient({
  datasources: { db: { url: process.env['MASTER_DATABASE_URL'] } },
});
initTenantResolver({ redisClient: redis ?? undefined, prismaClient: masterPrisma });

// ── Express app ──────────────────────────────────────────────────────────────
const app = express();

app.use(helmet());

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const allowed = [
      /^https?:\/\/[a-z0-9-]+\.worksyncpro\.com$/,
      /^http:\/\/localhost:\d+$/,
    ];
    if (allowed.some((r) => r.test(origin))) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Slug'],
}));

app.use(config.isDevelopment ? morgan('dev') : morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Tenant middleware (all /api/* routes) ─────────────────────────────────────
// Caddy reverse-proxy sets X-Tenant-Slug from the incoming subdomain.
app.use('/api', resolveTenantMiddleware as unknown as express.RequestHandler);
app.use('/api', getTenantDbMiddleware as unknown as express.RequestHandler);
app.use('/api', requireActiveTenant as unknown as express.RequestHandler);

// ── Health (no tenant context needed) ────────────────────────────────────────
app.get('/health', async (_req, res) => {
  try {
    const dbStatus = await checkDatabaseSchema();
    const healthy = dbStatus.isConnected && dbStatus.hasSchema && dbStatus.tablesExist;
    res.status(healthy ? 200 : 503).json({
      success: healthy,
      message: healthy ? 'WorkSyncPro Tenant API is running' : 'Database issues detected',
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
      database: {
        connected: dbStatus.isConnected,
        schema_ready: dbStatus.hasSchema,
        tables_exist: dbStatus.tablesExist,
        error: dbStatus.error ?? null,
      },
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      message: 'Health check failed',
      error: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

if (config.isDevelopment) {
  app.get('/dev/db-status', async (_req, res) => {
    const dbStatus = await checkDatabaseSchema();
    res.json({ success: true, database: dbStatus });
  });
}

setupSwagger(app);

// ── API routes ────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/attendance', attendanceCrudRoutes);
app.use('/api/attendance/enhanced', enhancedAttendanceRoutes);
app.use('/api/attendance/approval', attendanceApprovalRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/leave-types', leaveTypeRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/holidays', holidayRoutes);
app.use('/api/managers', managerRoutes);
app.use('/api/attendance-rules', attendanceRulesRoutes);
app.use('/api/positions', positionRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/payroll-settings', payrollSettingsRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/tenant', tenantContextRoutes);

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Global error handler:', err);
  res.status(err.status ?? 500).json({
    success: false,
    message: config.isDevelopment ? err.message : 'Internal server error',
    ...(config.isDevelopment && { stack: err.stack }),
  });
});

export default app;
