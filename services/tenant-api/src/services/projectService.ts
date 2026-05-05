import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';

export interface KanbanColumn {
  id: string;       // unique slug used as task.status value
  label: string;    // display name
  color: string;    // tailwind color name: gray | blue | yellow | green | red | purple | orange | pink
  position: number; // sort order
}

const DEFAULT_COLUMNS: KanbanColumn[] = [
  { id: 'TODO',        label: 'To Do',       color: 'gray',   position: 0 },
  { id: 'IN_PROGRESS', label: 'In Progress', color: 'blue',   position: 1 },
  { id: 'REVIEW',      label: 'Review',      color: 'yellow', position: 2 },
  { id: 'COMPLETED',   label: 'Done',        color: 'green',  position: 3 },
];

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
  kanbanColumns?: KanbanColumn[];
}

export interface AddProjectMemberData {
  userId: string;
  role?: string;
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

function parseColumns(raw: unknown): KanbanColumn[] {
  if (Array.isArray(raw) && raw.length > 0) return raw as KanbanColumn[];
  return DEFAULT_COLUMNS;
}

export class ProjectService {
  async createProject(data: CreateProjectData, createdById: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const project = await (db.project as any).create({
      data: {
        name: data.name,
        description: data.description,
        status: (data.status ?? 'PLANNING') as any,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        budget: data.budget ?? null,
        departmentId: data.departmentId ?? null,
        createdById,
        kanbanColumns: DEFAULT_COLUMNS as any,
      },
      include: PROJECT_INCLUDE as any,
    });
    return { success: true, message: 'Project created successfully', data: { ...project, kanbanColumns: parseColumns(project.kanbanColumns) } };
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
    const [rows, total] = await Promise.all([
      (db.project as any).findMany({ where, include: PROJECT_INCLUDE as any, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      db.project.count({ where }),
    ]);
    const data = rows.map((p: any) => ({ ...p, kanbanColumns: parseColumns(p.kanbanColumns) }));
    return {
      success: true,
      message: 'Projects retrieved successfully',
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getProjectById(projectId: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const project = await (db.project as any).findUnique({
      where: { id: projectId },
      include: {
        ...PROJECT_INCLUDE,
        tasks: { orderBy: { createdAt: 'asc' } },
        users: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
          },
        },
      } as any,
    });
    if (!project) return { success: false, message: 'Project not found' };
    return {
      success: true,
      message: 'Project retrieved successfully',
      data: { ...project, kanbanColumns: parseColumns(project.kanbanColumns) },
    };
  }

  async updateProject(projectId: string, data: UpdateProjectData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.project.findUnique({ where: { id: projectId } });
    if (!existing) return { success: false, message: 'Project not found' };

    const updated = await (db.project as any).update({
      where: { id: projectId },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.status && { status: data.status as any }),
        ...(data.startDate !== undefined && { startDate: data.startDate ? new Date(data.startDate) : null }),
        ...(data.endDate !== undefined && { endDate: data.endDate ? new Date(data.endDate) : null }),
        ...(data.budget !== undefined && { budget: data.budget ?? null }),
        ...(data.departmentId !== undefined && { departmentId: data.departmentId ?? null }),
        ...(data.kanbanColumns !== undefined && { kanbanColumns: data.kanbanColumns as any }),
      },
      include: PROJECT_INCLUDE as any,
    });
    return {
      success: true,
      message: 'Project updated successfully',
      data: { ...updated, kanbanColumns: parseColumns(updated.kanbanColumns) },
    };
  }

  async deleteProject(projectId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await db.project.findUnique({ where: { id: projectId } });
    if (!existing) return { success: false, message: 'Project not found' };
    await db.project.delete({ where: { id: projectId } });
    return { success: true, message: 'Project deleted successfully' };
  }

  async addProjectMember(
    projectId: string,
    data: AddProjectMemberData,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const project = await db.project.findUnique({ where: { id: projectId }, select: { id: true } });
    if (!project) return { success: false, message: 'Project not found' };

    const user = await db.user.findUnique({
      where: { id: data.userId },
      select: { id: true, isActive: true },
    });
    if (!user || !user.isActive) return { success: false, message: 'User not found or inactive' };

    const existing = await db.projectUser.findUnique({
      where: { projectId_userId: { projectId, userId: data.userId } },
    });
    if (existing) return { success: false, message: 'User is already a project member' };

    await db.projectUser.create({
      data: {
        projectId,
        userId: data.userId,
        role: data.role ?? 'MEMBER',
      },
    });

    const refreshed = await this.getProjectById(projectId, db);
    if (!refreshed.success) return refreshed;
    return { success: true, message: 'Project member added successfully', data: refreshed.data };
  }

  async removeProjectMember(
    projectId: string,
    userId: string,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const project = await db.project.findUnique({ where: { id: projectId }, select: { id: true } });
    if (!project) return { success: false, message: 'Project not found' };

    const membership = await db.projectUser.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
    if (!membership) return { success: false, message: 'Project member not found' };

    await db.projectUser.delete({
      where: { projectId_userId: { projectId, userId } },
    });

    // Keep tasks clean by removing the user from all task assignee mappings in this project.
    await db.taskUser.deleteMany({
      where: {
        userId,
        task: { projectId },
      },
    });

    const refreshed = await this.getProjectById(projectId, db);
    if (!refreshed.success) return refreshed;
    return { success: true, message: 'Project member removed successfully', data: refreshed.data };
  }
}
