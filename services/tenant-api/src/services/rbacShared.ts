import type { FieldMode as PrismaFieldMode, PermissionAction, PermissionScope, RbacModule } from '@prisma/tenant-client';
import { RBAC_ACTIONS, RBAC_MODULE_IDS, rbacModuleSupportsAction, type RbacAction } from '@orbitahr/shared-types';

/* ────────────────────────────────────────────────────────────────────
   Shared RBAC mapping — converts between the UI's lowercase Permission
   shape (module/action/scope/fields) and the Prisma Permission /
   PositionPermission rows (uppercase enums, fieldList as Json).
   Used by roleService, positionService, and effectivePermissions.
──────────────────────────────────────────────────────────────────── */

export type RbacScope = 'own' | 'team' | 'department' | 'all';
export type RbacFieldMode = 'all' | 'include' | 'exclude';

export interface PermissionInput {
  module: string;
  action: RbacAction;
  scope: RbacScope;
  fields: { mode: RbacFieldMode; list: string[] };
}

export interface PermissionRowLike {
  module: string;
  action: string;
  scope: string;
  fieldMode: string;
  fieldList: unknown;
}

const ACTION_TO_DB: Record<RbacAction, PermissionAction> = {
  view: 'VIEW',
  create: 'CREATE',
  edit: 'EDIT',
  delete: 'DELETE',
  approve: 'APPROVE',
  export: 'EXPORT',
  import: 'IMPORT',
};

const ACTION_FROM_DB: Record<string, RbacAction> = {
  VIEW: 'view',
  CREATE: 'create',
  EDIT: 'edit',
  DELETE: 'delete',
  APPROVE: 'approve',
  EXPORT: 'export',
  IMPORT: 'import',
  // MANAGE exists in the Prisma enum but isn't exposed by the RBAC admin UI yet.
  MANAGE: 'edit',
};

const SCOPE_TO_DB: Record<RbacScope, PermissionScope> = { own: 'OWN', team: 'TEAM', department: 'DEPARTMENT', all: 'ALL' };

const SCOPE_FROM_DB: Record<string, RbacScope> = {
  OWN: 'own',
  TEAM: 'team',
  DEPARTMENT: 'department',
  // WORKSPACE/ORGANIZATION have no distinct enforcement in a per-workspace
  // tenant DB (every query is already isolated to req.user.workspaceId), so
  // they fold to 'all'. The admin UI never writes them; they can only arrive
  // from a seed/migration. 'department' IS a first-class, enforced scope.
  WORKSPACE: 'all',
  ORGANIZATION: 'all',
  ALL: 'all',
};

const FIELD_MODE_TO_DB: Record<RbacFieldMode, PrismaFieldMode> = { all: 'ALL', include: 'INCLUDE', exclude: 'EXCLUDE' };

const FIELD_MODE_FROM_DB: Record<string, RbacFieldMode> = { ALL: 'all', INCLUDE: 'include', EXCLUDE: 'exclude' };

export function toDbAction(a: RbacAction): PermissionAction {
  return ACTION_TO_DB[a];
}

export function toDbScope(s: RbacScope): PermissionScope {
  return SCOPE_TO_DB[s];
}

export function toDbFieldMode(m: RbacFieldMode): PrismaFieldMode {
  return FIELD_MODE_TO_DB[m];
}

/**
 * Prisma enum members can't contain hyphens, so modules like `leave-encashment`
 * are declared as `leave_encashment @map("leave-encashment")` in schema.prisma.
 * The DB stores the hyphenated form, but Prisma Client always surfaces the
 * underscored enum identifier in JS — so every module read off a Permission
 * row must be converted back to the canonical hyphenated RBAC_MODULE_IDS form.
 */
export function dbModuleToModuleId(dbModule: string): string {
  return dbModule.replace(/_/g, '-');
}

/** Inverse of dbModuleToModuleId — canonical hyphenated id -> Prisma enum identifier. */
function moduleIdToDbModule(moduleId: string): string {
  return moduleId.replace(/-/g, '_');
}

export function fromPermissionRow(p: PermissionRowLike): PermissionInput {
  return {
    module: dbModuleToModuleId(p.module),
    action: ACTION_FROM_DB[p.action] ?? 'view',
    scope: SCOPE_FROM_DB[p.scope] ?? 'all',
    fields: {
      mode: FIELD_MODE_FROM_DB[p.fieldMode] ?? 'all',
      list: Array.isArray(p.fieldList) ? p.fieldList.filter((f): f is string => typeof f === 'string') : [],
    },
  };
}

export function validatePermissionInput(p: PermissionInput): void {
  if (!(RBAC_MODULE_IDS as readonly string[]).includes(p.module)) {
    throw new Error(`Unknown module: ${p.module}`);
  }
  if (!(RBAC_ACTIONS as readonly string[]).includes(p.action)) {
    throw new Error(`Unknown action: ${p.action}`);
  }
  if (!rbacModuleSupportsAction(p.module, p.action)) {
    throw new Error(`Action "${p.action}" is not available on module "${p.module}"`);
  }
  if (!['own', 'team', 'department', 'all'].includes(p.scope)) {
    throw new Error(`Invalid scope: ${p.scope}`);
  }
  if (!p.fields || !['all', 'include', 'exclude'].includes(p.fields.mode)) {
    throw new Error(`Invalid field mode: ${p.fields?.mode}`);
  }
  if (!Array.isArray(p.fields.list) || !p.fields.list.every((f) => typeof f === 'string')) {
    throw new Error('fields.list must be an array of strings');
  }
}

export function toPermissionCreateData(p: PermissionInput) {
  return {
    // Safe to cast: every caller runs validatePermissionInput() (which
    // checks p.module against RBAC_MODULE_IDS) before this is called.
    module: moduleIdToDbModule(p.module) as RbacModule,
    action: toDbAction(p.action),
    scope: toDbScope(p.scope),
    fieldMode: toDbFieldMode(p.fields.mode),
    fieldList: p.fields.list,
  };
}
