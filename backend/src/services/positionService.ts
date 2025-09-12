import { PrismaClient, Prisma } from '@prisma/client';
import type { ApiResponse, PaginatedResponse } from '../types';

const prisma = new PrismaClient();

export interface CreatePositionData {
  title: string;
  description?: string;
  departmentId?: string;
}

export interface UpdatePositionData {
  title?: string;
  description?: string;
  departmentId?: string;
  isActive?: boolean;
}

export interface PositionFilters {
  search?: string;
  isActive?: boolean;
  departmentId?: string;
}

export class PositionService {
  async createPosition(data: CreatePositionData, companyId: string): Promise<ApiResponse<any>> {
    try {
      // Check if position already exists in company
      const existingPosition = await prisma.position.findFirst({
        where: {
          title: data.title,
          companyId
        }
      });

      if (existingPosition) {
        return {
          success: false,
          message: 'Position with this title already exists'
        };
      }

      // Create position
      const position = await prisma.position.create({
        data: {
          title: data.title,
          description: data.description,
          departmentId: data.departmentId,
          companyId,
          isActive: true
        } as any,
        include: {
          department: {
            select: {
              id: true,
              name: true
            }
          },
          _count: {
            select: {
              users: true
            }
          }
        } as any
      });

      return {
        success: true,
        message: 'Position created successfully',
        data: position
      };
    } catch (error) {
      console.error('Error creating position:', error);
      return {
        success: false,
        message: 'Failed to create position',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getPositions(
    companyId: string,
    page: number = 1,
    limit: number = 10,
    filters: PositionFilters = {}
  ): Promise<PaginatedResponse<any>> {
    try {
      const where: Prisma.PositionWhereInput = {
        companyId,
        ...(filters.search && {
          OR: [
            { title: { contains: filters.search, mode: 'insensitive' } },
            { description: { contains: filters.search, mode: 'insensitive' } }
          ]
        }),
        ...(filters.isActive !== undefined && { isActive: filters.isActive }),
        ...(filters.departmentId && { departmentId: filters.departmentId })
      };

      const skip = (page - 1) * limit;
      const [data, total] = await Promise.all([
        prisma.position.findMany({
          where,
          include: {
            department: {
              select: {
                id: true,
                name: true
              }
            },
            _count: {
              select: {
                users: true
              }
            }
          } as any,
          orderBy: { title: 'asc' },
          skip,
          take: limit
        }),
        prisma.position.count({ where })
      ]);

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      };

      return {
        success: true,
        message: 'Positions retrieved successfully',
        data,
        pagination
      };
    } catch (error) {
      console.error('Error getting positions:', error);
      return {
        success: false,
        message: 'Failed to retrieve positions',
        error: error instanceof Error ? error.message : 'Unknown error',
        data: [],
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0
        }
      };
    }
  }

  async getPositionById(positionId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const position = await prisma.position.findFirst({
        where: {
          id: positionId,
          companyId
        },
        include: {
          department: {
            select: {
              id: true,
              name: true
            }
          },
          users: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              isActive: true
            }
          },
          _count: {
            select: {
              users: true
            }
          }
        } as any
      });

      if (!position) {
        return {
          success: false,
          message: 'Position not found'
        };
      }

      return {
        success: true,
        message: 'Position retrieved successfully',
        data: position
      };
    } catch (error) {
      console.error('Error getting position:', error);
      return {
        success: false,
        message: 'Failed to retrieve position',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async updatePosition(
    positionId: string,
    data: UpdatePositionData,
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      // Check if position exists and belongs to company
      const existingPosition = await prisma.position.findFirst({
        where: {
          id: positionId,
          companyId
        }
      });

      if (!existingPosition) {
        return {
          success: false,
          message: 'Position not found'
        };
      }

      // Check if new title conflicts with existing position
      if (data.title && data.title !== existingPosition.title) {
        const titleConflict = await prisma.position.findFirst({
          where: {
            title: data.title,
            companyId,
            id: { not: positionId }
          }
        });

        if (titleConflict) {
          return {
            success: false,
            message: 'Position with this title already exists'
          };
        }
      }

      // Prepare update data
      const updateData: Prisma.PositionUpdateInput = {
        ...(data.title && { title: data.title }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.departmentId !== undefined && { departmentId: data.departmentId }),
        ...(data.isActive !== undefined && { isActive: data.isActive })
      };

      const updatedPosition = await prisma.position.update({
        where: { id: positionId },
        data: updateData,
        include: {
          department: {
            select: {
              id: true,
              name: true
            }
          },
          _count: {
            select: {
              users: true
            }
          }
        } as any
      });

      return {
        success: true,
        message: 'Position updated successfully',
        data: updatedPosition
      };
    } catch (error) {
      console.error('Error updating position:', error);
      return {
        success: false,
        message: 'Failed to update position',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async deletePosition(positionId: string, companyId: string): Promise<ApiResponse<null>> {
    try {
      // Check if position exists and belongs to company
      const existingPosition = await prisma.position.findFirst({
        where: {
          id: positionId,
          companyId
        },
        include: {
          _count: {
            select: {
              users: true
            }
          }
        } as any
      });

      if (!existingPosition) {
        return {
          success: false,
          message: 'Position not found'
        };
      }

      // Check if position has users
      if ((existingPosition as any)._count?.users > 0) {
        return {
          success: false,
          message: 'Cannot delete position with users. Please reassign users first.'
        };
      }

      // Soft delete by setting isActive to false
      await prisma.position.update({
        where: { id: positionId },
        data: { isActive: false } as any
      });

      return {
        success: true,
        message: 'Position deleted successfully'
      };
    } catch (error) {
      console.error('Error deleting position:', error);
      return {
        success: false,
        message: 'Failed to delete position',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
