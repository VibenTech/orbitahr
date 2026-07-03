import type { PrismaClient } from '@prisma/tenant-client';
import { hasCompatPermission } from '../permissions/permissionCompat';

export class GuardrailService {
  /**
   * Asserts that the actor is not attempting to assign permissions they do not possess.
   * Bypassed if actor has role === 'ADMIN' or isSuperAdmin === true.
   */
  static async checkPrivilegeEscalation(
    actor: { userId: string; role: string; isSuperAdmin: boolean; permissions: string[] },
    targetPermissionIds: string[],
    targetPermissionGroupIds: string[],
    db: PrismaClient
  ): Promise<{ allowed: boolean; message?: string }> {
    if (actor.role === 'ADMIN' || actor.isSuperAdmin) {
      return { allowed: true };
    }

    // 1. Gather all requested permission keys from targetPermissionIds
    let requestedKeys: string[] = [];
    if (targetPermissionIds && targetPermissionIds.length > 0) {
      const perms = await db.permission.findMany({
        where: { id: { in: targetPermissionIds } },
        select: { key: true }
      });
      requestedKeys.push(...perms.map(p => p.key));
    }

    // 2. Gather all permission keys from targetPermissionGroupIds
    if (targetPermissionGroupIds && targetPermissionGroupIds.length > 0) {
      const groupPerms = await db.permissionGroupPermission.findMany({
        where: { groupId: { in: targetPermissionGroupIds } },
        select: { permission: { select: { key: true } } }
      });
      requestedKeys.push(...groupPerms.map(gp => gp.permission.key));
    }

    // Deduplicate requested keys
    requestedKeys = Array.from(new Set(requestedKeys));

    // 3. Verify actor possesses every single requested key (using hasCompatPermission helper)
    for (const key of requestedKeys) {
      if (!hasCompatPermission(actor.permissions, key)) {
        return {
          allowed: false,
          message: `Privilege escalation: You cannot delegate permission '${key}' because you do not possess it.`
        };
      }
    }

    return { allowed: true };
  }

  /**
   * Asserts that a role modification is valid.
   * - System roles cannot be updated or deleted at the API layer.
   * - A role update/demotion must not remove the last active isSuperAdmin.
   */
  static async checkRoleMutation(
    roleId: string,
    mutationType: 'UPDATE' | 'DELETE',
    updateData: { label?: string; isSuperAdmin?: boolean } | null,
    db: PrismaClient
  ): Promise<{ allowed: boolean; message?: string }> {
    const role = await db.role.findUnique({
      where: { id: roleId },
      select: { isSystem: true, isSuperAdmin: true }
    });

    if (!role) {
      return { allowed: false, message: 'Role not found' };
    }

    // Reject modifications to system roles
    if (role.isSystem) {
      return { allowed: false, message: 'System roles cannot be modified or deleted at the API layer.' };
    }

    // Reject demoting the role if it holds the last active super admin
    if (mutationType === 'UPDATE' && updateData && role.isSuperAdmin && updateData.isSuperAdmin === false) {
      const activeSuperAdmins = await db.user.count({
        where: {
          isActive: true,
          OR: [
            { roleRef: { isSuperAdmin: true } },
            { role: 'ADMIN' }
          ]
        }
      });

      if (activeSuperAdmins <= 1) {
        // Double check if this role is currently assigned to any active user
        const roleUsersCount = await db.user.count({
          where: { roleId, isActive: true }
        });
        if (roleUsersCount > 0) {
          return { allowed: false, message: 'Cannot demote this role as it would leave the system with no active super-admins.' };
        }
      }
    }

    return { allowed: true };
  }

  /**
   * Asserts that a user deactivation, deletion, or role change does not leave the system without active super-admins.
   */
  static async checkUserDeactivationOrRoleChange(
    targetUserId: string,
    activeWillBe: boolean,
    newRoleId: string | null | undefined,
    db: PrismaClient
  ): Promise<{ allowed: boolean; message?: string }> {
    const targetUser = await db.user.findUnique({
      where: { id: targetUserId },
      select: {
        isActive: true,
        role: true,
        roleRef: { select: { isSuperAdmin: true } }
      }
    });

    if (!targetUser) {
      return { allowed: false, message: 'User not found' };
    }

    const isCurrentlySuperAdmin = targetUser.role === 'ADMIN' || targetUser.roleRef?.isSuperAdmin === true;

    if (!isCurrentlySuperAdmin || !targetUser.isActive) {
      return { allowed: true }; // Not currently an active super admin, no risk of removing the last one
    }

    // If they are deactivating or changing role to a non-super-admin role, check if they are the last active super admin
    let roleWillBeSuperAdmin = false;
    if (newRoleId) {
      const newRole = await db.role.findUnique({
        where: { id: newRoleId },
        select: { isSuperAdmin: true }
      });
      if (newRole?.isSuperAdmin) {
        roleWillBeSuperAdmin = true;
      }
    }

    const isDemotingOrDeactivating = !activeWillBe || (!roleWillBeSuperAdmin && newRoleId !== undefined);

    if (isDemotingOrDeactivating) {
      const activeSuperAdmins = await db.user.count({
        where: {
          isActive: true,
          OR: [
            { roleRef: { isSuperAdmin: true } },
            { role: 'ADMIN' }
          ]
        }
      });

      if (activeSuperAdmins <= 1) {
        return { allowed: false, message: 'Cannot deactivate or demote the last active super-admin user.' };
      }
    }

    return { allowed: true };
  }
}
