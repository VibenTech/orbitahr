import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { masterPrisma } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { platformOk } from '../utils/platformJson';
import type { PlatformJwtPayload } from '@orbitahr/shared-types';
import { loadPlatformAccessProfile } from '../middleware/requirePlatformPermission';
import { platformFail } from '../utils/platformJson';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// POST /api/platform/auth/login
router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body as { email: string; password: string };

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  const admin = await masterPrisma.platformAdmin.findUnique({ where: { email } });
  if (!admin || !admin.isActive) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(password, admin.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  await masterPrisma.platformAdmin.update({
    where: { id: admin.id },
    data: { lastLoginAt: new Date() },
  });

  const payload: PlatformJwtPayload = {
    adminId: admin.id,
    email: admin.email,
    role: 'SUPER_ADMIN',
  };

  const secret = process.env['PLATFORM_JWT_SECRET']!;
  const token = jwt.sign(payload, secret, { expiresIn: '8h' });

  res.json({ token, admin: { id: admin.id, email: admin.email, name: admin.name } });
});

// GET /api/platform/auth/me
router.get('/me', requirePlatformAuth, async (req, res, next) => {
  try {
    const adminId = req.platformAdmin?.adminId;
    if (!adminId) return platformFail(res, 401, 'Authentication required');
    const profile = await loadPlatformAccessProfile(adminId);
    if (!profile) return platformFail(res, 403, 'Active platform admin account required');
    platformOk(res, { admin: { ...profile.admin, roles: profile.roles, permissions: profile.permissions } });
  } catch (error) { next(error); }
});

export default router;
