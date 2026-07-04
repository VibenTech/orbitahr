import { PrismaClient as MasterPrismaClient } from '@prisma/master-client';
import {
    getTenantDbMiddleware,
    initTenantResolver,
    requireActiveTenant,
    requireFeature,
    resolveTenantMiddleware,
} from '@orbitahr/shared-middleware';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { redis } from './lib/redis';
import morgan from 'morgan';
import type { Request } from 'express';
import { logApiError } from './lib/logger';
import { requestIdMiddleware } from './middleware/requestId';
import { config } from './config/server';
import { publicServerErrorMessage } from './utils/publicError';
import { setupSwagger } from './config/swagger';
import { generalLimiter, deviceLimiter } from './middleware/rateLimiting';

// Controllers (for cross-controller wiring)
import { setBroadcast } from './controllers/projectController';
import { broadcastTaskUpdate } from './controllers/taskController';

// Routes
import attendanceApprovalRoutes from './routes/attendance-approval';
import attendanceCrudRoutes from './routes/attendance-crud';
import attendanceRulesRoutes from './routes/attendance-rules';
import authRoutes from './routes/auth';
import dashboardRoutes from './routes/dashboard';
import notificationRoutes from './routes/notifications';
import departmentRoutes from './routes/departments';
import currencyRoutes from './routes/currencies';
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
import projectRoutes from './routes/projects';
import spaceRoutes from './routes/spaces';
import settingsRoutes from './routes/settings';
import taskRoutes from './routes/tasks';
import tenantContextRoutes from './routes/tenant-context';
import testRoutes from './routes/tests';
import assetRoutes from './routes/assets';
import rolesRoutes from './routes/roles';
import publicJobsRoutes from './routes/publicJobs';
import permissionGroupsRoutes from './routes/permissionGroups';
import userPermissionsRoutes from './routes/userPermissions';
import communicationRoutes from './routes/communication';
import uploadRoutes from './routes/uploads';
import auditLogRoutes from './routes/audit-logs';
import exportRoutes from './routes/exports';
import analyticsRoutes from './routes/analytics';
import performanceReviewsRoutes from './routes/performance-reviews';
import documentsRoutes from './routes/documents';
import announcementRoutes from './routes/announcements';
import timesheetRoutes from './routes/timesheets';
import expenseRoutes from './routes/expenses';
import overtimeRoutes from './routes/overtime';
import leaveEncashmentRoutes from './routes/leave-encashment';
import pulseRoutes from './routes/pulse';
import successionRoutes from './routes/succession';
import shiftsRoutes from './routes/shifts';
import salaryRevisionRoutes from './routes/salaryRevision';
import disciplinaryRoutes from './routes/disciplinary';
import contractTemplatesRoutes from './routes/contractTemplates';
import offboardingRoutes from './routes/offboarding';
import onboardingRoutes from './routes/onboarding';
import recognitionRoutes from './routes/recognition';
import benefitsRoutes from './routes/benefits';
import wellnessRoutes from './routes/wellness';
import workforceRoutes from './routes/workforce';
import complianceRoutes from './routes/compliance';
import iclockDeviceRoutes from './routes/iclockDevice';
import biometricRoutes from './routes/biometric';
import { publicJobsDynamicCors, tenantMainCorsWithPublicJobsBypass } from './middleware/publicJobsCors';
import { usageCounter } from './middleware/usageCounter';

// ── Bootstrap shared-middleware with Redis + master DB ──────────────────────
export const masterPrisma = new MasterPrismaClient({
  datasources: { db: { url: process.env['MASTER_DATABASE_URL'] } },
});
initTenantResolver({ redisClient: redis ?? undefined, prismaClient: masterPrisma });

// ── Express app ──────────────────────────────────────────────────────────────
const app = express();

app.set('trust proxy', Number(process.env['TRUST_PROXY_HOPS'] ?? '1') || 1);

app.use(requestIdMiddleware);

morgan.token('reqId', (req) => (req as Request).requestId ?? '-');

app.use(helmet({
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
}));

const extraCorsOrigins = (process.env['TENANT_API_EXTRA_CORS_ORIGINS'] ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const tenantMainCorsOptions: Parameters<typeof cors>[0] = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (extraCorsOrigins.includes(origin)) return callback(null, true);
    const allowed = [
      /^https?:\/\/[a-z0-9-]+\.orbitahr\.app$/,
      /^http:\/\/localhost:\d+$/,
    ];
    if (allowed.some((r) => r.test(origin))) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Slug', 'X-Job-Board-Apply-Secret'],
};

app.use(tenantMainCorsWithPublicJobsBypass(tenantMainCorsOptions));

