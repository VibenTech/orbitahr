import { Router } from 'express';
import axios from 'axios';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { masterPrisma } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { getTenantDb, disconnectTenantDb, invalidateTenantCache } from '@worksyncpro/shared-middleware';
import type { PlatformJwtPayload } from '@worksyncpro/shared-types';

const router = Router();
router.use(requirePlatformAuth);

// GET /api/platform/tenants
router.get('/', async (_req, res) => {
  const tenants = await masterPrisma.tenant.findMany({ orderBy: { createdAt: 'desc' } });

  // Fetch user counts from each active tenant DB (deleted tenants have no DB)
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
});

// GET /api/platform/tenants/:id
router.get('/:id', async (req, res) => {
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
});

// POST /api/platform/tenants
router.post('/', async (req, res) => {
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
});

// PUT /api/platform/tenants/:id
router.put('/:id', async (req, res) => {
  const { plan, features, isActive, maxUsers, customDomain } = req.body as {
    plan?: string; features?: string[]; isActive?: boolean; maxUsers?: number; customDomain?: string;
  };

  const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
  if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }

  // If suspending, disconnect tenant DB client and invalidate cache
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

  // Invalidate cache after any update
  await invalidateTenantCache(tenant.slug);

  res.json(updated);
});

// POST /api/platform/tenants/:id/suspend
router.post('/:id/suspend', async (req, res) => {
  const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
  if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }
  if (tenant.deletedAt) { res.status(409).json({ error: 'Tenant is deleted' }); return; }

  await disconnectTenantDb(tenant.slug);
  await invalidateTenantCache(tenant.slug);
  await masterPrisma.tenant.update({ where: { id: tenant.id }, data: { isActive: false } });

  res.json({ success: true, message: `Tenant ${tenant.slug} suspended` });
});

// POST /api/platform/tenants/:id/activate
router.post('/:id/activate', async (req, res) => {
  const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
  if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }
  if (tenant.deletedAt) { res.status(409).json({ error: 'Tenant is deleted' }); return; }

  await masterPrisma.tenant.update({ where: { id: tenant.id }, data: { isActive: true } });
  await invalidateTenantCache(tenant.slug);

  res.json({ success: true, message: `Tenant ${tenant.slug} activated` });
});

// DELETE /api/platform/tenants/:id
router.delete('/:id', async (req, res) => {
  const { password } = req.body as { password?: string };
  if (!password) { res.status(400).json({ error: 'Admin password is required' }); return; }

  // Verify the calling admin's password before allowing deletion
  const adminPayload = req.platformAdmin as PlatformJwtPayload;
  const admin = await masterPrisma.platformAdmin.findUnique({ where: { id: adminPayload.adminId } });
  if (!admin) { res.status(401).json({ error: 'Admin not found' }); return; }

  const passwordValid = await bcrypt.compare(password, admin.passwordHash);
  if (!passwordValid) { res.status(401).json({ error: 'Incorrect password' }); return; }

  const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
  if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }
  if (tenant.deletedAt) { res.status(409).json({ error: 'Tenant already deleted' }); return; }

  // Disconnect client + invalidate cache before DB is dropped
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
});

// POST /api/platform/tenants/:id/reset-password
router.post('/:id/reset-password', async (req, res) => {
  try {
    const { newPassword } = req.body as { newPassword: string };
    if (!newPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters' });
      return;
    }

    const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
    if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }

    const db = await getTenantDb(tenant.slug, tenant.secretsPath);
    const adminUser = await db.user.findFirst({ where: { role: 'ADMIN', isActive: true } });
    if (!adminUser) { res.status(404).json({ error: 'No admin user found in tenant' }); return; }

    const hashed = await bcrypt.hash(newPassword, 12);
    await db.user.update({ where: { id: adminUser.id }, data: { password: hashed } });

    res.json({ success: true, message: `Password updated for ${adminUser.email}` });
  } catch (err) {
    console.error('[reset-password]', err);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// POST /api/platform/tenants/:id/impersonate
router.post('/:id/impersonate', async (req, res) => {
  const tenant = await masterPrisma.tenant.findUnique({ where: { id: req.params['id'] } });
  if (!tenant) { res.status(404).json({ error: 'Not found' }); return; }

  // Find admin user in tenant DB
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
});

export default router;
