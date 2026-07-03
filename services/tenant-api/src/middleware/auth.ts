import type { PrismaClient } from '@prisma/tenant-client';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import { UserRole, type JWTPayload } from '../types';
import { getDb } from '../utils/getDb';
import { hasCompatPermission } from '../permissions/permissionCompat';

// Extend Express Request to carry permissions
declare global {
  namespace Express {
    interface Request {
      userPermissions?: string[];
    }
  }
}
const FALLBACK_ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  [UserRole.ADMIN]: [
    'manage_users',
    'manage_company',
    'view_all_data',
    'manage_payroll',
    'manage_attendance',
    'manage_projects',
    'manage_jobs',
    'view_all_departments',
    'manage_admin_users',
  ],
  [UserRole.MANAGER]: [
    'view_team_data',
    'manage_team_attendance',
    'manage_team_projects',
    'view_team_payroll',
    'manage_department_projects',
    'assign_tasks_to_team'
  ],
  [UserRole.HR]: [
    'manage_employees',
    'manage_attendance',
    'manage_payroll',
    'manage_jobs',
    'view_hr_analytics',
    'view_all_projects',
    'generate_project_reports'
  ],
  [UserRole.EMPLOYEE]: [
    'view_own_data',
    'manage_own_attendance',
    'view_own_payroll',
    'view_assigned_tasks',
    'update_task_status',
    'comment_on_tasks'
  ],
  [UserRole.GUEST]: []
};


function isJwtPayloadShape(raw: unknown): raw is JWTPayload {
  if (raw === null || typeof raw !== 'object') return false;
  const o = raw as Record<string, unknown>;
  if (typeof o.userId !== 'string' || o.userId.trim() === '') return false;
  if (typeof o.email !== 'string' || o.email.trim() === '') return false;
  if (typeof o.tenantSlug !== 'string' || o.tenantSlug.trim() === '') return false;
  if (typeof o.role !== 'string' || !Object.values(UserRole).includes(o.role as UserRole)) return false;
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

    // Verify user still exists and is active; load role permissions in one query
    const db = getDb(req);
    const user = await db.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        role: true,
        roleId: true,
        departmentId: true,
        isActive: true,
        position: {
          select: {
            permissions: { select: { permission: { select: { key: true } } } },
            permissionGroups: {
              select: {
                group: {
                  select: {
                    permissions: { select: { permission: { select: { key: true } } } },
                  },
                },
              },
            },
          },
        },
        roleRef: {
          select: {
            id: true,
            name: true,
            isSuperAdmin: true,
            permissions: { select: { permission: { select: { key: true } } } },
          },
        },
        userPermissions: {
          select: {
            expiresAt: true,
            permission: { select: { key: true } },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      res.status(401).json({ success: false, message: 'Invalid or inactive user' });
      return;
    }

    const positionDirectPerms = user.position?.permissions.map((pp) => pp.permission.key) ?? [];
    const positionGroupPerms = user.position?.permissionGroups?.flatMap(
      (pg) => pg.group.permissions.map((gp) => gp.permission.key)
    ) ?? [];
    const positionPerms = Array.from(new Set([...positionDirectPerms, ...positionGroupPerms]));
    const rolePerms = user.roleRef?.permissions.map((rp) => rp.permission.key) ?? [];
    const fallbackPerms = !user.roleId ? (FALLBACK_ROLE_PERMISSIONS[user.role as UserRole] ?? []) : [];

    const now = new Date();
    const directUserPerms = user.userPermissions
      .filter((up) => !up.expiresAt || up.expiresAt > now)
      .map((up) => up.permission.key);
    
    // Merge permissions from Position, Role, direct overrides, and fallback (Union)
    const allPermissions = Array.from(new Set([...positionPerms, ...rolePerms, ...fallbackPerms, ...directUserPerms]));

    req.user = {
      userId: user.id,
      email: user.email,
      role: user.role,
      roleId: user.roleId ?? user.roleRef?.id ?? '',
      departmentId: user.departmentId,
      permissions: allPermissions,
      tenantSlug: decoded.tenantSlug,
      isSuperAdmin: user.roleRef?.isSuperAdmin ?? false,
    };
    req.userPermissions = allPermissions;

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
/** HR, Manager, or Admin — attendance dashboards and org/team stats. */
export const requireAttendanceOverview = requireRole([
  UserRole.ADMIN,
  UserRole.HR,
  UserRole.MANAGER,
]);
export const requireAnyRole = requireRole([UserRole.ADMIN, UserRole.MANAGER, UserRole.HR, UserRole.EMPLOYEE]);
export const requireEmployee = requireAnyRole;

export const requirePermission = (permission: string) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    if (req.user.role === UserRole.ADMIN || req.user.isSuperAdmin) {
      next();
      return;
    }
    if (!hasCompatPermission(req.userPermissions || [], permission)) {
      res.status(403).json({ success: false, message: 'Insufficient permissions' });
      return;
    }
    next();
  };

// Tenant isolation is enforced by per-tenant DB connection (see getTenantDbMiddleware).
// Do not add a no-op "company" check — use requireSelfOrManagerAccess / requireHR / etc.

export const requireDepartmentAccess = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }

  if (req.user.role === UserRole.ADMIN || req.user.role === UserRole.HR) { next(); return; }

  const rawDept =
    req.params['departmentId'] ??
    req.body?.departmentId ??
    req.query?.departmentId;
  const departmentId = Array.isArray(rawDept) ? rawDept[0] : rawDept;
  if (typeof departmentId !== 'string' || !departmentId.trim()) {
    res.status(400).json({ success: false, message: 'Department ID is required' });
    return;
  }

  const db = getDb(req);
  const user = await db.user.findUnique({
    where: { id: req.user.userId },
    select: { departmentId: true },
  });
  if (user?.departmentId !== departmentId.trim()) {
    res.status(403).json({ success: false, message: 'Access denied: Different department' });
    return;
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

  const targetUserId = (req.params['userId'] ?? req.params['id']) as string | undefined;
  if (!targetUserId || req.user.userId === targetUserId || req.user.role === UserRole.ADMIN) {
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
    if (targetUser?.managerId === req.user.userId) { next(); return; }
  }

  res.status(403).json({ success: false, message: 'Access denied: Insufficient permissions' });
};
