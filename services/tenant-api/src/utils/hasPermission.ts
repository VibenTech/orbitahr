import { UserRole } from '../types';
import { hasCompatPermission } from '../permissions/permissionCompat';

/**
 * Minimal user shape needed for permission checks inside controllers/services.
 * Matches the subset of req.user that is always populated after authenticateToken.
 */
export interface PermissionUser {
  userId: string;
  role: string;
  isSuperAdmin?: boolean;
  permissions?: string[];
  departmentId?: string | null;
}

/**
 * Synchronous permission check for use **inside** controllers and services.
 *
 * Mirrors the exact same logic as the `requirePermission` middleware:
 *  1. ADMIN role or isSuperAdmin → always granted.
 *  2. Otherwise, check the user's effective permission list (including
 *     compat-mapped coarse→granular expansions).
 *
 * @example
 * if (!hasPermission(req.user!, 'jobs:create')) {
 *   return res.status(403).json({ success: false, message: 'Insufficient permissions' });
 * }
 */
export function hasPermission(user: PermissionUser, permission: string): boolean {
  if (user.role === UserRole.ADMIN || user.role === 'ADMIN' || user.isSuperAdmin) return true;
  if (!user.permissions) {
    if (user.role === 'HR') {
      return !permission.startsWith('roles:') && !permission.startsWith('settings:');
    }
    if (user.role === 'MANAGER') {
      return [
        'attendance:view_team', 'attendance:approve_team',
        'leave:view_team', 'leave:approve_team',
        'projects:view', 'projects:create', 'projects:edit',
        'jobs:edit'
      ].includes(permission);
    }
    if (user.role === 'EMPLOYEE') {
      return [
        'attendance:view_own', 'leave:view_own', 'payroll:view_own', 'assets:view'
      ].includes(permission);
    }
  }
  return hasCompatPermission(user.permissions || [], permission);
}
