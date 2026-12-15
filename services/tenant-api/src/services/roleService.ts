import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { SUPER_ADMIN_ROLE_NAME } from '@orbitahr/shared-types';
import { invalidateEffectivePermissions, resolvePreview } from '../utils/effectivePermissions';
import { assertCanGrantRole, assertCanManageLogin, assertWithinCeiling } from '../utils/grantCeiling';
import {
  fromPermissionRow,
  toPermissionCreateData,
  validatePermissionInput,
  type PermissionInput,
} from './rbacShared';

/* ────────────────────────────────────────────────────────────────────
   Role service — RBAC role catalog + the permission matrix attached to
   each role. Roles are tenant-wide (not workspace-scoped) in the
   current UI; RoleAssignment is what scopes a grant to a workspace.
──────────────────────────────────────────────────────────────────── */

const ROLE_INCLUDE = {
  permissions: {
    select: { module: true, action: true, scope: true, fieldMode: true, fieldList: true },
  },
  _count: { select: { assignments: true } },
} satisfies Prisma.RoleInclude;

type RoleWithRelations = Prisma.RoleGetPayload<{ include: typeof ROLE_INCLUDE }>;

export interface RoleRow {
  id: string;
  name: string;
  description: string | null;
  color: string;
  isSystem: boolean;
  assignedCount: number;
  permissions: PermissionInput[];
  parentRoleId: string | null;
  createdAt: string;
  updatedAt: string;
}

