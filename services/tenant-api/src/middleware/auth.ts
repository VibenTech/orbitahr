import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { planIncludesModule } from '@orbitahr/shared-types';
import { config } from '../config/server';
import type { JWTPayload } from '../types';
import { canonicalRole } from '../services/authService';
import { resolveEffectivePermissions } from '../utils/effectivePermissions';
import { getDb } from '../utils/getDb';
import { auditService } from '../services/auditService';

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
  if (typeof o.workspaceId !== 'string' || o.workspaceId.trim() === '') return false;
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

    // Verify the user still exists, is active, and still holds an ACTIVE
    // membership in the token's workspace. Permissions are never trusted
    // from the JWT — resolved per request (cache-backed).
    const db = getDb(req);
    const user = await db.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        status: true,
        deletedAt: true,
        memberships: {
          where: {
            workspaceId: decoded.workspaceId,
            status: 'ACTIVE',
            deletedAt: null,
            workspace: { deletedAt: null },
          },
          select: { id: true },
        },
        employees: {
          where: { workspaceId: decoded.workspaceId },
          select: { id: true, departmentId: true, deletedAt: true },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE' || user.deletedAt) {
      res.status(401).json({ success: false, message: 'Invalid or inactive user' });
      return;
    }
    if (user.memberships.length === 0) {
      res.status(403).json({ success: false, message: 'Workspace access revoked' });
      return;
    }
    if (user.employees[0]?.deletedAt) {
      res.status(403).json({
        success: false,
        message: 'Your employee account has been removed. Please contact your administrator for assistance.',
      });
      return;
    }

    const resolved = await resolveEffectivePermissions(user.id, decoded.workspaceId, db);
    const employee = user.employees[0] ?? null;

    req.user = {
      userId: user.id,
      email: user.email,
      role: resolved.primaryRole ? canonicalRole(resolved.primaryRole.name) : 'EMPLOYEE',
      roleName: resolved.primaryRole?.name ?? '',
      roleId: resolved.primaryRole?.id ?? '',
      employeeId: employee?.id ?? null,
      departmentId: employee?.departmentId ?? null,
      workspaceId: decoded.workspaceId,
      permissions: resolved.permissions,
      detailedPermissions: resolved.detailedPermissions,
      tenantSlug: decoded.tenantSlug,
      isSuperAdmin: resolved.isSuperAdmin,
    };
    req.userPermissions = resolved.permissions;

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ success: false, message: 'Invalid token' });
      return;
    }
    res.status(500).json({ success: false, message: 'Authentication error' });
  }
};

/** Fire-and-forget audit entry for a permission denial. Module is taken from
 *  the first `module:action` string so the log is filterable by resource. */
function logDenial(req: Request, permissions: string[]): void {
  if (!req.db) return;
  const resource = permissions[0]?.split(':')[0] ?? 'unknown';
  auditService
    .log(
      getDb(req),
      auditService.fromReq(req),
      'PermissionDenied',
      resource,
      undefined,
      `Denied [${permissions.join(', ')}] on ${req.method} ${req.originalUrl}`,
      'WARNING',
    )
    .catch(() => null);
}

const inPlan = (req: Request, module: string): boolean =>
  // Every /api route has already been through requireActiveTenant, which refuses a missing tenant.
  !req.tenant || planIncludesModule(module, req.tenant.features);

function refuseNotInPlan(res: Response): void {
  res.status(403).json({
    success: false,
    code: 'FEATURE_NOT_IN_PLAN',
    message: "This module isn't included in your company's plan. Please contact your administrator.",
  });
}

/**
 * The company's plan must include the module. requirePermission and
 * requireAnyPermission already check this; use it on routes of a module that
 * are open to every signed-in user. Nobody bypasses the plan, Super Admins included.
 */
export const requireModuleInPlan = (module: string) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (inPlan(req, module)) next();
    else refuseNotInPlan(res);
  };

/** Require a single `${module}:${action}` permission, in a module the plan includes. Super admins bypass the permission only. */
export const requirePermission = (permission: string) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    if (!inPlan(req, permission.split(':')[0]!)) {
      refuseNotInPlan(res);
      return;
    }
    if (req.user.isSuperAdmin) {
      next();
      return;
    }
    if (!req.userPermissions?.includes(permission)) {
      logDenial(req, [permission]);
      res.status(403).json({ success: false, message: 'Insufficient permissions' });
      return;
    }
    next();
  };

/** Require any of the given `${module}:${action}` permissions, in modules the plan includes. Super admins bypass the permissions only. */
export const requireAnyPermission = (permissions: string[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    // Only grants in modules the plan includes count towards "any of".
    const available = permissions.filter((p) => inPlan(req, p.split(':')[0]!));
    if (available.length === 0) {
      refuseNotInPlan(res);
      return;
    }
    if (req.user.isSuperAdmin) {
      next();
      return;
    }
    const hasAny = available.some((p) => req.userPermissions?.includes(p));
    if (!hasAny) {
      logDenial(req, permissions);
      res.status(403).json({ success: false, message: 'Insufficient permissions' });
      return;
    }
    next();
  };

// Tenant isolation is enforced by per-tenant DB connection (see getTenantDbMiddleware).
