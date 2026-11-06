import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';
import { NotificationService } from './notificationService';
import { emailService } from './emailService';
import { isEmailNotificationEnabled } from './emailPreferences';

const notificationService = new NotificationService();

export interface KanbanColumn {
  id: string;       // unique slug used as task.status value
  label: string;    // display name
  color: string;    // hex or tailwind color name
  position: number; // sort order
}

export interface TaskPriorityConfig {
  id: string;       // unique slug used as task.priority value
  label: string;    // display name
  color: string;    // hex color
  position: number; // sort order
}

const DEFAULT_COLUMNS: KanbanColumn[] = [
  { id: 'TODO',        label: 'To Do',       color: 'gray',   position: 0 },
  { id: 'IN_PROGRESS', label: 'In Progress', color: 'blue',   position: 1 },
  { id: 'REVIEW',      label: 'Review',      color: 'yellow', position: 2 },
  { id: 'COMPLETED',   label: 'Done',        color: 'green',  position: 3 },
];

const DEFAULT_PRIORITIES: TaskPriorityConfig[] = [
  { id: 'URGENT', label: 'Urgent', color: '#ef4444', position: 0 },
  { id: 'HIGH',   label: 'High',   color: '#f97316', position: 1 },
  { id: 'MEDIUM', label: 'Medium', color: '#3b82f6', position: 2 },
  { id: 'LOW',    label: 'Low',    color: '#6b7280', position: 3 },
];

export interface CreateProjectData {
  name: string;
  description?: string;
  status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
  startDate?: string;
  endDate?: string;
  budget?: number;
  departmentId?: string;
  spaceId?: string;
  sourceProjectId?: string; // For cloning
}

export interface UpdateProjectData {
  name?: string;
  description?: string;
  status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
  startDate?: string;
  endDate?: string;
  budget?: number;
  departmentId?: string;
  spaceId?: string;
  kanbanColumns?: KanbanColumn[];
  taskPriorities?: TaskPriorityConfig[];
}

export interface AddProjectMemberData {
  userId: string;
  role?: string;
}

export interface ProjectFilters {
  search?: string;
  status?: string;
  departmentId?: string;
  spaceId?: string;
  userId?: string; // when set, only return projects this user is a member of
}

const PROJECT_INCLUDE = {
  space: { select: { id: true, name: true, color: true, icon: true } },
  department: { select: { id: true, name: true } },
  createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
  users: {
    include: {
      user: { select: { id: true, firstName: true, lastName: true, email: true, roleRef: { select: { name: true } } } },
    },
  },
  _count: { select: { tasks: true, users: true } },
} as const;

function parseColumns(raw: unknown): KanbanColumn[] {
  if (Array.isArray(raw) && raw.length > 0) return raw as KanbanColumn[];
  return DEFAULT_COLUMNS;
}

function parsePriorities(raw: unknown): TaskPriorityConfig[] {
  if (Array.isArray(raw) && raw.length > 0) return raw as TaskPriorityConfig[];
  return DEFAULT_PRIORITIES;
}

function enrichProject(p: any) {
  const users = p.users?.map((pu: any) => {
    if (pu.user) {
      return {
        ...pu,
        user: {
          ...pu.user,
          role: pu.user.roleRef?.name || '',
        },
      };
    }
    return pu;
  });

  return {
    ...p,
    users,
    kanbanColumns: parseColumns(p.kanbanColumns),
    taskPriorities: parsePriorities(p.taskPriorities),
  };
}

export class ProjectService {
  async createProject(data: CreateProjectData, createdById: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    let kanbanColumns = DEFAULT_COLUMNS;
    let taskPriorities = DEFAULT_PRIORITIES;

    if (data.sourceProjectId) {
      const source = await db.project.findUnique({
        where: { id: data.sourceProjectId },
        select: { kanbanColumns: true, taskPriorities: true },
      });
      if (source) {
        if (Array.isArray(source.kanbanColumns) && source.kanbanColumns.length > 0) {
          kanbanColumns = source.kanbanColumns as any;
        }
        if (Array.isArray(source.taskPriorities) && source.taskPriorities.length > 0) {
          taskPriorities = source.taskPriorities as any;
        }
      }
    }

    const project = await (db.project as any).create({
      data: {
        name: data.name,
        description: data.description,
        status: (data.status ?? 'PLANNING') as any,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        budget: data.budget ?? null,
        departmentId: data.departmentId ?? null,
        spaceId: data.spaceId ?? null,
        createdById,
        kanbanColumns: kanbanColumns as any,
        taskPriorities: taskPriorities as any,
      },
      include: PROJECT_INCLUDE as any,
    });
    // Auto-enroll the creator so they can see their own project when member-filtered
    await db.projectUser.create({
      data: { projectId: project.id, userId: createdById, role: 'OWNER' },
    });

    return { success: true, message: 'Project created successfully', data: enrichProject(project) };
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
    else where.status = { notIn: ['CANCELLED', 'ARCHIVED'] };
    if (filters.departmentId) where.departmentId = filters.departmentId;
    if (filters.spaceId) where.spaceId = filters.spaceId;
    if (filters.userId) where.users = { some: { userId: filters.userId } };

    const skip = (page - 1) * limit;
    const [rows, total] = await Promise.all([
      (db.project as any).findMany({ where, include: PROJECT_INCLUDE as any, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      db.project.count({ where }),
    ]);

    const projectIds = rows.map((p: any) => p.id);
    const completedCounts = projectIds.length > 0
      ? await db.task.groupBy({
          by: ['projectId'],
          where: { projectId: { in: projectIds }, status: 'COMPLETED' } as any,
          _count: { _all: true },
        })
      : [];
    const completedMap = new Map(completedCounts.map((c: any) => [c.projectId, c._count._all]));

    const data = rows.map((p: any) => ({
      ...enrichProject(p),
      completedTaskCount: completedMap.get(p.id) ?? 0,
    }));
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
        invites: true,
        users: {
          include: {
            user: { 
              select: { 
                id: true, 
                firstName: true, 
                lastName: true, 
                email: true, 
                roleRef: { select: { name: true } },
                assignedTasks: {
                  where: {
                    task: {
                      projectId,
                      status: { notIn: ['COMPLETED', 'CANCELLED'] }
                    }
                  },
                  select: { id: true }
                }
              } 
            },
          },
        },
      } as any,
    });
    if (!project) return { success: false, message: 'Project not found' };