function toRoleRow(r: RoleWithRelations): RoleRow {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    color: r.color,
    isSystem: r.isSystem,
    assignedCount: r._count.assignments,
    permissions: r.permissions.map(fromPermissionRow),
    parentRoleId: r.parentRoleId,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export interface RolePatch {
  name?: string;
  description?: string | null;
  color?: string;
  permissions?: PermissionInput[];
  parentRoleId?: string | null;
}

export interface CreateRoleInput {
  name: string;
  description?: string | null;
  color?: string;
  permissions: PermissionInput[];
  parentRoleId?: string | null;
}

export interface RoleActor {
  userId: string;
  workspaceId: string;
  isSuperAdmin: boolean;
  /** The actor's own effective `module:action` grants — the ceiling for what they may grant. */
  permissions?: string[];
}

/** A parent must exist, be within the actor's own access, and not lead back to the role itself. */
async function assertValidParent(parentRoleId: string, roleId: string | null, actor: RoleActor, db: PrismaClient): Promise<void> {
  const seen = new Set<string>();
  let cursor: string | null = parentRoleId;
  while (cursor && !seen.has(cursor)) {
    if (cursor === roleId) throw Object.assign(new Error('A role cannot inherit from itself, directly or through another role'), { statusCode: 400 });
    seen.add(cursor);
    const parent: { parentRoleId: string | null } | null = await db.role.findFirst({ where: { id: cursor, deletedAt: null }, select: { parentRoleId: true } });
    if (!parent && cursor === parentRoleId) throw Object.assign(new Error('Parent role not found'), { statusCode: 400 });
    cursor = parent?.parentRoleId ?? null;
  }
  await assertCanGrantRole(actor, parentRoleId, db);
}

/** Refuse a change that would take the Super Admin role from its last holder. */
async function assertNotLastSuperAdmin(userId: string, keepRoleId: string | null, db: PrismaClient): Promise<void> {
  const superAdmin = await db.role.findFirst({ where: { name: SUPER_ADMIN_ROLE_NAME, deletedAt: null }, select: { id: true } });
  if (!superAdmin || keepRoleId === superAdmin.id) return;
  const holders = await db.roleAssignment.findMany({
    where: { roleId: superAdmin.id, user: { deletedAt: null } },
    select: { userId: true },
  });
  const ids = new Set(holders.map((h) => h.userId));
  if (ids.has(userId) && ids.size === 1) {
    throw Object.assign(new Error('This is the only Super Admin. Make someone else Super Admin first.'), { statusCode: 409 });
  }
}

export class RoleService {
  async list(db: PrismaClient): Promise<RoleRow[]> {
    const roles = await db.role.findMany({
      where: { deletedAt: null },
      orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }],
      include: ROLE_INCLUDE,
    });
    return roles.map(toRoleRow);
  }

  async getById(id: string, db: PrismaClient): Promise<RoleRow | null> {
    const role = await db.role.findFirst({ where: { id, deletedAt: null }, include: ROLE_INCLUDE });
    return role ? toRoleRow(role) : null;
  }

  async create(input: CreateRoleInput, actor: RoleActor, db: PrismaClient): Promise<RoleRow> {
    if (!input.name?.trim()) throw new Error('Role name is required');
    const existing = await db.role.findFirst({
      where: { name: { equals: input.name.trim(), mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (existing) throw new Error('A role with this name already exists');
    input.permissions.forEach(validatePermissionInput);
    assertWithinCeiling(actor, input.permissions);
    if (input.parentRoleId) await assertValidParent(input.parentRoleId, null, actor, db);

    const role = await db.role.create({
      data: {
        name: input.name.trim(),
        description: input.description ?? null,
        color: input.color ?? 'from-blue-500 to-indigo-600',
        permissions: { create: input.permissions.map(toPermissionCreateData) },
        parentRoleId: input.parentRoleId ?? null,
      },
      include: ROLE_INCLUDE,
    });
    await invalidateEffectivePermissions(db);
    return toRoleRow(role);
  }

  async update(id: string, patch: RolePatch, actor: RoleActor, db: PrismaClient): Promise<RoleRow> {
    const existing = await db.role.findFirst({ where: { id, deletedAt: null }, select: { id: true, name: true, isSystem: true, parentRoleId: true } });
    if (!existing) throw new Error('Role not found');

    // Editing the Super Admin role's grants is a super-admin-only action —
    // otherwise it is a second route to escalation (grant yourself, then assign).
    if (existing.name === SUPER_ADMIN_ROLE_NAME && !actor.isSuperAdmin) {
      throw Object.assign(new Error('Only a Super Admin can modify the Super Admin role'), { statusCode: 403 });
    }

    if (patch.name?.trim() && patch.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
      const conflict = await db.role.findFirst({
        where: { name: { equals: patch.name.trim(), mode: 'insensitive' }, deletedAt: null, id: { not: id } },
        select: { id: true },
      });
      if (conflict) throw new Error('A role with this name already exists');
    }
    if (patch.permissions) {
      patch.permissions.forEach(validatePermissionInput);
      assertWithinCeiling(actor, patch.permissions);
    }

    // The form always sends the parent back, so only a change is a new grant.
    if (patch.parentRoleId && patch.parentRoleId !== existing.parentRoleId) {
      await assertValidParent(patch.parentRoleId, id, actor, db);
    }

    const role = await db.$transaction(async (tx) => {
      if (patch.permissions !== undefined) {
        await tx.permission.deleteMany({ where: { roleId: id } });
      }
      return tx.role.update({
        where: { id },
        data: {
          ...(patch.name?.trim() && { name: patch.name.trim() }),
          ...(patch.description !== undefined && { description: patch.description }),
          ...(patch.color !== undefined && { color: patch.color }),
          ...(patch.permissions !== undefined && {
            permissions: { create: patch.permissions.map(toPermissionCreateData) },
          }),
          ...(patch.parentRoleId !== undefined && { parentRoleId: patch.parentRoleId }),
        },
        include: ROLE_INCLUDE,
      });
    });

    await invalidateEffectivePermissions(db);
    return toRoleRow(role);
  }

  async remove(id: string, db: PrismaClient): Promise<void> {
    const existing = await db.role.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, name: true, isSystem: true, _count: { select: { assignments: true } } },
    });
    if (!existing) throw new Error('Role not found');
    if (existing.isSystem) throw Object.assign(new Error('System roles cannot be deleted'), { statusCode: 403 });
    if (existing._count.assignments > 0) {
      throw Object.assign(new Error('Cannot delete a role that is assigned to users — reassign them first'), { statusCode: 409 });
    }
    const child = await db.role.findFirst({ where: { parentRoleId: id, deletedAt: null }, select: { name: true } });
    if (child) {
      throw Object.assign(new Error(`"${child.name}" inherits from this role — change its parent first`), { statusCode: 409 });
    }
    // Role names are unique per workspace, deleted roles included: rename on the
    // way out so the name can be used again.
    await db.role.update({ where: { id }, data: { deletedAt: new Date(), name: `${existing.name} (deleted ${id.slice(-6)})` } });
    await invalidateEffectivePermissions(db);
  }

  async duplicate(id: string, actor: RoleActor, db: PrismaClient): Promise<RoleRow> {
    const existing = await db.role.findFirst({ where: { id, deletedAt: null }, include: ROLE_INCLUDE });
    if (!existing) throw new Error('Role not found');
    await assertCanGrantRole(actor, id, db);

    let name = `${existing.name} (Copy)`;
    let suffix = 1;
    // eslint-disable-next-line no-await-in-loop
    while (await db.role.findFirst({ where: { name: { equals: name, mode: 'insensitive' }, deletedAt: null }, select: { id: true } })) {
      suffix += 1;
      name = `${existing.name} (Copy ${suffix})`;
    }

    const role = await db.role.create({
      data: {
        name,
        description: existing.description,
        color: existing.color,
        isSystem: false,
        parentRoleId: existing.parentRoleId,
        permissions: {
          create: existing.permissions.map((p) => ({
            module: p.module,
            action: p.action,
            scope: p.scope,
            fieldMode: p.fieldMode,
            fieldList: p.fieldList as Prisma.InputJsonValue,
          })),
        },
      },
      include: ROLE_INCLUDE,
    });
    await invalidateEffectivePermissions(db);
    return toRoleRow(role);
  }

  async assign(input: { userId: string; roleId: string; workspaceId?: string | null }, actor: RoleActor, db: PrismaClient): Promise<void> {
    const role = await db.role.findFirst({ where: { id: input.roleId, deletedAt: null }, select: { id: true, name: true } });
    if (!role) throw new Error('Role not found');
    if (role.name === SUPER_ADMIN_ROLE_NAME && !actor.isSuperAdmin) {
      throw Object.assign(new Error('Only a Super Admin can assign the Super Admin role'), { statusCode: 403 });
    }
    const user = await db.user.findFirst({ where: { id: input.userId, deletedAt: null }, select: { id: true } });
    if (!user) throw new Error('User not found');

    await assertCanManageLogin(actor, input.userId, db);
    await assertCanGrantRole(actor, role.id, db);

    const workspaceId = input.workspaceId !== undefined ? input.workspaceId : actor.workspaceId;
    await assertNotLastSuperAdmin(input.userId, input.roleId, db);

    // Single active role per user — replace any existing assignment, whether
    // it's scoped to this workspace or org-wide (workspaceId null, e.g. from
    // seed data). Matches the same OR the effective-permission resolver uses.
    await db.$transaction([
      db.roleAssignment.deleteMany({
        where: { userId: input.userId, OR: [{ workspaceId: null }, { workspaceId: actor.workspaceId }, ...(workspaceId ? [{ workspaceId }] : [])] },
      }),
      db.roleAssignment.create({
        data: {
          userId: input.userId,
          roleId: input.roleId,
          workspaceId,
          grantedById: actor.userId,
        },
      }),
    ]);
    await invalidateEffectivePermissions(db, { userId: input.userId });
  }

  async unassign(input: { userId: string; roleId: string }, actor: RoleActor, db: PrismaClient): Promise<void> {
    const { workspaceId } = actor;
    await assertCanManageLogin(actor, input.userId, db);
    await assertNotLastSuperAdmin(input.userId, null, db);
    await db.roleAssignment.deleteMany({
      where: { userId: input.userId, roleId: input.roleId, OR: [{ workspaceId: null }, { workspaceId }] },
    });
    await invalidateEffectivePermissions(db, { userId: input.userId });
  }

  async previewEffective(
    roleId: string | undefined,
    positionId: string | undefined,
    db: PrismaClient,
  ): Promise<PermissionInput[]> {
    return resolvePreview(roleId, positionId, db);
  }
}

export const roleService = new RoleService();
