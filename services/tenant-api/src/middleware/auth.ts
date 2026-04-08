import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import { UserRole, type JWTPayload } from '../types';
import type { PrismaClient } from '@prisma/tenant-client';

// Augment Express Request for tenant-api
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: UserRole;
        tenantSlug: string;
      };
    }
  }
}

function getDb(req: Request): PrismaClient {
  if (!req.db) throw new Error('Tenant DB not initialized — resolveTenantMiddleware must run first');
  return req.db as PrismaClient;
}

export const authenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];

    if (!token) {
      res.status(401).json({ success: false, message: 'Access token required' });
      return;
    }

    const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;

    // Verify user still exists and is active in this tenant's DB
    const db = getDb(req);
    const user = await db.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, email: true, role: true, isActive: true },
    });

    if (!user || !user.isActive) {
      res.status(401).json({ success: false, message: 'Invalid or inactive user' });
      return;
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      tenantSlug: decoded.tenantSlug,
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ success: false, message: 'Invalid token' });
      return;
    }
    res.status(500).json({ success: false, message: 'Authentication error' });
  }
};

export const requireRole = (allowedRoles: UserRole[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ success: false, message: 'Insufficient permissions' });
      return;
    }
    next();
  };

export const requireAdmin = requireRole([UserRole.ADMIN]);
export const requireHR = requireRole([UserRole.ADMIN, UserRole.HR]);
export const requireManager = requireRole([UserRole.ADMIN, UserRole.MANAGER]);
export const requireManagerOrAdmin = requireRole([UserRole.ADMIN, UserRole.MANAGER]);
export const requireAnyRole = requireRole([UserRole.ADMIN, UserRole.MANAGER, UserRole.HR, UserRole.EMPLOYEE]);
export const requireEmployee = requireAnyRole;

// Tenant isolation is guaranteed by the DB connection itself — no companyId check needed.
// requireSameCompany is replaced by the per-tenant DB middleware.
export const requireSameCompany = (_req: Request, _res: Response, next: NextFunction): void => next();

export const requireDepartmentAccess = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }

  if (req.user.role === UserRole.ADMIN) { next(); return; }

  const departmentId = req.params['departmentId'] ?? req.body.departmentId;
  if (departmentId) {
    const db = getDb(req);
    const user = await db.user.findUnique({
      where: { id: req.user.id },
      select: { departmentId: true },
    });
    if (user?.departmentId !== departmentId) {
      res.status(403).json({ success: false, message: 'Access denied: Different department' });
      return;
    }
  }
  next();
};

export const requireSelfOrManagerAccess = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }

  const targetUserId = req.params['userId'] ?? req.params['id'];
  if (!targetUserId || req.user.id === targetUserId || req.user.role === UserRole.ADMIN) {
    next(); return;
  }

  const db = getDb(req);

  if (req.user.role === UserRole.HR) {
    // HR can access all users in this tenant
    const exists = await db.user.findUnique({ where: { id: targetUserId }, select: { id: true } });
    if (exists) { next(); return; }
  }

  if (req.user.role === UserRole.MANAGER) {
    const targetUser = await db.user.findUnique({
      where: { id: targetUserId },
      select: { managerId: true },
    });
    if (targetUser?.managerId === req.user.id) { next(); return; }
  }

  res.status(403).json({ success: false, message: 'Access denied: Insufficient permissions' });
};
