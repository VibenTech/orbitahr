import { auditMutations } from './middleware/auditMutations';
import {
    getTenantDbMiddleware,
    initTenantResolver,
    requireActiveTenant,
    resolveTenantMiddleware,
} from '@orbitahr/shared-middleware';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { redis } from './lib/redis';
import { masterPrisma } from './lib/masterPrisma';
export { masterPrisma };
import morgan from 'morgan';
import type { Request } from 'express';
import { logApiError } from './lib/logger';
import { requestIdMiddleware } from './middleware/requestId';
import { config } from './config/server';
import { publicServerErrorMessage } from './utils/publicError';
import { generalLimiter } from './middleware/rateLimiting';
import { usageCounter } from './middleware/usageCounter';
import {
  publicJobsDynamicCors,
  tenantMainCorsWithPublicJobsBypass,
} from './middleware/publicJobsCors';

// Routes — migrated to the new tenant schema (workspaces + RBAC v2).
// Legacy modules (projects, …) are parked until they are ported; their
// route files still exist but are not mounted or type-checked.
// Phase 3: payroll (+ components/structures/compensation/tax), expenses,
// leave-encashment, benefits.
import authRoutes from './routes/auth';
import dashboardRoutes from './routes/dashboard';
import tenantContextRoutes from './routes/tenant-context';
import employeeRoutes from './routes/employees';
import oneOnOneRoutes from './routes/one-on-ones';
import departmentRoutes from './routes/departments';
import positionRoutes from './routes/positions';
import currencyRoutes from './routes/currencies';
import countryRoutes from './routes/countries';
import cityRoutes from './routes/cities';
import attendanceRoutes from './routes/attendance';
import holidayRoutes from './routes/holidays';
import leaveRoutes from './routes/leave';
import leaveTypeRoutes from './routes/leave-types';
import leavePolicyRoutes from './routes/leave-policies';
import leaveBalanceRoutes from './routes/leave-balances';
import overtimeRoutes from './routes/overtime';
import scheduleRoutes from './routes/schedules';
import scheduleAssignmentRoutes from './routes/schedule-assignments';
import shiftTemplateRoutes from './routes/shiftTemplates';
import rosterRoutes from './routes/rosters';
import jobRoutes from './routes/jobs';
import jobApplicationRoutes from './routes/jobApplications';
import jobTemplateRoutes from './routes/jobTemplates';
import interviewRoutes from './routes/interviews';
import biometricRoutes from './routes/biometric';
import iclockDeviceRoutes from './routes/iclockDevice';
import expenseRoutes from './routes/expenses';
import leaveEncashmentRoutes from './routes/leave-encashment';
import benefitRoutes from './routes/benefits';
import benefitEnrollmentRoutes from './routes/benefit-enrollments';
import payrollRoutes from './routes/payroll';
import payrollComponentRoutes from './routes/payroll-components';
import salaryStructureRoutes from './routes/salary-structures';
import employeeCompensationRoutes from './routes/employee-compensation';
import taxSchemeRoutes from './routes/tax-schemes';
import salaryRevisionRoutes from './routes/salaryRevision';
import uploadRoutes from './routes/uploads';
import roleRoutes from './routes/roles';
import teamRoutes from './routes/team';
import workspaceRoutes from './routes/workspaces';
import performanceReviewRoutes from './routes/performance-reviews';
import performanceCycleRoutes from './routes/performance-cycles';
import performanceTemplateRoutes from './routes/performance-templates';
import performanceObjectiveRoutes from './routes/performance-objectives';
import performanceCalibrationRoutes from './routes/performance-calibration';
import pulseSurveyRoutes from './routes/pulseSurveys';
import pulseSurveyResponseRoutes from './routes/pulseSurveyResponses';
import workforceRoutes from './routes/workforce';
import analyticsRoutes from './routes/analytics';
import disciplinaryRoutes from './routes/disciplinary';
import disciplinaryPolicyRoutes from './routes/disciplinary-policies';
import perkRoutes from './routes/perks';
import trashRoutes from './routes/trash';
import wellnessRoutes from './routes/wellness';
import recognitionRoutes from './routes/recognition';
import awardsRoutes from './routes/awards';
import rewardsRoutes from './routes/rewards';
import successionRoutes from './routes/succession';
import successionCandidateRoutes from './routes/succession-candidates';
import communicationRoutes from './routes/communication';
import announcementRoutes from './routes/announcements';
import spaceRoutes from './routes/spaces';
import projectRoutes from './routes/projects';
import taskRoutes from './routes/tasks';
import assetRoutes from './routes/assets';
import complianceRoutes, {
  complianceDocumentsRouter,
  complianceTrainingsRouter,
  employeeCertificationsRouter,
  auditFindingsRouter,
  complianceReportsRouter,
} from './routes/compliance';
import notificationRoutes from './routes/notifications';
import documentRoutes from './routes/documents';
import documentFolderRoutes from './routes/documentFolders';
import documentTemplateRoutes from './routes/documentTemplates';
import employeeDocumentRoutes from './routes/employeeDocuments';
import onboardingRoutes from './routes/onboarding';
import offboardingRoutes from './routes/offboarding';
import auditLogRoutes from './routes/audit-logs';
import countryComplianceRoutes from './routes/countryComplianceRoutes';
import internalJobsRoutes from './routes/internalJobs';
import settingsRoutes from './routes/settings';
import publicJobsRoutes from './routes/publicJobs';


