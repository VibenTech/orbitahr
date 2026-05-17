import { Router, type NextFunction, type Request, type Response } from 'express';
import axios from 'axios';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { masterPrisma, redis } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { activeUserSeatUsage, getTenantDb, disconnectTenantDb, invalidateTenantCache } from '@worksyncpro/shared-middleware';
import type { PlatformJwtPayload } from '@worksyncpro/shared-types';

const router = Router();
router.use(requirePlatformAuth);

// GET /api/platform/tenants
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const tenants = await masterPrisma.tenant.findMany({ orderBy: { createdAt: 'desc' } });

    const enriched = await Promise.all(
      tenants.map(async (t) => {
        let userCount = 0;
        if (!t.deletedAt && t.secretsPath) {
          try {
            const db = await getTenantDb(t.slug, t.secretsPath);
            userCount = await db.user.count({ where: { isActive: true } });
          } catch {
            // tenant DB may be unavailable — skip count
          }
        }
        return { ...t, userCount };
      }),
    );

    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

// GET /api/platform/tenants/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }

    let stats = { userCount: 0, departmentCount: 0 };
    if (!tenant.deletedAt && tenant.secretsPath) {
      try {
        const db = await getTenantDb(tenant.slug, tenant.secretsPath);
        const [users, depts] = await Promise.all([
          db.user.count({ where: { isActive: true } }),
          db.department.count({ where: { isActive: true } }),
        ]);
        stats = { userCount: users, departmentCount: depts };
      } catch {
        // DB unavailable
      }
    }

    res.json({ ...tenant, ...stats });
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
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
    });

    if (!result.data.success) {
      res.status(500).json({ error: result.data.error });
      return;
    }

    if (maxUsers) {
      await masterPrisma.tenant.update({ where: { slug }, data: { maxUsers } });
    }

    res.status(201).json(result.data);
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status ?? 500;
      const message = err.response?.data?.error ?? err.response?.data?.message ?? err.message;
      res.status(status).json({ error: message });
      return;
    }
    next(err);
  }
});

// PUT /api/platform/tenants/:id
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { plan, features, isActive, maxUsers, customDomain } = req.body as {
      plan?: string; features?: string[]; isActive?: boolean; maxUsers?: number; customDomain?: string;
    };

    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }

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
      },
    });

    await invalidateTenantCache(tenant.slug);

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants/:id/suspend
router.post('/:id/suspend', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }
    if (tenant.deletedAt) { res.status(409).json({ error: 'Tenant is deleted' }); return; }

    await disconnectTenantDb(tenant.slug);
    await invalidateTenantCache(tenant.slug);
    await masterPrisma.tenant.update({ where: { id: tenant.id }, data: { isActive: false } });

    res.json({ success: true, message: `Tenant ${tenant.slug} suspended` });
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants/:id/activate
router.post('/:id/activate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }
    if (tenant.deletedAt) { res.status(409).json({ error: 'Tenant is deleted' }); return; }

    await masterPrisma.tenant.update({ where: { id: tenant.id }, data: { isActive: true } });
    await invalidateTenantCache(tenant.slug);

    res.json({ success: true, message: `Tenant ${tenant.slug} activated` });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/platform/tenants/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { password } = req.body as { password?: string };
    if (!password) { res.status(400).json({ error: 'Admin password is required' }); return; }

    const adminPayload = req.platformAdmin as PlatformJwtPayload;
    const admin = await masterPrisma.platformAdmin.findUnique({ where: { id: adminPayload.adminId } });
    if (!admin) { res.status(401).json({ error: 'Admin not found' }); return; }

    const passwordValid = await bcrypt.compare(password, admin.passwordHash);
    if (!passwordValid) { res.status(401).json({ error: 'Incorrect password' }); return; }

    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }
    if (tenant.deletedAt) { res.status(409).json({ error: 'Tenant already deleted' }); return; }

    await disconnectTenantDb(tenant.slug);
    await invalidateTenantCache(tenant.slug);

    const deprovisionUrl = `${process.env['PROVISIONING_URL']}/deprovision`;
    const result = await axios.post(deprovisionUrl, { slug: tenant.slug }, {
      headers: { 'x-provisioning-secret': process.env['PROVISIONING_SECRET'] },
    });

    if (!result.data.success) {
      res.status(500).json({ error: result.data.error ?? 'Deprovision failed' });
      return;
    }

    res.json({ success: true });
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status ?? 500;
      const message = err.response?.data?.error ?? err.response?.data?.message ?? err.message;
      res.status(status).json({ error: message });
      return;
    }
    next(err);
  }
});

