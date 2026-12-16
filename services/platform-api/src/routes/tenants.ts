import { linkMarketingTenant } from '../services/marketingWorker';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { randomBytes } from 'node:crypto';
import axios from 'axios';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { masterPrisma, redis } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformAreaPermission } from '../middleware/requirePlatformPermission';
import { seatsInUse, getTenantDb, disconnectTenantDb, invalidateTenantCache } from '@orbitahr/shared-middleware';
import type { PlatformJwtPayload } from '@orbitahr/shared-types';
import { platformFail, platformOk } from '../utils/platformJson';
import { createTenantAdministrator, findTenantAdministrator, resetTenantAdministratorPassword, issueTenantImpersonationToken } from '../services/tenantAdminService';
import {
  getPlatformSettings,
  sendPlatformMail,
  getTenantCredentialsTemplate,
} from '../services/mailer';

const router = Router();
router.use(requirePlatformAuth, requirePlatformAreaPermission('tenants'));

const impersonateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Too many impersonation attempts. Try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const sensitiveMutationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { success: false, message: 'Too many sensitive platform admin requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// GET /api/platform/tenants
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(1, parseInt(String(req.query['page'] ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(String(req.query['limit'] ?? '20'), 10) || 20));
    const skip = (page - 1) * limit;

    const [tenants, total] = await Promise.all([
      masterPrisma.tenant.findMany({ orderBy: { createdAt: 'desc' }, skip, take: limit }),
      masterPrisma.tenant.count(),
    ]);

    const enriched = await Promise.all(
      tenants.map(async (t) => {
        let userCount = 0;
        if (!t.deletedAt && t.secretsPath) {
          try {
            const db = await getTenantDb(t.slug, t.secretsPath);
            userCount = await seatsInUse(db);
          } catch {
            // tenant DB may be unavailable — skip count
          }
        }
        const { secretsPath: _sp, dbUser: _du, ...safeTenant } = t;
        return { ...safeTenant, userCount };
      }),
    );

    platformOk(res, { tenants: enriched, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
});

// GET /api/platform/tenants/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { platformFail(res, 404, 'Not found'); return; }

    let stats = { userCount: 0, departmentCount: 0 };
    if (!tenant.deletedAt && tenant.secretsPath) {
      try {
        const db = await getTenantDb(tenant.slug, tenant.secretsPath);
        const [users, depts] = await Promise.all([
          seatsInUse(db),
          db.department.count({ where: { deletedAt: null } }),
        ]);
        stats = { userCount: users, departmentCount: depts };
      } catch {
        // tenant DB may be unavailable
      }
    }

    const { secretsPath: _sp, dbUser: _du, ...safeTenant } = tenant;
    platformOk(res, { ...safeTenant, ...stats });
  } catch (err) {
    next(err);
  }
});

// GET /api/platform/tenants/:slugOrId/features — used by tenant-api to fetch enabled features
router.get('/:slugOrId/features', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slugOrId } = req.params;
    const tenant = await masterPrisma.tenant.findFirst({
      where: { OR: [{ id: slugOrId }, { slug: slugOrId }], deletedAt: null },
      select: { features: true },
    });
    
    if (!tenant) {
      platformFail(res, 404, 'Tenant not found');
      return;
    }
    
    platformOk(res, { features: tenant.features ?? [] });
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants
router.post('/', sensitiveMutationLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug, name, adminEmail, adminPassword, plan, features, maxUsers } = req.body as {
      slug: string; name: string; adminEmail: string; adminPassword: string;
      plan: string; features: string[]; maxUsers?: number;
    };

    const provisionUrl = `${process.env['PROVISIONING_URL']}/provision`;
    const result = await axios.post(provisionUrl, {
      slug, name, adminEmail, adminPassword, plan, features: features ?? [],
    }, {
      headers: { 'x-provisioning-secret': process.env['PROVISIONING_SECRET'] },
      timeout: 30_000,
    });

    if (!result.data.success) {
      platformFail(res, 500, result.data.error ?? 'Provision failed');
      return;
    }

    const marketingTenant = await masterPrisma.tenant.findUnique({ where: { slug }, select: { id: true } });
    if (marketingTenant) await linkMarketingTenant(adminEmail, marketingTenant.id);

    if (maxUsers) {
      await masterPrisma.tenant.update({ where: { slug }, data: { maxUsers } });
    }

    const settings = await getPlatformSettings();
    if (settings.sendCredentialsOnCreate) {
      const credTmpl = getTenantCredentialsTemplate({
        tenantName: name,
        slug,
        adminEmail,
        tempPassword: adminPassword,
        plan,
        features,
      });
      const auditTmpl = getTenantCredentialsTemplate({
        tenantName: name,
        slug,
        adminEmail,
        tempPassword: '[Hidden for security]',
        plan,
        features,
      });

      sendPlatformMail({
        to: adminEmail,
        subject: credTmpl.subject,
        html: credTmpl.html,
        text: credTmpl.text,
        type: 'TENANT_CREDENTIALS',
        metadata: { tenantSlug: slug },
        logPreviewHtml: auditTmpl.html,
        logPreviewText: auditTmpl.text,
      }).catch((err) => console.error('[tenants.create] credentials dispatch error:', err));
    }

    platformOk(res, result.data, 201);
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status ?? 500;
      const message = err.response?.data?.error ?? err.response?.data?.message ?? err.message;
      platformFail(res, status, String(message));
      return;
    }
    next(err);
  }
});

