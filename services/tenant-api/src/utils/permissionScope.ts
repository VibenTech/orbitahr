import type { PrismaClient } from '@prisma/tenant-client';
import { resolveEffectivePermissions } from './effectivePermissions';
import { dbModuleToModuleId } from '../services/rbacShared';

/** App-level row-visibility scope, ranked narrowest → widest. */
export type PermissionScope = 'own' | 'team' | 'department' | 'all';

export interface ScopePermissionItem {
  module: string;
  action: string;
  scope: string;
}

/** Maps DB or app scope string to normalized PermissionScope ('own' | 'team' | 'department' | 'all'). */
export function fromDbScope(scope: string): PermissionScope {
  switch (scope.toUpperCase()) {
    case 'OWN': return 'own';
    case 'TEAM': return 'team';
    case 'DEPARTMENT': return 'department';
    default: return 'all'; // WORKSPACE | ORGANIZATION | ALL
  }
}

/**
 * Widest scope the user holds for `module:action` across all roles assigned
 * to them, either org-wide (workspaceId = null) or in the given workspace.
 *
 * Performance optimization (⚡ Bolt):
 * Reuses the cached `EffectivePermissionCache` result from `resolveEffectivePermissions()`
 * instead of running 3–5 recursive un-cached queries walking role assignments, parent
 * roles, and position permissions on every request. If `userPermissions` is already in memory
 * (e.g. from `req.user.detailedPermissions`), zero database queries are executed.
 */
export async function resolveWidestScope(
  userId: string,
  workspaceId: string,
  module: string,
  action: string,
  db: PrismaClient,
  userPermissions?: ScopePermissionItem[],
): Promise<PermissionScope | null> {
  const normModule = dbModuleToModuleId(module);
  const normAction = action.toLowerCase();

  let details = userPermissions;
  if (!details) {
    const resolved = await resolveEffectivePermissions(userId, workspaceId, db);
    details = resolved.detailedPermissions;
  }

  const match = details.find(
    (p) => dbModuleToModuleId(p.module) === normModule && p.action.toLowerCase() === normAction,
  );

  return match ? fromDbScope(match.scope) : null;
}
