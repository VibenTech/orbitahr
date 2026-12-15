// Privilege-escalation ceiling: nobody hands out access they don't hold.
// Every way of giving someone permissions (a role's own rules, its parent, a
// copy, an assignment, a position) goes through these checks. Super Admins are
// exempt.
//
// This bounds module:action, not scope: `req.userPermissions` carries no scope,
// so an actor with `leave:view` at 'own' can still author it at 'all'.
import type { PrismaClient } from '@prisma/tenant-client';
import { SUPER_ADMIN_ROLE_NAME } from '@orbitahr/shared-types';
import { dbModuleToModuleId } from '../services/rbacShared';
import { resolveRolePermissions } from './effectivePermissions';

export interface GrantActor {
  isSuperAdmin: boolean;
  /** The actor's own effective `module:action` grants. */
  permissions?: string[];
}

const forbidden = (message: string) => Object.assign(new Error(message), { statusCode: 403 });

export function assertWithinCeiling(actor: GrantActor, granted: { module: string; action: string }[]): void {
  if (actor.isSuperAdmin) return;
  const held = new Set(actor.permissions ?? []);
  const missing = new Set(granted.map((p) => `${p.module}:${p.action}`).filter((key) => !held.has(key)));
  if (missing.size > 0) {
    throw forbidden(`You cannot grant permissions you do not hold yourself: ${[...missing].sort().join(', ')}`);
  }
}

/** Everything the role gives its holder, inherited rules included. */
export async function assertCanGrantRole(actor: GrantActor, roleId: string, db: PrismaClient): Promise<void> {
  if (actor.isSuperAdmin) return;
  assertWithinCeiling(actor, await resolveRolePermissions(roleId, db));
}

export async function assertCanGrantPosition(actor: GrantActor, positionId: string, db: PrismaClient): Promise<void> {
  if (actor.isSuperAdmin) return;
  const rows = await db.positionPermission.findMany({
    where: { positionId, effect: 'ALLOW', position: { deletedAt: null } },
    select: { module: true, action: true },
  });
  assertWithinCeiling(actor, rows.map((r) => ({ module: dbModuleToModuleId(r.module), action: r.action.toLowerCase() })));
}

/**
 * Changing a Super Admin's role, password or sign-in email is for Super Admins:
 * any of them would let a lesser role take the account over.
 */
export async function assertCanManageLogin(actor: GrantActor, targetUserId: string, db: PrismaClient): Promise<void> {
  if (actor.isSuperAdmin) return;
  const isAdmin = await db.roleAssignment.findFirst({
    where: { userId: targetUserId, role: { name: SUPER_ADMIN_ROLE_NAME, isSystem: true, deletedAt: null } },
    select: { id: true },
  });
  if (isAdmin) throw forbidden("Only a Super Admin can change another Super Admin's role, password or email");
}
