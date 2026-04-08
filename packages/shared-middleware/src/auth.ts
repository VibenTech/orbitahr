import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import type { JwtPayload, PlatformJwtPayload } from '@worksyncpro/shared-types';

/**
 * Verify a tenant user JWT.
 * Reads JWT_SECRET from env.
 * Attaches decoded payload to req.user.
 */
export function authenticateTenantJwt(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  const token = authHeader.slice(7);
  const secret = process.env['JWT_SECRET'];
  if (!secret) {
    res.status(500).json({ error: 'JWT_SECRET not configured' });
    return;
  }

  try {
    const payload = jwt.verify(token, secret) as JwtPayload;

    // Basic shape validation
    if (!payload.userId || !payload.email || !payload.role || !payload.tenantSlug) {
      res.status(401).json({ error: 'Invalid token payload' });
      return;
    }

    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Verify a platform admin JWT.
 * Reads PLATFORM_JWT_SECRET from env.
 * Attaches decoded payload to req.platformAdmin.
 */
export function authenticatePlatformJwt(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' });
    return;
  }

  const token = authHeader.slice(7);
  const secret = process.env['PLATFORM_JWT_SECRET'];
  if (!secret) {
    res.status(500).json({ error: 'PLATFORM_JWT_SECRET not configured' });
    return;
  }

  try {
    const payload = jwt.verify(token, secret) as PlatformJwtPayload;

    if (!payload.adminId || !payload.email || payload.role !== 'SUPER_ADMIN') {
      res.status(401).json({ error: 'Invalid platform token payload' });
      return;
    }

    req.platformAdmin = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired platform token' });
  }
}

/**
 * Require one of the given tenant user roles.
 * Must run after authenticateTenantJwt.
 */
export function requireRole(...roles: Array<'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE'>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    if (!roles.includes(req.user.role as 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE')) {
      res.status(403).json({
        error: 'Insufficient permissions',
        required: roles,
        current: req.user.role,
      });
      return;
    }

    next();
  };
}
