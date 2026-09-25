import type { Request } from 'express';
import { resolveWidestScope, type PermissionScope } from './permissionScope';
import { getDb } from './getDb';
import { dbModuleToModuleId } from '../services/rbacShared';

/* ────────────────────────────────────────────────────────────────────
   Row-level (own/team/department/all) narrowing for endpoints keyed by
   employeeId — the same second RBAC layer employeeController enforces
   inline, extracted so sibling modules that hang off an employee (e.g.
   employee-compensation) enforce it identically instead of stopping at
   the coarse module:action gate.
──────────────────────────────────────────────────────────────────── */

export interface EmployeeScopeContext {
  scope: PermissionScope;
  /** Employee ids the caller may touch — null when scope is 'all' (no narrowing). */
  employeeIds: string[] | null;
}

/** Resolves the caller's employee row scope for `module:action`.
 *  Returns null when they hold no such permission at all. */
export async function resolveEmployeeScope(
  req: Request,
  module: string,
  action: string,
): Promise<EmployeeScopeContext | null> {
  const user = req.user!;
  if (user.isSuperAdmin) return { scope: 'all', employeeIds: null };

  // If detailed permissions are directly attached to the session user, honor the permission's scope
  const normModule = dbModuleToModuleId(module);
  const normAction = action.toLowerCase();
  const directPerm = user.detailedPermissions?.find(
    (p) => dbModuleToModuleId(p.module) === normModule && p.action.toLowerCase() === normAction,
  );
  const scope = directPerm
    ? (directPerm.scope as PermissionScope)
    : await resolveWidestScope(
        user.userId,
        user.workspaceId!,
        module,
        action,
        getDb(req),
        user.detailedPermissions,
      );

  if (!scope) return null;
  if (scope === 'all') return { scope, employeeIds: null };

  const db = getDb(req);
  const workspaceId = user.workspaceId!;
  // A caller with no employee record of their own can only ever match nothing.
  const self = user.employeeId ?? '__none__';

  if (scope === 'own') return { scope, employeeIds: [self] };

  if (scope === 'team') {
    const reports = await db.employee.findMany({
      where: { workspaceId, managerId: self, deletedAt: null },
      select: { id: true },
    });
    return { scope, employeeIds: [self, ...reports.map((r) => r.id)] };
  }

  // department
  if (!user.departmentId) return { scope, employeeIds: [self] };
  const peers = await db.employee.findMany({
    where: { workspaceId, departmentId: user.departmentId, deletedAt: null },
    select: { id: true },
  });
  return { scope, employeeIds: [self, ...peers.map((p) => p.id)] };
}

export function isEmployeeInScope(ctx: EmployeeScopeContext, employeeId: string | null | undefined): boolean {
  if (ctx.employeeIds === null) return true;
  return !!employeeId && ctx.employeeIds.includes(employeeId);
}