// ── Bootstrap shared-middleware with Redis + master DB ──────────────────────
initTenantResolver({ redisClient: redis ?? undefined, prismaClient: masterPrisma as any });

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
      /^https:\/\/[a-z0-9-]+\.orbitahr\.app$/,
      /^http:\/\/localhost:\d+$/,
    ];
    if (allowed.some((r) => r.test(origin))) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Slug'],
};

app.use(tenantMainCorsWithPublicJobsBypass(tenantMainCorsOptions));

// Request logging is skipped under NODE_ENV=test so the E2E suite's output stays readable.
const skipRequestLog = { skip: () => process.env.NODE_ENV === 'test' };
app.use(
  config.isDevelopment
    ? morgan(':reqId :method :url :status :response-time ms - :res[content-length]', skipRequestLog)
    : morgan(':reqId :remote-addr :method :url :status :res[content-length] :response-time ms', skipRequestLog),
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
app.use('/api', publicJobsDynamicCors());
app.use('/api', requireActiveTenant as unknown as express.RequestHandler);
app.use('/api', usageCounter);
app.use('/api', auditMutations);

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

// ── API routes ────────────────────────────────────────────────────────────────
app.use('/api/public/jobs', publicJobsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/tenant', tenantContextRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/one-on-ones', oneOnOneRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/positions', positionRoutes);
app.use('/api/currencies', currencyRoutes);
app.use('/api/countries', countryRoutes);
app.use('/api/cities', cityRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/public-holidays', holidayRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/leave-types', leaveTypeRoutes);
app.use('/api/leave-policies', leavePolicyRoutes);
app.use('/api/employee-leave-balances', leaveBalanceRoutes);
app.use('/api/overtime', overtimeRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/schedule-assignments', scheduleAssignmentRoutes);
app.use('/api/shift-templates', shiftTemplateRoutes);
app.use('/api/rosters', rosterRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/job-applications', jobApplicationRoutes);
app.use('/api/job-templates', jobTemplateRoutes);
app.use('/api/interviews', interviewRoutes);
// MUST precede /api/biometric: that router applies authenticateToken to
// everything under it, and ZKTeco devices authenticate with SN + CommKey
// (deviceAuth), not a user JWT. Mounted the other way round, every device
// would get a 401.
app.use('/api/biometric/iclock', iclockDeviceRoutes);
app.use('/api/biometric', biometricRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/leave-encashment', leaveEncashmentRoutes);
app.use('/api/benefits', benefitRoutes);
app.use('/api/benefit-enrollments', benefitEnrollmentRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/payroll-components', payrollComponentRoutes);
app.use('/api/salary-structures', salaryStructureRoutes);
app.use('/api/employee-compensation', employeeCompensationRoutes);
app.use('/api/tax-schemes', taxSchemeRoutes);
app.use('/api/salary-revisions', salaryRevisionRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/performance-reviews', performanceReviewRoutes);
app.use('/api/performance-cycles', performanceCycleRoutes);
app.use('/api/performance-templates', performanceTemplateRoutes);
app.use('/api/performance-objectives', performanceObjectiveRoutes);
app.use('/api/performance-calibration', performanceCalibrationRoutes);
app.use('/api/pulse-surveys', pulseSurveyRoutes);
app.use('/api/pulse-survey-responses', pulseSurveyResponseRoutes);
app.use('/api/workforce', workforceRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/disciplinary', disciplinaryRoutes);
app.use('/api/disciplinary-policies', disciplinaryPolicyRoutes);
app.use('/api/perks', perkRoutes);
app.use('/api/trash', trashRoutes);
app.use('/api/wellness', wellnessRoutes);
app.use('/api/recognition', recognitionRoutes);
app.use('/api/awards', awardsRoutes);
app.use('/api/rewards', rewardsRoutes);
app.use('/api/succession-candidates', successionCandidateRoutes);
app.use('/api/communication', communicationRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/spaces', spaceRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/compliance', complianceRoutes);
app.use('/api/country-compliance', countryComplianceRoutes);
app.use('/api/internal/jobs', internalJobsRoutes);
app.use('/api/compliance-documents', complianceDocumentsRouter);
app.use('/api/compliance-trainings', complianceTrainingsRouter);
app.use('/api/employee-certifications', employeeCertificationsRouter);
app.use('/api/audit-findings', auditFindingsRouter);
app.use('/api/compliance-reports', complianceReportsRouter);
app.use('/api/notifications', notificationRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/document-folders', documentFolderRoutes);
app.use('/api/document-templates', documentTemplateRoutes);
app.use('/api/employee-documents', employeeDocumentRoutes);
app.use('/api/succession', successionRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/onboarding-processes', onboardingRoutes);
app.use('/api/offboarding', offboardingRoutes);
app.use('/api/offboarding-processes', offboardingRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/settings', settingsRoutes);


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