// POST /api/platform/tenants/:id/admin-user
router.post('/:id/admin-user', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, firstName, lastName } = req.body as {
      email: string;
      password: string;
      firstName?: string;
      lastName?: string;
    };

    const trimmedEmail = typeof email === 'string' ? email.trim() : '';
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      res.status(400).json({ error: 'Valid email is required' });
      return;
    }
    if (!password || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters' });
      return;
    }

    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }
    if (tenant.deletedAt) { res.status(409).json({ error: 'Tenant is deleted' }); return; }
    if (!tenant.secretsPath) {
      res.status(400).json({ error: 'Tenant has no database configuration' });
      return;
    }

    const db = await getTenantDb(tenant.slug, tenant.secretsPath);

    const existing = await db.user.findUnique({ where: { email: trimmedEmail } });
    if (existing) {
      res.status(409).json({ error: 'A user with this email already exists in the tenant' });
      return;
    }

    const currentSeats = await activeUserSeatUsage(db);
    if (currentSeats >= tenant.maxUsers) {
      res.status(403).json({
        error: 'User limit reached',
        current: currentSeats,
        limit: tenant.maxUsers,
        message: 'Upgrade the tenant plan before adding users',
      });
      return;
    }

    const hashed = await bcrypt.hash(password, 12);
    const user = await db.user.create({
      data: {
        email: trimmedEmail,
        password: hashed,
        firstName: (typeof firstName === 'string' && firstName.trim()) ? firstName.trim() : 'Admin',
        lastName: (typeof lastName === 'string' && lastName.trim()) ? lastName.trim() : 'User',
        role: 'ADMIN',
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
      },
    });

    await masterPrisma.tenant.update({
      where: { id: tenant.id },
      data: { adminEmail: user.email },
    });
    await invalidateTenantCache(tenant.slug);

    res.status(201).json({
      success: true,
      user,
      adminEmail: user.email,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants/:id/reset-password
router.post('/:id/reset-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { newPassword } = req.body as { newPassword: string };
    if (!newPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters' });
      return;
    }

    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }
    if (!tenant.secretsPath) {
      res.status(400).json({ error: 'Tenant has no database configuration' });
      return;
    }

    const db = await getTenantDb(tenant.slug, tenant.secretsPath);
    const adminUser = await db.user.findFirst({ where: { role: 'ADMIN', isActive: true } });
    if (!adminUser) { res.status(404).json({ error: 'No admin user found in tenant' }); return; }

    const hashed = await bcrypt.hash(newPassword, 12);
    await db.user.update({ where: { id: adminUser.id }, data: { password: hashed } });

    res.json({ success: true, message: `Password updated for ${adminUser.email}` });
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/tenants/:id/impersonate
router.post('/:id/impersonate', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }
    if (!tenant.secretsPath) {
      res.status(400).json({ error: 'Tenant has no database configuration' });
      return;
    }

    const db = await getTenantDb(tenant.slug, tenant.secretsPath);
    const adminUser = await db.user.findFirst({ where: { role: 'ADMIN', isActive: true } });
    if (!adminUser) { res.status(404).json({ error: 'No admin user found in tenant' }); return; }

    const impersonator = (req.platformAdmin as PlatformJwtPayload).email;
    const token = jwt.sign(
      {
        userId: adminUser.id,
        email: adminUser.email,
        role: adminUser.role,
        tenantSlug: tenant.slug,
        impersonatedBy: impersonator,
      },
      process.env['JWT_SECRET']!,
      { expiresIn: '1h' },
    );

    res.json({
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
    if (!tenant) { res.status(404).json({ error: 'Tenant not found' }); return; }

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
        db.user.count({ where: { isActive: true } }),
      ]);
      storageBytes = agg._sum.sizeBytes ?? 0;
      activeUsers  = uc;
    }

    res.json({ currentMonth: current, apiCallsThisMonth: apiCallsNow, loginsThisMonth: loginsNow, storageBytes, activeUsers, featureUsage, history });
  } catch (err) {
    next(err);
  }
});

export default router;