// PUT /api/platform/tenants/:id
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { plan, features, isActive, maxUsers, customDomain, trialEndsAt } = req.body as {
      plan?: string; features?: string[]; isActive?: boolean; maxUsers?: number; customDomain?: string;
      trialEndsAt?: string | null;
    };
    if (maxUsers !== undefined && (!Number.isInteger(maxUsers) || maxUsers < 1)) {
      platformFail(res, 400, 'Max people must be a whole number of 1 or more');
      return;
    }
    if (trialEndsAt && Number.isNaN(Date.parse(trialEndsAt))) {
      platformFail(res, 400, 'Trial end date is not a valid date');
      return;
    }

    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { platformFail(res, 404, 'Not found'); return; }

    if (isActive === false && tenant.isActive) {
      await disconnectTenantDb(tenant.slug);
      await invalidateTenantCache(tenant.slug);
    }

    const updated = await masterPrisma.tenant.update({
      where: { id: req.params['id'] },
      data: {
        ...(plan && { plan: plan as never }),
        ...(features && { features }),
        ...(isActive !== undefined && { isActive }),
        ...(maxUsers && { maxUsers }),
        ...(customDomain !== undefined && { customDomain }),
        // Only the FREE plan is a trial, so moving to a paid plan ends it.
        ...((plan ?? tenant.plan) !== 'FREE'
          ? { trialEndsAt: null }
          : trialEndsAt !== undefined && { trialEndsAt: trialEndsAt ? new Date(trialEndsAt) : null }),
      },
    });

    await invalidateTenantCache(tenant.slug);

    platformOk(res, updated);
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants/:id/suspend
router.post('/:id/suspend', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { platformFail(res, 404, 'Not found'); return; }
    if (tenant.deletedAt) { platformFail(res, 409, 'Tenant is deleted'); return; }

    await masterPrisma.tenant.update({ where: { id: tenant.id }, data: { isActive: false } });
    // Persist suspension first. Invalidating beforehand allowed a concurrent
    // request to repopulate the cache with isActive=true before this write.
    await invalidateTenantCache(tenant.slug);
    await disconnectTenantDb(tenant.slug);

    platformOk(res, { message: `Tenant ${tenant.slug} suspended` });
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants/:id/activate
router.post('/:id/activate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { platformFail(res, 404, 'Not found'); return; }
    if (tenant.deletedAt) { platformFail(res, 409, 'Tenant is deleted'); return; }

    await masterPrisma.tenant.update({ where: { id: tenant.id }, data: { isActive: true } });
    await invalidateTenantCache(tenant.slug);

    platformOk(res, { message: `Tenant ${tenant.slug} activated` });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/platform/tenants/:id
router.delete('/:id', sensitiveMutationLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { password } = req.body as { password?: string };
    if (!password) { platformFail(res, 400, 'Admin password is required'); return; }

    const adminPayload = req.platformAdmin as PlatformJwtPayload;
    const admin = await masterPrisma.platformAdmin.findUnique({ where: { id: adminPayload.adminId } });
    if (!admin) { platformFail(res, 401, 'Admin not found'); return; }

    const passwordValid = await bcrypt.compare(password, admin.passwordHash);
    if (!passwordValid) { platformFail(res, 401, 'Incorrect password'); return; }

    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { platformFail(res, 404, 'Not found'); return; }
    if (tenant.deletedAt) { platformFail(res, 409, 'Tenant already deleted'); return; }

    await disconnectTenantDb(tenant.slug);
    await invalidateTenantCache(tenant.slug);

    const deprovisionUrl = `${process.env['PROVISIONING_URL']}/deprovision`;
    const result = await axios.post(deprovisionUrl, { slug: tenant.slug }, {
      headers: { 'x-provisioning-secret': process.env['PROVISIONING_SECRET'] },
      timeout: 30_000,
    });

    if (!result.data.success) {
      platformFail(res, 500, result.data.error ?? 'Deprovision failed');
      return;
    }

    platformOk(res, { success: true });
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status ?? 500;
      const message = err.response?.data?.error ?? err.response?.data?.message ?? err.message;
      platformFail(res, status, String(message));
      return;
    }
    next(err);
  }
});

