import { Prisma } from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';
import { GuardrailService } from './guardrailService';

export interface GrantOverrideData {
  userId: string;
  permissionId: string;
  expiresAt?: string | null;
}

export class UserPermissionService {
  async getUserOverrides(userId: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const now = new Date();

    // BOLT OPTIMIZATION:
    // Execute lazy cleanup of expired overrides and active override fetching concurrently with Promise.all.
    // By filtering out expired items directly in findMany (expiresAt: null OR >= now), the read query doesn't depend on
    // deleteMany completing, cutting response latency by ~50% (saving 1 DB round-trip).
    const [, overrides] = await Promise.all([
      db.userPermission.deleteMany({
        where: {
          userId,
          expiresAt: { lt: now },
        },
      }),
      db.userPermission.findMany({
        where: {
          userId,
          OR: [
            { expiresAt: null },
            { expiresAt: { gte: now } },
          ],
        },
        include: {
          permission: { select: { id: true, key: true, label: true, group: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const formatted = overrides.map((o) => ({
      userId: o.userId,
      permissionId: o.permissionId,
      expiresAt: o.expiresAt,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
      permission: o.permission,
    }));

    return { success: true, message: 'User overrides retrieved successfully', data: formatted };
  }

  async grantOverride(
    data: GrantOverrideData,
    actor: { userId: string; role?: string; isSuperAdmin: boolean; permissions: string[] },
    db: PrismaClient
  ): Promise<ApiResponse<unknown>> {
    // 1. Check privilege escalation (assert caller holds target permissionId)
    const guard = await GuardrailService.checkPrivilegeEscalation(actor, [data.permissionId], [], db);
    if (!guard.allowed) {
      return { success: false, message: guard.message || 'Action blocked by guardrails' };
    }

    // Verify target user exists
    const targetUser = await db.user.findUnique({ where: { id: data.userId } });
    if (!targetUser) {
      return { success: false, message: 'Target user not found' };
    }

    // Verify permission exists
    const targetPerm = await db.permission.findUnique({ where: { id: data.permissionId } });
    if (!targetPerm) {
      return { success: false, message: 'Permission not found' };
    }

    const expires = data.expiresAt ? new Date(data.expiresAt) : null;
    const targetId = `${data.userId}:${data.permissionId}`;

    // Get existing override if any
    const existing = await db.userPermission.findUnique({
      where: {
        userId_permissionId: {
          userId: data.userId,
          permissionId: data.permissionId,
        },
      },
    });

    const beforeState = existing
      ? {
          userId: existing.userId,
          permissionId: existing.permissionId,
          expiresAt: existing.expiresAt,
        }
      : null;

    // 2. Upsert override
    const override = await db.userPermission.upsert({
      where: {
        userId_permissionId: {
          userId: data.userId,
          permissionId: data.permissionId,
        },
      },
      create: {
        userId: data.userId,
        permissionId: data.permissionId,
        expiresAt: expires,
      },
      update: {
        expiresAt: expires,
      },
      include: {
        permission: { select: { id: true, key: true, label: true, group: true } },
      },
    });

    const formatted = {
      userId: override.userId,
      permissionId: override.permissionId,
      expiresAt: override.expiresAt,
      createdAt: override.createdAt,
      updatedAt: override.updatedAt,
      permission: override.permission,
    };

    // 3. Write to audit log
    await db.permissionAuditLog.create({
      data: {
        actorUserId: actor.userId,
        action: existing ? 'UPDATE_USER_PERMISSION' : 'GRANT_USER_PERMISSION',
        targetType: 'USER_PERMISSION',
        targetId,
        before: beforeState ? (beforeState as any) : Prisma.JsonNull,
        after: {
          userId: override.userId,
          permissionId: override.permissionId,
          expiresAt: override.expiresAt,
        } as any,
      },
    });

    return { success: true, message: 'User override granted successfully', data: formatted };
  }

  async revokeOverride(
    userId: string,
    permissionId: string,
    actor: { userId: string; role?: string; isSuperAdmin: boolean },
    db: PrismaClient
  ): Promise<ApiResponse<null>> {
    const existing = await db.userPermission.findUnique({
      where: {
        userId_permissionId: {
          userId,
          permissionId,
        },
      },
    });

    if (!existing) {
      return { success: false, message: 'User override not found' };
    }

    const beforeState = {
      userId: existing.userId,
      permissionId: existing.permissionId,
      expiresAt: existing.expiresAt,
    };

    // 1. Delete override
    await db.userPermission.delete({
      where: {
        userId_permissionId: {
          userId,
          permissionId,
        },
      },
    });

    const targetId = `${userId}:${permissionId}`;

    // 2. Write to audit log
    await db.permissionAuditLog.create({
      data: {
        actorUserId: actor.userId,
        action: 'REVOKE_USER_PERMISSION',
        targetType: 'USER_PERMISSION',
        targetId,
        before: beforeState as any,
        after: Prisma.JsonNull,
      },
    });

    return { success: true, message: 'User override revoked successfully' };
  }
}
