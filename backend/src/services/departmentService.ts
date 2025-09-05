import { PrismaClient, Prisma } from '@prisma/client';
import type { ApiResponse, PaginatedResponse } from '../types';

const prisma = new PrismaClient();

export interface CreateDepartmentData {
  name: string;
  description?: string;
  managerId?: string;
}

export interface UpdateDepartmentData {
  name?: string;
  description?: string;
  managerId?: string;
  isActive?: boolean;
}

export interface DepartmentFilters {
  search?: string;
  isActive?: boolean;
}

export class DepartmentService {
  async createDepartment(data: CreateDepartmentData, companyId: string, createdBy: string): Promise<ApiResponse<any>> {
    try {
      // Check if department already exists in company
      const existingDepartment = await prisma.department.findFirst({
        where: {
          name: data.name,
          companyId
        }
      });

      if (existingDepartment) {
        return {
          success: false,
          message: 'Department with this name already exists'
        };
      }

      // Create department
      const department = await prisma.department.create({
        data: {
          name: data.name,
          description: data.description,
          managerId: data.managerId,
          companyId,
          isActive: true
        } as any,
        include: {
          manager: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true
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
        message: 'Department created successfully',
        data: department
      };
    } catch (error) {
      console.error('Error creating department:', error);
      return {
        success: false,
        message: 'Failed to create department',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getDepartments(
    companyId: string,
    page: number = 1,
    limit: number = 10,
    filters: DepartmentFilters = {}
  ): Promise<PaginatedResponse<any>> {
    try {
      const where: Prisma.DepartmentWhereInput = {
        companyId,
        ...(filters.search && {
          OR: [
            { name: { contains: filters.search, mode: 'insensitive' } },
            { description: { contains: filters.search, mode: 'insensitive' } }
          ]
        }),
        ...(filters.isActive !== undefined && { isActive: filters.isActive })
      };

      const skip = (page - 1) * limit;
      const [data, total] = await Promise.all([
        prisma.department.findMany({
          where,
          include: {
            manager: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true
              }
            },
            _count: {
              select: {
                users: true
              }
            }
          } as any,
          orderBy: { name: 'asc' },
          skip,
          take: limit
        }),
        prisma.department.count({ where })
      ]);

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      };

      return {
        success: true,
        message: 'Departments retrieved successfully',
        data,
        pagination
      };
    } catch (error) {
      console.error('Error getting departments:', error);
      return {
        success: false,
        message: 'Failed to retrieve departments',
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

  async getDepartmentById(departmentId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const department = await prisma.department.findFirst({
        where: {
          id: departmentId,
          companyId
        },
        include: {
          manager: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true
            }
          },
          users: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              position: true,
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

      if (!department) {
        return {
          success: false,
          message: 'Department not found'
        };
      }

      return {
        success: true,
        message: 'Department retrieved successfully',
        data: department
      };
    } catch (error) {
      console.error('Error getting department:', error);
      return {
        success: false,
        message: 'Failed to retrieve department',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async updateDepartment(
    departmentId: string,
    data: UpdateDepartmentData,
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      // Check if department exists and belongs to company
      const existingDepartment = await prisma.department.findFirst({
        where: {
          id: departmentId,
          companyId
        }
      });

      if (!existingDepartment) {
        return {
          success: false,
          message: 'Department not found'
        };
      }

      // Check if new name conflicts with existing department
      if (data.name && data.name !== existingDepartment.name) {
        const nameConflict = await prisma.department.findFirst({
          where: {
            name: data.name,
            companyId,
            id: { not: departmentId }
          }
        });

        if (nameConflict) {
          return {
            success: false,
            message: 'Department with this name already exists'
          };
        }
      }

      // Prepare update data
      const updateData: Prisma.DepartmentUpdateInput = {
        ...(data.name && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.managerId !== undefined && { managerId: data.managerId }),
        ...(data.isActive !== undefined && { isActive: data.isActive })
      };

      const updatedDepartment = await prisma.department.update({
        where: { id: departmentId },
        data: updateData,
        include: {
          manager: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true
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
        message: 'Department updated successfully',
        data: updatedDepartment
      };
    } catch (error) {
      console.error('Error updating department:', error);
      return {
        success: false,
        message: 'Failed to update department',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async deleteDepartment(departmentId: string, companyId: string): Promise<ApiResponse<null>> {
    try {
      // Check if department exists and belongs to company
      const existingDepartment = await prisma.department.findFirst({
        where: {
          id: departmentId,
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

      if (!existingDepartment) {
        return {
          success: false,
          message: 'Department not found'
        };
      }

      // Check if department has users
      if ((existingDepartment as any)._count?.users > 0) {
        return {
          success: false,
          message: 'Cannot delete department with users. Please reassign users first.'
        };
      }

      // Soft delete by setting isActive to false
      await prisma.department.update({
        where: { id: departmentId },
        data: { isActive: false } as any
      });

      return {
        success: true,
        message: 'Department deleted successfully'
      };
    } catch (error) {
      console.error('Error deleting department:', error);
      return {
        success: false,
        message: 'Failed to delete department',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getDepartmentManagers(companyId: string): Promise<ApiResponse<any[]>> {
    try {
      const managers = await prisma.user.findMany({
        where: {
          companyId,
          role: {
            in: ['ADMIN', 'MANAGER', 'HR']
          },
          isActive: true
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          position: true
        },
        orderBy: [
          { role: 'asc' },
          { firstName: 'asc' }
        ]
      });

      return {
        success: true,
        message: 'Department managers retrieved successfully',
        data: managers
      };
    } catch (error) {
      console.error('Error getting department managers:', error);
      return {
        success: false,
        message: 'Failed to retrieve department managers',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
