import { Prisma } from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';
import { GuardrailService } from './guardrailService';

export interface CreatePermissionGroupData {
  name: string;
  description?: string;
  permissionIds?: string[];
}

export interface UpdatePermissionGroupData {
  name?: string;
  description?: string;
  permissionIds?: string[];
}

export class PermissionGroupService {
  async getPermissionGroups(
    db: PrismaClient,
    page = 1,
    limit = 10,
    search?: string
  ): Promise<PaginatedResponse<unknown>> {
    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { description: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      db.permissionGroup.findMany({
        where,
        orderBy: { name: 'asc' },
        include: {
          permissions: {
            include: { permission: { select: { id: true, key: true, label: true, group: true } } },
          },
        },
        skip,
        take: limit,
      }),
      db.permissionGroup.count({ where }),
    ]);

    const formatted = data.map((g) => ({
      id: g.id,
      name: g.name,
      description: g.description,
      permissions: g.permissions.map((gp) => gp.permission),
    }));

    return {
      success: true,
      message: 'Permission groups retrieved successfully',
      data: formatted,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getPermissionGroupById(id: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const group = await db.permissionGroup.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permission: { select: { id: true, key: true, label: true, group: true } } },
        },
      },
    });

    if (!group) {
      return { success: false, message: 'Permission group not found' };
    }

    const formatted = {
      id: group.id,
      name: group.name,
      description: group.description,
      permissions: group.permissions.map((gp) => gp.permission),
    };

    return { success: true, message: 'Permission group retrieved successfully', data: formatted };
  }

  async createPermissionGroup(
    data: CreatePermissionGroupData,
    actor: { userId: string; role?: string; isSuperAdmin: boolean; permissions: string[] },
    db: PrismaClient
  ): Promise<ApiResponse<unknown>> {
    // 1. Guardrail check (Privilege escalation)
    if (data.permissionIds && data.permissionIds.length > 0) {
      const guard = await GuardrailService.checkPrivilegeEscalation(actor, data.permissionIds, [], db);
      if (!guard.allowed) {
        return { success: false, message: guard.message || 'Action blocked by guardrails' };
      }
    }

    // 2. Check title uniqueness
    const existing = await db.permissionGroup.findFirst({
      where: { name: { equals: data.name, mode: 'insensitive' } },
    });
    if (existing) {
      return { success: false, message: 'Permission group with this name already exists' };
    }

    // 3. Create permission group
    const group = await db.permissionGroup.create({
      data: {
        name: data.name,
        description: data.description,
        permissions: {
          create: (data.permissionIds ?? []).map((permissionId) => ({ permissionId })),
        },
      },
      include: {
        permissions: {
          include: { permission: { select: { id: true, key: true, label: true, group: true } } },
        },
      },
    });

    const formatted = {
      id: group.id,
      name: group.name,
      description: group.description,
      permissions: group.permissions.map((gp) => gp.permission),
    };

    // 4. Audit logging
    await db.permissionAuditLog.create({
      data: {
        actorUserId: actor.userId,
        action: 'CREATE_PERMISSION_GROUP',
        targetType: 'PERMISSION_GROUP',
        targetId: group.id,
        before: Prisma.JsonNull,
        after: formatted as any,
      },
    });

    return { success: true, message: 'Permission group created successfully', data: formatted };
  }

  async updatePermissionGroup(
    id: string,
    data: UpdatePermissionGroupData,
    actor: { userId: string; role?: string; isSuperAdmin: boolean; permissions: string[] },
    db: PrismaClient
  ): Promise<ApiResponse<unknown>> {
    const existing = await db.permissionGroup.findUnique({
      where: { id },
      include: {
        permissions: { select: { permissionId: true } },
      },
    });

    if (!existing) {
      return { success: false, message: 'Permission group not found' };
    }

    // 1. Guardrail check (Privilege escalation)
    if (data.permissionIds) {
      const guard = await GuardrailService.checkPrivilegeEscalation(actor, data.permissionIds, [], db);
      if (!guard.allowed) {
        return { success: false, message: guard.message || 'Action blocked by guardrails' };
      }
    }

    // 2. Uniqueness check if name changes
    if (data.name && data.name.toLowerCase() !== existing.name.toLowerCase()) {
      const dupe = await db.permissionGroup.findFirst({
        where: { name: { equals: data.name, mode: 'insensitive' } },
      });
      if (dupe) {
        return { success: false, message: 'Permission group with this name already exists' };
      }
    }

    // Form before state
    const beforeState = {
      id: existing.id,
      name: existing.name,
      description: existing.description,
      permissionIds: existing.permissions.map((p) => p.permissionId),
    };

    // 3. Perform update
    const updated = await db.$transaction(async (tx) => {
      if (data.permissionIds !== undefined) {
        await tx.permissionGroupPermission.deleteMany({ where: { groupId: id } });
      }

      return tx.permissionGroup.update({
        where: { id },
        data: {
          ...(data.name !== undefined && { name: data.name }),
          ...(data.description !== undefined && { description: data.description }),
          ...(data.permissionIds !== undefined && {
            permissions: {
              create: data.permissionIds.map((permissionId) => ({ permissionId })),
            },
          }),
        },
        include: {
          permissions: {
            include: { permission: { select: { id: true, key: true, label: true, group: true } } },
          },
        },
      });
    });

    const formatted = {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      permissions: updated.permissions.map((gp) => gp.permission),
    };

    // 4. Audit logging
    await db.permissionAuditLog.create({
      data: {
        actorUserId: actor.userId,
        action: 'UPDATE_PERMISSION_GROUP',
        targetType: 'PERMISSION_GROUP',
        targetId: id,
        before: beforeState as any,
        after: {
          id: updated.id,
          name: updated.name,
          description: updated.description,
          permissionIds: data.permissionIds !== undefined ? data.permissionIds : beforeState.permissionIds,
        } as any,
      },
    });

    return { success: true, message: 'Permission group updated successfully', data: formatted };
  }

  async deletePermissionGroup(
    id: string,
    actor: { userId: string; role?: string; isSuperAdmin: boolean },
    db: PrismaClient
  ): Promise<ApiResponse<null>> {
    const existing = await db.permissionGroup.findUnique({
      where: { id },
      include: {
        permissions: { select: { permissionId: true } },
      },
    });

    if (!existing) {
      return { success: false, message: 'Permission group not found' };
    }

    const beforeState = {
      id: existing.id,
      name: existing.name,
      description: existing.description,
      permissionIds: existing.permissions.map((p) => p.permissionId),
    };

    // Verify group is not currently used by any position
    const positionCount = await db.positionPermissionGroup.count({
      where: { groupId: id },
    });
    if (positionCount > 0) {
      return {
        success: false,
        message: 'Cannot delete a permission group that is linked to positions. Unlink it from positions first.',
      };
    }

    // Delete
    await db.permissionGroup.delete({ where: { id } });

    // Audit logging
    await db.permissionAuditLog.create({
      data: {
        actorUserId: actor.userId,
        action: 'DELETE_PERMISSION_GROUP',
        targetType: 'PERMISSION_GROUP',
        targetId: id,
        before: beforeState as any,
        after: Prisma.JsonNull,
      },
    });

    return { success: true, message: 'Permission group deleted successfully' };
  }
}