app.use(
  config.isDevelopment
    ? morgan(':reqId :method :url :status :response-time ms - :res[content-length]')
    : morgan(':reqId :remote-addr :method :url :status :res[content-length] :response-time ms'),
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// ── Rate limiting — applied to all /api/* routes ──────────────────────────────
app.use('/api', generalLimiter as unknown as express.RequestHandler);

// ── Tenant middleware (all /api/* routes) ─────────────────────────────────────
// Caddy reverse-proxy sets X-Tenant-Slug from the incoming subdomain.
app.use('/api', resolveTenantMiddleware as unknown as express.RequestHandler);
app.use('/api', getTenantDbMiddleware as unknown as express.RequestHandler);
app.use('/api', publicJobsDynamicCors() as unknown as express.RequestHandler);
app.use('/api', requireActiveTenant as unknown as express.RequestHandler);
app.use('/api', usageCounter);

app.use('/api/public/jobs', publicJobsRoutes);

// ── Health (no tenant context needed) ────────────────────────────────────────
app.get('/health', async (_req, res) => {
  try {
    await masterPrisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      message: 'OrbitaHR Tenant API is running',
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      message: 'Health check failed',
      error: publicServerErrorMessage(err, 'Unknown error'),
    });
  }
});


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
app.use('/api/notifications', notificationRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/currencies', currencyRoutes);
app.use('/api/holidays', holidayRoutes);
app.use('/api/managers', managerRoutes);
app.use('/api/attendance-rules', attendanceRulesRoutes);
app.use('/api/positions', positionRoutes);
app.use('/api/permission-groups', permissionGroupsRoutes);
app.use('/api/payroll', requireFeature('payroll') as unknown as express.RequestHandler, payrollRoutes);
app.use('/api/payroll-settings', requireFeature('payroll') as unknown as express.RequestHandler, payrollSettingsRoutes);
app.use('/api/jobs', requireFeature('recruitment') as unknown as express.RequestHandler, jobRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/spaces', spaceRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/tenant', tenantContextRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/user-permissions', userPermissionsRoutes);
app.use('/api/communication', requireFeature('communication') as unknown as express.RequestHandler, communicationRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/exports', exportRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/performance', performanceReviewsRoutes);
app.use('/api/documents', documentsRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/timesheets', timesheetRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/overtime', overtimeRoutes);
app.use('/api/leave-encashments', leaveEncashmentRoutes);
app.use('/api/pulse', pulseRoutes);
app.use('/api/succession', successionRoutes);
app.use('/api/shifts', shiftsRoutes);
app.use('/api/salary-revisions', salaryRevisionRoutes);
app.use('/api/disciplinary', disciplinaryRoutes);
app.use('/api/contracts', contractTemplatesRoutes);
app.use('/api/offboarding', offboardingRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/recognition', recognitionRoutes);
app.use('/api/benefits', benefitsRoutes);
app.use('/api/wellness', wellnessRoutes);
app.use('/api/workforce', workforceRoutes);
app.use('/api/compliance', complianceRoutes);

// ── Biometric / ZKTeco ────────────────────────────────────────────────────────
// iClock device protocol — device auth only (no JWT); still flows through
// resolveTenantMiddleware + getTenantDbMiddleware via the /api prefix above.
app.use('/api/biometric/iclock', deviceLimiter as unknown as express.RequestHandler, iclockDeviceRoutes);
// Admin panel APIs — JWT + HR role enforced inside the route file.
app.use('/api/biometric', biometricRoutes);

// ── ZKTeco iClock at /iclock (firmware hardcodes this path — not configurable) ──
// Production: Caddy resolves tenant from subdomain and sets X-Tenant-Slug.
// Local dev / ngrok: no subdomain available, so fall back to ICLOCK_TENANT_SLUG env var.
const iclockSlugFallback: express.RequestHandler = (req, _res, next) => {
  if (!req.headers['x-tenant-slug'] && config.nodeEnv !== 'production') {
    const slug = process.env['ICLOCK_TENANT_SLUG'];
    if (slug) req.headers['x-tenant-slug'] = slug;
  }
  next();
};

app.use(
  '/iclock',
  iclockSlugFallback,
  resolveTenantMiddleware as unknown as express.RequestHandler,
  getTenantDbMiddleware as unknown as express.RequestHandler,
  deviceLimiter as unknown as express.RequestHandler,
  iclockDeviceRoutes,
);

// Wire project controller broadcast to task SSE
setBroadcast(broadcastTaskUpdate);

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    ...(req.requestId && { requestId: req.requestId }),
  });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err: Error & { status?: number; code?: string }, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logApiError(req, 'express.unhandled_error', err);
  // Prisma errors expose schema/field details via err.message and err.meta — never forward those to clients
  const isPrismaError = err.code?.startsWith('P') && typeof (err as any).clientVersion === 'string';
  const safeMessage = isPrismaError
    ? 'A database error occurred'
    : config.isDevelopment
      ? err.message
      : 'Internal server error';
  res.status(err.status ?? 500).json({
    success: false,
    message: safeMessage,
    ...(req.requestId && { requestId: req.requestId }),
    ...(config.isDevelopment && !isPrismaError && { stack: err.stack }),
  });
});

export default app;
