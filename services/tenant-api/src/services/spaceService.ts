import { Prisma } from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';

export interface CreateSpaceData {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
}

export interface UpdateSpaceData {
  name?: string;
  description?: string;
  color?: string;
  icon?: string;
  isActive?: boolean;
}

export interface SpaceFilters {
  search?: string;
  isActive?: boolean;
}

const SPACE_INCLUDE = {
  _count: { select: { projects: true } },
} as const;

export class SpaceService {
  async createSpace(data: CreateSpaceData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.space.findFirst({ where: { name: data.name } });
    if (existing) return { success: false, message: 'Space with this name already exists' };

    const space = await db.space.create({
      data: {
        name: data.name,
        description: data.description,
        color: data.color ?? 'indigo',
        icon: data.icon,
        isActive: true,
      },
      include: SPACE_INCLUDE as any,
    });
    return { success: true, message: 'Space created successfully', data: space };
  }

  async getSpaces(
    page = 1,
    limit = 50, // default higher limit for spaces to list them in sidebar without pagination issues
    filters: SpaceFilters = {},
    db: PrismaClient,
  ): Promise<PaginatedResponse<unknown>> {
    const where: Prisma.SpaceWhereInput = {
      ...(filters.search && {
        OR: [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
        ],
      }),
      ...(filters.isActive !== undefined ? { isActive: filters.isActive } : { isActive: true }),
    };

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      db.space.findMany({ where, include: SPACE_INCLUDE as any, orderBy: { name: 'asc' }, skip, take: limit }),
      db.space.count({ where }),
    ]);

    return {
      success: true,
      message: 'Spaces retrieved successfully',
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getSpaceById(spaceId: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const space = await db.space.findUnique({
      where: { id: spaceId },
      include: {
        ...SPACE_INCLUDE,
        projects: {
          where: { status: { notIn: ['CANCELLED', 'ARCHIVED'] } },
          orderBy: { name: 'asc' },
        },
      } as any,
    });
    if (!space) return { success: false, message: 'Space not found' };
    return { success: true, message: 'Space retrieved successfully', data: space };
  }

  async updateSpace(spaceId: string, data: UpdateSpaceData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.space.findUnique({ where: { id: spaceId } });
    if (!existing) return { success: false, message: 'Space not found' };

    if (data.name && data.name !== existing.name) {
      const nameConflict = await db.space.findFirst({ where: { name: data.name, id: { not: spaceId } } });
      if (nameConflict) return { success: false, message: 'Space with this name already exists' };
    }

    const updateData: Prisma.SpaceUpdateInput = {
      ...(data.name && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.color !== undefined && { color: data.color }),
      ...(data.icon !== undefined && { icon: data.icon }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
    };

    const updated = await db.space.update({ where: { id: spaceId }, data: updateData, include: SPACE_INCLUDE as any });
    return { success: true, message: 'Space updated successfully', data: updated };
  }

  async deleteSpace(spaceId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await db.space.findUnique({
      where: { id: spaceId },
      include: { _count: { select: { projects: true } } } as any,
    });
    if (!existing) return { success: false, message: 'Space not found' };

    // Deactivate space and set its projects spaceId to null or delete projects? Let's soft delete the space or transactionally update
    await db.$transaction(async (tx) => {
      // Detach projects from space
      await tx.project.updateMany({
        where: { spaceId },
        data: { spaceId: null },
      });

      // Soft delete/deactivate space
      await tx.space.update({
        where: { id: spaceId },
        data: { isActive: false },
      });
    });

    return { success: true, message: 'Space deleted successfully' };
  }
}
