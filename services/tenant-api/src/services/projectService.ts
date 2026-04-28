import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';

export interface CreateProjectData {
  name: string;
  description?: string;
  status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
  startDate?: string;
  endDate?: string;
  budget?: number;
  departmentId?: string;
}

export interface UpdateProjectData {
  name?: string;
  description?: string;
  status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
  startDate?: string;
  endDate?: string;
  budget?: number;
  departmentId?: string;
}

export interface ProjectFilters {
  search?: string;
  status?: string;
  departmentId?: string;
}

const PROJECT_INCLUDE = {
  department: { select: { id: true, name: true } },
  createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
  _count: { select: { tasks: true, users: true } },
} as const;

export class ProjectService {
  async createProject(data: CreateProjectData, createdById: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const project = await db.project.create({
      data: {
        name: data.name,
        description: data.description,
        status: (data.status ?? 'PLANNING') as any,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        budget: data.budget ?? null,
        departmentId: data.departmentId ?? null,
        createdById,
      },
      include: PROJECT_INCLUDE as any,
    });
    return { success: true, message: 'Project created successfully', data: project };
  }

  async getProjects(page = 1, limit = 20, filters: ProjectFilters = {}, db: PrismaClient): Promise<PaginatedResponse<unknown>> {
    const where: any = {};
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    if (filters.status) where.status = filters.status;
    if (filters.departmentId) where.departmentId = filters.departmentId;

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      db.project.findMany({ where, include: PROJECT_INCLUDE as any, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      db.project.count({ where }),
    ]);
    return {
      success: true,
      message: 'Projects retrieved successfully',
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getProjectById(projectId: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        ...PROJECT_INCLUDE,
        tasks: { orderBy: { createdAt: 'desc' }, take: 50 },
        users: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
          },
        },
      } as any,
    });
    if (!project) return { success: false, message: 'Project not found' };
    return { success: true, message: 'Project retrieved successfully', data: project };
  }

  async updateProject(projectId: string, data: UpdateProjectData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.project.findUnique({ where: { id: projectId } });
    if (!existing) return { success: false, message: 'Project not found' };

    const updated = await db.project.update({
      where: { id: projectId },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.status && { status: data.status as any }),
        ...(data.startDate !== undefined && { startDate: data.startDate ? new Date(data.startDate) : null }),
        ...(data.endDate !== undefined && { endDate: data.endDate ? new Date(data.endDate) : null }),
        ...(data.budget !== undefined && { budget: data.budget ?? null }),
        ...(data.departmentId !== undefined && { departmentId: data.departmentId ?? null }),
      },
      include: PROJECT_INCLUDE as any,
    });
    return { success: true, message: 'Project updated successfully', data: updated };
  }

  async deleteProject(projectId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await db.project.findUnique({ where: { id: projectId } });
    if (!existing) return { success: false, message: 'Project not found' };
    await db.project.delete({ where: { id: projectId } });
    return { success: true, message: 'Project deleted successfully' };
  }
}
