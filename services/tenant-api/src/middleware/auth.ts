import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import type { JWTPayload } from '../types';
import { canonicalRole, collectPermissions, isSuperAdminRole } from '../services/authService';
import { getDb } from '../utils/getDb';

// Extend Express Request to carry permissions
declare global {
  namespace Express {
    interface Request {
      userPermissions?: string[];
    }
  }
}

function isJwtPayloadShape(raw: unknown): raw is JWTPayload {
  if (raw === null || typeof raw !== 'object') return false;
  const o = raw as Record<string, unknown>;
  if (typeof o.userId !== 'string' || o.userId.trim() === '') return false;
  if (typeof o.email !== 'string' || o.email.trim() === '') return false;
  if (typeof o.tenantSlug !== 'string' || o.tenantSlug.trim() === '') return false;
  return true;
}

export const authenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    let token: string | undefined;
    if (typeof authHeader === 'string') {
      const m = /^Bearer\s+(\S+)/i.exec(authHeader.trim());
      token = m ? m[1] : undefined;
    }

    if (!token) {
      res.status(401).json({ success: false, message: 'Access token required' });
      return;
    }

    const decodedUnknown: unknown = jwt.verify(token, config.jwtSecret);
    if (!isJwtPayloadShape(decodedUnknown)) {
      res.status(401).json({ success: false, message: 'Invalid token' });
      return;
    }
    const decoded = decodedUnknown;

    const headerSlugRaw = req.headers['x-tenant-slug'];
    const headerSlug =
      typeof headerSlugRaw === 'string' ? headerSlugRaw.trim() : headerSlugRaw?.[0]?.trim();

    if (!decoded.tenantSlug || !headerSlug || decoded.tenantSlug !== headerSlug) {
      res.status(403).json({ success: false, message: 'Token is not valid for this workspace' });
      return;
    }

    // Verify user still exists and is active; load roles + permissions in one query.
    // Permissions are never trusted from the JWT.
    const db = getDb(req);
    const user = await db.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        status: true,
        deletedAt: true,
        employee: { select: { id: true, departmentId: true } },
        roleAssignments: {
          select: {
            role: {
              select: {
                id: true,
                name: true,
                isSystem: true,
                permissions: { select: { module: true, action: true } },
              },
            },
          },
        },
      },
    });

    if (!user || user.status !== 'active' || user.deletedAt) {
      res.status(401).json({ success: false, message: 'Invalid or inactive user' });
      return;
    }

    const permissions = collectPermissions(user);
    const primaryRole = user.roleAssignments[0]?.role;
    const isSuperAdmin = user.roleAssignments.some((a) => isSuperAdminRole(a.role));

    req.user = {
      userId: user.id,
      email: user.email,
      role: primaryRole ? canonicalRole(primaryRole.name) : 'EMPLOYEE',
      roleName: primaryRole?.name ?? '',
      roleId: primaryRole?.id ?? '',
      employeeId: user.employee?.id ?? null,
      departmentId: user.employee?.departmentId ?? null,
      permissions,
      tenantSlug: decoded.tenantSlug,
      isSuperAdmin,
    };
    req.userPermissions = permissions;

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ success: false, message: 'Invalid token' });
      return;
    }
    res.status(500).json({ success: false, message: 'Authentication error' });
  }
};

/** Require a single `${module}:${action}` permission. Super admins bypass. */
export const requirePermission = (permission: string) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    if (req.user.isSuperAdmin) {
      next();
      return;
    }
    if (!req.userPermissions?.includes(permission)) {
      res.status(403).json({ success: false, message: 'Insufficient permissions' });
      return;
    }
    next();
  };

/** Require any of the given `${module}:${action}` permissions. Super admins bypass. */
export const requireAnyPermission = (permissions: string[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    if (req.user.isSuperAdmin) {
      next();
      return;
    }
    const hasAny = permissions.some((p) => req.userPermissions?.includes(p));
    if (!hasAny) {
      res.status(403).json({ success: false, message: 'Insufficient permissions' });
      return;
    }
    next();
  };

// Tenant isolation is enforced by per-tenant DB connection (see getTenantDbMiddleware).
