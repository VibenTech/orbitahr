import { Prisma } from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';

export interface CreatePositionData {
  title: string;
  description?: string;
  departmentId?: string;
  permissions?: string[];
}

export interface UpdatePositionData {
  title?: string;
  description?: string;
  departmentId?: string;
  isActive?: boolean;
  permissions?: string[];
}

export interface PositionFilters {
  search?: string;
  isActive?: boolean;
  departmentId?: string;
}

const POS_INCLUDE = {
  department: { select: { id: true, name: true } },
  _count: { select: { users: true } },
} as const;

export class PositionService {
  async createPosition(data: CreatePositionData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.position.findFirst({ where: { title: data.title } });
    if (existing) return { success: false, message: 'Position with this title already exists' };

    const position = await db.position.create({
      data: {
        title: data.title,
        description: data.description,
        departmentId: data.departmentId,
        permissions: data.permissions ?? [],
        isActive: true,
      },
      include: POS_INCLUDE as any,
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
    };

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      db.position.findMany({ where, include: POS_INCLUDE as any, orderBy: { title: 'asc' }, skip, take: limit }),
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
      } as any,
    });
    if (!position) return { success: false, message: 'Position not found' };
    return { success: true, message: 'Position retrieved successfully', data: position };
  }

  async updatePosition(positionId: string, data: UpdatePositionData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.position.findUnique({ where: { id: positionId } });
    if (!existing) return { success: false, message: 'Position not found' };

    if (data.title && data.title !== existing.title) {
      const conflict = await db.position.findFirst({ where: { title: data.title, id: { not: positionId } } });
      if (conflict) return { success: false, message: 'Position with this title already exists' };
    }

    const updateData: Prisma.PositionUpdateInput = {
      ...(data.title && { title: data.title }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.departmentId !== undefined && { departmentId: data.departmentId }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.permissions !== undefined && { permissions: data.permissions }),
    };

    const updated = await db.position.update({ where: { id: positionId }, data: updateData, include: POS_INCLUDE as any });
    return { success: true, message: 'Position updated successfully', data: updated };
  }

  async deletePosition(positionId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await db.position.findUnique({
      where: { id: positionId },
      include: { _count: { select: { users: true } } } as any,
    });
    if (!existing) return { success: false, message: 'Position not found' };
    if ((existing as any)._count?.users > 0) {
      return { success: false, message: 'Cannot delete position with users. Please reassign users first.' };
    }
    await db.position.update({ where: { id: positionId }, data: { isActive: false } as any });
    return { success: true, message: 'Position deleted successfully' };
  }
}
