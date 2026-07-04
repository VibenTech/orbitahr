import { Prisma } from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';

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

function mapDepartment(dept: any) {
  if (!dept) return dept;
  const mapped = { ...dept };
  if (mapped.manager) {
    mapped.manager = {
      ...mapped.manager,
      role: mapped.manager.roleRef?.name || '',
    };
  }
  if (mapped.users) {
    mapped.users = mapped.users.map((u: any) => ({
      ...u,
      role: u.roleRef?.name || '',
    }));
  }
  return mapped;
}

const DEPT_INCLUDE = {
  manager: { select: { id: true, firstName: true, lastName: true, email: true, roleRef: { select: { name: true } } } },
  _count: { select: { users: true } },
} as const;

export class DepartmentService {
  async createDepartment(data: CreateDepartmentData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.department.findFirst({ where: { name: data.name } });
    if (existing) return { success: false, message: 'Department with this name already exists' };

    const department = await db.department.create({
      data: { name: data.name, description: data.description, managerId: data.managerId, isActive: true },
      include: DEPT_INCLUDE as any,
    });
    return { success: true, message: 'Department created successfully', data: mapDepartment(department) };
  }

  async getDepartments(
    page = 1,
    limit = 10,
    filters: DepartmentFilters = {},
    db: PrismaClient,
  ): Promise<PaginatedResponse<unknown>> {
    const where: Prisma.DepartmentWhereInput = {
      ...(filters.search && {
        OR: [
          { name: { contains: filters.search, mode: 'insensitive' } },
          { description: { contains: filters.search, mode: 'insensitive' } },
        ],
      }),
      ...(filters.isActive !== undefined && { isActive: filters.isActive }),
    };

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      db.department.findMany({ where, include: DEPT_INCLUDE as any, orderBy: { name: 'asc' }, skip, take: limit }),
      db.department.count({ where }),
    ]);

    return {
      success: true,
      message: 'Departments retrieved successfully',
      data: data.map(mapDepartment),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getDepartmentById(departmentId: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const department = await db.department.findUnique({
      where: { id: departmentId },
      include: {
        ...DEPT_INCLUDE,
        users: { select: { id: true, firstName: true, lastName: true, email: true, roleRef: { select: { name: true } }, isActive: true } },
      } as any,
    });
    if (!department) return { success: false, message: 'Department not found' };
    return { success: true, message: 'Department retrieved successfully', data: mapDepartment(department) };
  }

  async updateDepartment(departmentId: string, data: UpdateDepartmentData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.department.findUnique({ where: { id: departmentId } });
    if (!existing) return { success: false, message: 'Department not found' };

    if (data.name && data.name !== existing.name) {
      const nameConflict = await db.department.findFirst({ where: { name: data.name, id: { not: departmentId } } });
      if (nameConflict) return { success: false, message: 'Department with this name already exists' };
    }

    const updateData: Prisma.DepartmentUpdateInput = {
      ...(data.name && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.managerId !== undefined && { managerId: data.managerId }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
    };

    const updated = await db.department.update({ where: { id: departmentId }, data: updateData, include: DEPT_INCLUDE as any });
    return { success: true, message: 'Department updated successfully', data: mapDepartment(updated) };
  }

  async deleteDepartment(departmentId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await db.department.findUnique({
      where: { id: departmentId },
      include: { _count: { select: { users: true, projects: true, positions: true } } } as any,
    });
    if (!existing) return { success: false, message: 'Department not found' };
    if ((existing as any)._count?.users > 0) {
      return { success: false, message: 'Cannot delete department with users. Please reassign users first.' };
    }

    await db.$transaction(async (tx) => {
      // Remove projects under this department. Project -> tasks/comments/task_users
      // are deleted automatically via existing onDelete: Cascade relations.
      await tx.project.deleteMany({ where: { departmentId } });

      // Deactivate and detach positions that belonged to the deleted department.
      await tx.position.updateMany({
        where: { departmentId },
        data: { isActive: false, departmentId: null } as any,
      });

      // Soft delete department itself.
      await tx.department.update({ where: { id: departmentId }, data: { isActive: false } as any });
    });

    return { success: true, message: 'Department deleted successfully with related records cleanup' };
  }

  async getDepartmentManagers(db: PrismaClient): Promise<ApiResponse<unknown[]>> {
    const managers = await db.user.findMany({
      where: {
        roleRef: {
          name: {
            in: ['ADMIN', 'MANAGER', 'HR'],
          },
        },
        isActive: true,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        roleRef: {
          select: {
            name: true,
          },
        },
      },
      orderBy: [{ roleRef: { name: 'asc' } }, { firstName: 'asc' }],
    });
    const formatted = managers.map((user: any) => ({
      ...user,
      role: user.roleRef?.name || '',
    }));
    return { success: true, message: 'Department managers retrieved successfully', data: formatted };
  }
}
