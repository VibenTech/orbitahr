import { Prisma } from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';

export interface CreatePositionData {
  title: string;
  description?: string;
  departmentId?: string | null;
  roleId?: string | null;
  permissionIds?: string[];
  permissionGroupIds?: string[];
}

export interface UpdatePositionData {
  title?: string;
  description?: string;
  departmentId?: string | null;
  roleId?: string | null;
  isActive?: boolean;
  permissionIds?: string[];
  permissionGroupIds?: string[];
  version?: number;
}

export interface PositionFilters {
  search?: string;
  isActive?: boolean;
  departmentId?: string;
  roleId?: string;
}

const POS_INCLUDE = {
  department: { select: { id: true, name: true } },
  role: { select: { id: true, name: true, label: true } },
  permissions: {
    include: { permission: { select: { id: true, key: true, label: true, group: true } } },
  },
  permissionGroups: {
    include: { group: { select: { id: true, name: true, description: true } } },
  },
  _count: { select: { users: true } },
} as const;

export class PositionService {
  async createPosition(data: CreatePositionData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.position.findFirst({ where: { title: { equals: data.title, mode: 'insensitive' } } });
    if (existing) return { success: false, message: 'Position with this title already exists' };

    const position = await db.position.create({
      data: {
        title: data.title,
        description: data.description,
        departmentId: data.departmentId ?? null,
        roleId: data.roleId ?? null,
        isActive: true,
        permissions: {
          create: (data.permissionIds ?? []).map((permissionId) => ({ permissionId })),
        },
        permissionGroups: {
          create: (data.permissionGroupIds ?? []).map((groupId) => ({ groupId })),
        },
      },
      include: POS_INCLUDE,
    });
    return { success: true, message: 'Position created successfully', data: position };
  }

  async getPositions(
    page = 1,
    limit = 10,
    filters: PositionFilters = {},
    db: PrismaClient,
  ): Promise<PaginatedResponse<unknown>> {
    const where: Prisma.PositionWhereInput = {
      ...(filters.search && {
        OR: [
          { title: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
        ],
      }),
      ...(filters.isActive !== undefined && { isActive: filters.isActive }),
      ...(filters.departmentId && { departmentId: filters.departmentId }),
      ...(filters.roleId && { roleId: filters.roleId }),
    };

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      db.position.findMany({ where, include: POS_INCLUDE, orderBy: { title: 'asc' }, skip, take: limit }),
      db.position.count({ where }),
    ]);

    return {
      success: true,
      message: 'Positions retrieved successfully',
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getPositionById(positionId: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const position = await db.position.findUnique({
      where: { id: positionId },
      include: {
        ...POS_INCLUDE,
        users: { select: { id: true, firstName: true, lastName: true, email: true, role: true, isActive: true } },
      },
    });
    if (!position) return { success: false, message: 'Position not found' };
    return { success: true, message: 'Position retrieved successfully', data: position };
  }

  async updatePosition(positionId: string, data: UpdatePositionData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.position.findUnique({ where: { id: positionId } });
    if (!existing) return { success: false, message: 'Position not found' };

    if (data.version !== undefined && existing.version !== data.version) {
      return { success: false, message: 'Conflict: Position was modified by another user' } as any;
    }

    if (data.title && data.title !== existing.title) {
      const conflict = await db.position.findFirst({ where: { title: { equals: data.title, mode: 'insensitive' }, id: { not: positionId } } });
      if (conflict) return { success: false, message: 'Position with this title already exists' };
    }

    const baseUpdate: Prisma.PositionUpdateInput = {
      ...(data.title && { title: data.title }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.departmentId !== undefined && { departmentId: data.departmentId }),
      ...(data.roleId !== undefined && { roleId: data.roleId }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      version: { increment: 1 },
    };

    if (data.permissionIds !== undefined) {
      // Replace permission set atomically
      await db.$transaction([
        db.positionPermission.deleteMany({ where: { positionId } }),
        db.positionPermission.createMany({
          data: data.permissionIds.map((permissionId) => ({ positionId, permissionId })),
          skipDuplicates: true,
        }),
      ]);
    }

    if (data.permissionGroupIds !== undefined) {
      // Replace permission group set atomically
      await db.$transaction([
        db.positionPermissionGroup.deleteMany({ where: { positionId } }),
        db.positionPermissionGroup.createMany({
          data: data.permissionGroupIds.map((groupId) => ({ positionId, groupId })),
          skipDuplicates: true,
        }),
      ]);
    }

    const updated = await db.position.update({ where: { id: positionId }, data: baseUpdate, include: POS_INCLUDE });
    return { success: true, message: 'Position updated successfully', data: updated };
  }

  async deletePosition(positionId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await db.position.findUnique({
      where: { id: positionId },
      include: { _count: { select: { users: true } } },
    });
    if (!existing) return { success: false, message: 'Position not found' };
    if ((existing as any)._count?.users > 0) {
      return { success: false, message: 'Cannot delete position with assigned users. Reassign users first.' };
    }
    await db.position.delete({ where: { id: positionId } });
    return { success: true, message: 'Position deleted successfully' };
  }
}
