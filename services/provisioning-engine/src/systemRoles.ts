import type { PermissionAction, PermissionScope, RbacModule } from '@prisma/tenant-client';
import { buildSystemRoles, SUPER_ADMIN_ROLE_NAME, type SeedRole } from '@orbitahr/shared-types';

type SeedPermission = SeedRole['permissions'][number];

/** "all" means the whole organization for Super Admin, and one workspace for everyone else. */
function toScope(scope: SeedPermission['scope'], roleName: string): PermissionScope {
  if (scope === 'own') return 'OWN';
  if (scope === 'team') return 'TEAM';
  return roleName === SUPER_ADMIN_ROLE_NAME ? 'ALL' : 'WORKSPACE';
}

function toFieldMode(mode: SeedPermission['fieldMode']): 'ALL' | 'INCLUDE' | 'EXCLUDE' {
  if (mode === 'include') return 'INCLUDE';
  if (mode === 'exclude') return 'EXCLUDE';
  return 'ALL';
}

/** Default roles for a new tenant, ready to write to its database. */
export function systemRoleRows() {
  return buildSystemRoles().map((role) => ({
    name: role.name,
    description: role.description,
    color: role.color,
    isSystem: role.isSystem,
    permissions: role.permissions.map((p) => ({
      module: p.module.replace(/-/g, '_') as RbacModule,
      action: p.action.toUpperCase() as PermissionAction,
      scope: toScope(p.scope, role.name),
      fieldMode: toFieldMode(p.fieldMode),
      fieldList: p.fieldList ?? [],
    })),
  }));
}