    // Calculate total hours logged on this project
    const timeEntries = await db.timeEntry.findMany({
      where: { task: { projectId } },
      select: { hours: true },
    });
    const totalLoggedHours = timeEntries.reduce((acc, curr) => acc + (curr.hours || 0), 0);

    const enriched = enrichProject(project);
    // Add workload info (active tasks in this project)
    if (enriched.users) {
      enriched.users = enriched.users.map((pu: any) => ({
        ...pu,
        activeTaskCount: pu.user?.assignedTasks?.length || 0,
      }));
    }

    return {
      success: true,
      message: 'Project retrieved successfully',
      data: {
        ...enriched,
        totalLoggedHours,
        // Assume an average cost of $50/hr for "Actual Cost" tracking if no rates are set
        actualCost: totalLoggedHours * 50,
      },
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
        ...(data.spaceId !== undefined && { spaceId: data.spaceId ?? null }),
        ...(data.kanbanColumns !== undefined && { kanbanColumns: data.kanbanColumns as any }),
        ...(data.taskPriorities !== undefined && { taskPriorities: data.taskPriorities as any }),
      },
      include: PROJECT_INCLUDE as any,
    });
    return {
      success: true,
      message: 'Project updated successfully',
      data: enrichProject(updated),
    };
  }

  async deleteProject(projectId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await db.project.findUnique({ where: { id: projectId } });
    if (!existing) return { success: false, message: 'Project not found' };
    await (db.project as any).update({ where: { id: projectId }, data: { status: 'CANCELLED' } });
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
      select: { id: true, isActive: true, email: true, firstName: true },
    });
    if (!user || !user.isActive) return { success: false, message: 'User not found or inactive' };

    const existing = await db.projectUser.findUnique({
      where: { projectId_userId: { projectId, userId: data.userId } },
    });
    if (existing) {
      if (existing.role === (data.role ?? 'MEMBER')) {
        return { success: false, message: 'User is already a project member with this role' };
      }
      await db.projectUser.update({
        where: { projectId_userId: { projectId, userId: data.userId } },
        data: { role: data.role ?? 'MEMBER' },
      });
      const refreshed = await this.getProjectById(projectId, db);
      if (!refreshed.success) return refreshed;
      return { success: true, message: 'Project member role updated successfully', data: refreshed.data };
    }

    const projectRecord = await db.project.findUnique({ where: { id: projectId }, select: { name: true } });

    await db.projectUser.create({
      data: {
        projectId,
        userId: data.userId,
        role: data.role ?? 'MEMBER',
      },
    });

    if (projectRecord) {
      notificationService
        .create(data.userId, 'Added to project', `You have been added to the project "${projectRecord.name}".`, db)
        .catch(() => {/* non-critical */});
      void isEmailNotificationEnabled(db, 'project_member_added').then((enabled) => enabled
        ? emailService.sendProjectAdded(user.email, user.firstName, projectRecord.name, data.role ?? 'MEMBER', db).catch(() => null)
        : null).catch(() => null);
    }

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

    // Enforce that a project must have at least one member
    const memberCount = await db.projectUser.count({
      where: { projectId },
    });
    if (memberCount <= 1) {
      return { success: false, message: 'A project must have at least one member.' };
    }

    // Enforce that an owner cannot be removed if they are the only owner left
    if (membership.role === 'OWNER') {
      const ownerCount = await db.projectUser.count({
        where: { projectId, role: 'OWNER' },
      });
      if (ownerCount <= 1) {
        return {
          success: false,
          message: 'Cannot remove the only project owner. Please transfer ownership to another member first.',
        };
      }
    }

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