// POST /api/platform/tenants/:id/admin-user
router.post('/:id/admin-user', sensitiveMutationLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, firstName, lastName } = req.body as {
      email: string;
      password: string;
      firstName?: string;
      lastName?: string;
    };

    const trimmedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      platformFail(res, 400, 'Valid email is required');
      return;
    }
    if (!password || password.length < 8) {
      platformFail(res, 400, 'Password must be at least 8 characters');
      return;
    }

    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { platformFail(res, 404, 'Not found'); return; }
    if (tenant.deletedAt) { platformFail(res, 409, 'Tenant is deleted'); return; }
    if (!tenant.secretsPath) {
      platformFail(res, 400, 'Tenant has no database configuration');
      return;
    }

    const db = await getTenantDb(tenant.slug, tenant.secretsPath);

    const existing = await db.user.findUnique({ where: { email: trimmedEmail } });
    if (existing) {
      platformFail(res, 409, 'A user with this email already exists in the tenant');
      return;
    }

    const currentSeats = await seatsInUse(db);
    if (currentSeats >= tenant.maxUsers) {
      platformFail(res, 403, 'User limit reached', {
        current: currentSeats,
        limit: tenant.maxUsers,
        message: 'Upgrade the tenant plan before adding users',
      });
      return;
    }

    const hashed = await bcrypt.hash(password, 12);
    const fullName = `${(typeof firstName === 'string' && firstName.trim()) ? firstName.trim() : 'Admin'} ${(typeof lastName === 'string' && lastName.trim()) ? lastName.trim() : 'User'}`.trim();
    const user = await createTenantAdministrator(db, {
      email: trimmedEmail,
      passwordHash: hashed,
      name: fullName,
    });

    const formattedUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: 'ADMIN',
    };

    await masterPrisma.tenant.update({
      where: { id: tenant.id },
      data: { adminEmail: formattedUser.email },
    });
    await invalidateTenantCache(tenant.slug);

    const actor = (req.platformAdmin as PlatformJwtPayload).email;
    console.log(JSON.stringify({
      level: 'info',
      event: 'platform_admin_user_created',
      actor,
      targetTenant: tenant.slug,
      newUserEmail: formattedUser.email,
      newUserRole: formattedUser.role,
      timestamp: new Date().toISOString(),
    }));

    platformOk(res, { user: formattedUser, adminEmail: formattedUser.email }, 201);
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants/:id/reset-password
router.post('/:id/reset-password', sensitiveMutationLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { newPassword } = req.body as { newPassword: string };
    if (!newPassword || newPassword.length < 8) {
      platformFail(res, 400, 'Password must be at least 8 characters');
      return;
    }

    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { platformFail(res, 404, 'Not found'); return; }
    if (!tenant.secretsPath) {
      platformFail(res, 400, 'Tenant has no database configuration');
      return;
    }

    const db = await getTenantDb(tenant.slug, tenant.secretsPath);
    const adminUser = await findTenantAdministrator(db, tenant.adminEmail);
    if (!adminUser) { platformFail(res, 404, 'No admin user found in tenant'); return; }

    const hashed = await bcrypt.hash(newPassword, 12);
    await resetTenantAdministratorPassword(db, adminUser.id, hashed);

    platformOk(res, { message: `Password updated for ${adminUser.email}` });
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants/:id/impersonate
router.post('/:id/impersonate', impersonateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { platformFail(res, 404, 'Not found'); return; }
    if (!tenant.secretsPath) {
      platformFail(res, 400, 'Tenant has no database configuration');
      return;
    }

    const db = await getTenantDb(tenant.slug, tenant.secretsPath);
    const adminUser = await findTenantAdministrator(db, tenant.adminEmail);
    if (!adminUser) { platformFail(res, 404, 'No admin user found in tenant'); return; }
    const workspaceId = adminUser.memberships[0]?.workspaceId;
    if (!workspaceId) { platformFail(res, 409, 'Administrator has no active workspace membership'); return; }

    const impersonator = (req.platformAdmin as PlatformJwtPayload).email;
    const token = issueTenantImpersonationToken(adminUser, tenant.slug, impersonator, process.env['JWT_SECRET']!);

    console.log(JSON.stringify({
      level: 'warn',
      event: 'impersonation_token_issued',
      impersonator,
      targetTenant: tenant.slug,
      targetUser: adminUser.email,
      timestamp: new Date().toISOString(),
    }));

    platformOk(res, {
      token,
      tenantUrl: `https://${tenant.subdomain}`,
      adminEmail: adminUser.email,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/platform/tenants/:id/usage
router.get('/:id/usage', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({
      where: { id: req.params['id'] },
      select: { slug: true, secretsPath: true },
    });
    if (!tenant) { platformFail(res, 404, 'Tenant not found'); return; }

    const now = new Date();
    const months = Array.from({ length: 3 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });
    const current = months[0]!;
    const features = ['attendance', 'payroll', 'jobs', 'leave', 'projects', 'employees', 'documents', 'assets', 'communication'];

    const redisKeys = [
      `usage:${tenant.slug}:${current}:api`,
      `usage:${tenant.slug}:${current}:logins`,
      ...features.map((f) => `usage:${tenant.slug}:${current}:feat:${f}`),
      ...months.slice(1).map((m) => `usage:${tenant.slug}:${m}:api`),
    ];
    const vals = redis ? await redis.mget(...redisKeys) : redisKeys.map(() => null);

    const parse = (v: string | null | undefined) => parseInt(v ?? '0', 10) || 0;
    const apiCallsNow  = parse(vals[0]);
    const loginsNow    = parse(vals[1]);
    const featureUsage = Object.fromEntries(features.map((f, i) => [f, parse(vals[2 + i])]));
    const history = [
      { month: current, apiCalls: apiCallsNow },
      ...months.slice(1).map((m, i) => ({ month: m, apiCalls: parse(vals[2 + features.length + i]) })),
    ];

    let storageBytes = 0;
    let activeUsers  = 0;
    if (tenant.secretsPath) {
      const db = await getTenantDb(tenant.slug, tenant.secretsPath);
      const doc = db as unknown as {
        employeeDocument: {
          aggregate(args: { _sum: { sizeBytes: true } }): Promise<{ _sum: { sizeBytes: number | null } }>;
        };
      };
      const [agg, uc] = await Promise.all([
        doc.employeeDocument.aggregate({ _sum: { sizeBytes: true } }),
        seatsInUse(db),
      ]);
      storageBytes = agg._sum.sizeBytes ?? 0;
      activeUsers  = uc;
    }

    platformOk(res, { currentMonth: current, apiCallsThisMonth: apiCallsNow, loginsThisMonth: loginsNow, storageBytes, activeUsers, featureUsage, history });
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants/:id/resend-credentials
router.post('/:id/resend-credentials', sensitiveMutationLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { platformFail(res, 404, 'Tenant not found'); return; }
    if (!tenant.secretsPath) {
      platformFail(res, 400, 'Tenant has no database configuration');
      return;
    }

    const db = await getTenantDb(tenant.slug, tenant.secretsPath);
    const adminUser = await findTenantAdministrator(db, tenant.adminEmail);
    if (!adminUser) {
      platformFail(res, 404, 'No active tenant administrator found');
      return;
    }

    const tempPassword = randomBytes(24).toString('base64url');
    const previousPasswordHash = adminUser.passwordHash;
    const passwordHash = await bcrypt.hash(tempPassword, 12);

    const credTmpl = getTenantCredentialsTemplate({
      tenantName: tenant.name,
      slug: tenant.slug,
      adminEmail: tenant.adminEmail,
      tempPassword,
      plan: tenant.plan,
      features: tenant.features,
    });
    const auditTmpl = getTenantCredentialsTemplate({
      tenantName: tenant.name,
      slug: tenant.slug,
      adminEmail: tenant.adminEmail,
      tempPassword: '[Hidden for security]',
      plan: tenant.plan,
      features: tenant.features,
    });

    await resetTenantAdministratorPassword(db, adminUser.id, passwordHash);
    const result = await sendPlatformMail({
      to: tenant.adminEmail,
      subject: credTmpl.subject,
      html: credTmpl.html,
      text: credTmpl.text,
      type: 'TENANT_CREDENTIALS',
      metadata: { tenantSlug: tenant.slug, isResend: true },
      logPreviewHtml: auditTmpl.html,
      logPreviewText: auditTmpl.text,
    });

    if (result.success) {
      platformOk(res, { message: `New temporary sign-in credentials emailed to ${tenant.adminEmail}. The previous password is no longer valid.` });
    } else {
      await resetTenantAdministratorPassword(db, adminUser.id, previousPasswordHash);
      platformFail(res, 500, result.error || 'Failed to send credentials. The previous password remains active.');
    }
  } catch (err) {
    next(err);
  }
});

export default router;
