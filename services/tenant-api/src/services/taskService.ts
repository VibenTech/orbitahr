import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';
import { NotificationService } from './notificationService';

const notificationService = new NotificationService();

export interface CreateTaskData {
  title: string;
  description?: string;
  status?: string;   // free-text, matches a kanbanColumn.id
  priority?: string;
  storyPoints?: number | null;
  dueDate?: string;
  projectId: string;
  assignedUserIds?: string[];
}

export interface UpdateTaskData {
  title?: string;
  description?: string;
  status?: string;   // free-text
  priority?: string;
  storyPoints?: number | null;
  dueDate?: string | null;
  assignedUserIds?: string[];
}

const TASK_INCLUDE = {
  users: {
    include: {
      user: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  },
  createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
  comments: {
    include: {
      user: { select: { id: true, firstName: true, lastName: true } },
    },
    orderBy: { createdAt: 'asc' as const },
  },
} as const;

export class TaskService {
  async getTasksByProject(
    projectId: string,
    db: PrismaClient,
    page: number = 1,
    limit: number = 1000,
  ) {
    const skip = (page - 1) * limit;
    const [tasks, total] = await Promise.all([
      db.task.findMany({
        where: { projectId, status: { not: 'CANCELLED' } },
        include: TASK_INCLUDE as any,
        orderBy: { createdAt: 'asc' },
        skip,
        take: limit,
      }),
      db.task.count({ where: { projectId, status: { not: 'CANCELLED' } } })
    ]);
    return { 
      success: true, 
      message: 'Tasks retrieved successfully', 
      data: tasks,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  }

  async getTaskById(taskId: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const task = await db.task.findUnique({
      where: { id: taskId },
      include: TASK_INCLUDE as any,
    });
    if (!task) return { success: false, message: 'Task not found' };
    return { success: true, message: 'Task retrieved successfully', data: task };
  }

  async createTask(
    data: CreateTaskData,
    createdById: string,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const project = await db.project.findUnique({ where: { id: data.projectId } });
    if (!project) return { success: false, message: 'Project not found' };

    // Validate status against the project's kanban columns
    if (data.status) {
      const columns = Array.isArray(project.kanbanColumns) && project.kanbanColumns.length > 0
        ? project.kanbanColumns as Array<{ id: string }>
        : [{ id: 'TODO' }, { id: 'IN_PROGRESS' }, { id: 'REVIEW' }, { id: 'COMPLETED' }];
      if (!columns.some((c) => c.id === data.status)) {
        return { success: false, message: `Invalid status "${data.status}" for this project` };
      }
    }

    // Validate priority against the project's priority config
    if (data.priority) {
      const priorities = Array.isArray(project.taskPriorities) && project.taskPriorities.length > 0
        ? project.taskPriorities as Array<{ id: string }>
        : [{ id: 'URGENT' }, { id: 'HIGH' }, { id: 'MEDIUM' }, { id: 'LOW' }];
      if (!priorities.some((p) => p.id === data.priority)) {
        return { success: false, message: `Invalid priority "${data.priority}" for this project` };
      }
    }

    // Validate all assignees are project members
    if (data.assignedUserIds?.length) {
      const members = await db.projectUser.findMany({
        where: { projectId: data.projectId, userId: { in: data.assignedUserIds } },
        select: { userId: true },
      });
      const memberIds = new Set(members.map((m) => m.userId));
      const nonMembers = data.assignedUserIds.filter((id) => !memberIds.has(id));
      if (nonMembers.length > 0) {
        return { success: false, message: 'One or more assignees are not members of this project' };
      }
    }

    const task = await db.task.create({
      data: {
        title: data.title,
        description: data.description,
        status: (data.status ?? 'TODO') as any,
        priority: (data.priority ?? 'MEDIUM') as any,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        projectId: data.projectId,
        createdById,
        ...(data.storyPoints != null ? { storyPoints: data.storyPoints } as any : {}),
        ...(data.assignedUserIds?.length
          ? {
              users: {
                create: data.assignedUserIds.map((userId) => ({ userId })),
              },
            }
          : {}),
      },
      include: TASK_INCLUDE as any,
    });

    // Fire-and-forget task assignment emails
    if (data.assignedUserIds?.length) {
      import('../services/emailService').then(async ({ emailService }) => {
        const assignees = await db.user.findMany({
          where: { id: { in: data.assignedUserIds! } },
          select: { email: true, firstName: true },
        });
        const dueDate = data.dueDate ? new Date(data.dueDate).toDateString() : undefined;
        for (const assignee of assignees) {
          emailService.sendTaskAssigned(assignee.email, assignee.firstName, data.title, project.name, dueDate).catch(() => null);
        }
      }).catch(() => null);

      data.assignedUserIds.forEach((uid) => {
        notificationService.create(uid, 'Task assigned', `You have been assigned: "${data.title}"`, db).catch(() => {});
      });
    }

    return { success: true, message: 'Task created successfully', data: task };
  }

  async updateTask(
    taskId: string,
    data: UpdateTaskData,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const existing = await db.task.findUnique({
      where: { id: taskId },
      include: { project: { select: { kanbanColumns: true, taskPriorities: true } } },
    });
    if (!existing) return { success: false, message: 'Task not found' };

    // Validate status against the project's kanban columns
    if (data.status !== undefined) {
      const project = (existing as any).project;
      const columns = Array.isArray(project?.kanbanColumns) && project.kanbanColumns.length > 0
        ? project.kanbanColumns as Array<{ id: string }>
        : [{ id: 'TODO' }, { id: 'IN_PROGRESS' }, { id: 'REVIEW' }, { id: 'COMPLETED' }];
      if (!columns.some((c) => c.id === data.status)) {
        return { success: false, message: `Invalid status "${data.status}" for this project` };
      }
    }

    // Validate priority against the project's priority config
    if (data.priority !== undefined) {
      const project = (existing as any).project;
      const priorities = Array.isArray(project?.taskPriorities) && project.taskPriorities.length > 0
        ? project.taskPriorities as Array<{ id: string }>
        : [{ id: 'URGENT' }, { id: 'HIGH' }, { id: 'MEDIUM' }, { id: 'LOW' }];
      if (!priorities.some((p) => p.id === data.priority)) {
        return { success: false, message: `Invalid priority "${data.priority}" for this project` };
      }
    }

    // Validate new assignees are project members
    if (data.assignedUserIds !== undefined && data.assignedUserIds.length > 0) {
      const members = await db.projectUser.findMany({
        where: { projectId: existing.projectId, userId: { in: data.assignedUserIds } },
        select: { userId: true },
      });
      const memberIds = new Set(members.map((m) => m.userId));
      const nonMembers = data.assignedUserIds.filter((id) => !memberIds.has(id));
      if (nonMembers.length > 0) {
        return { success: false, message: 'One or more assignees are not members of this project' };
      }
    }

    // Handle assignee updates separately
    if (data.assignedUserIds !== undefined) {
      await db.taskUser.deleteMany({ where: { taskId } });
      if (data.assignedUserIds.length > 0) {
        await db.taskUser.createMany({
          data: data.assignedUserIds.map((userId) => ({ taskId, userId })),
          skipDuplicates: true,
        });

        data.assignedUserIds.forEach((uid) => {
          notificationService.create(uid, 'Task assigned', `You have been assigned: "${existing.title}"`, db).catch(() => {});
        });
      }
    }

    const updated = await db.task.update({
      where: { id: taskId },
      data: {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.status !== undefined && { status: data.status as any }),
        ...(data.priority !== undefined && { priority: data.priority as any }),
        ...(data.storyPoints !== undefined && { storyPoints: data.storyPoints }),
        ...(data.dueDate !== undefined && {
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
        }),
      },
      include: TASK_INCLUDE as any,
    });
    return { success: true, message: 'Task updated successfully', data: updated };
  }

  async deleteTask(taskId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await db.task.findUnique({ where: { id: taskId } });
    if (!existing) return { success: false, message: 'Task not found' };
    await db.task.update({ where: { id: taskId }, data: { status: 'CANCELLED' } });
    return { success: true, message: 'Task deleted successfully' };
  }

  async bulkUpdateStatus(
    taskIds: string[],
    status: string,
    db: PrismaClient,
  ): Promise<ApiResponse<{ updated: number }>> {
    const result = await db.task.updateMany({
      where: { id: { in: taskIds } },
      data: { status },
    });
    return { success: true, message: `${result.count} task(s) updated`, data: { updated: result.count } };
  }

  async bulkDelete(taskIds: string[], db: PrismaClient): Promise<ApiResponse<{ deleted: number }>> {
    const result = await db.task.updateMany({
      where: { id: { in: taskIds } },
      data: { status: 'CANCELLED' },
    });
    return { success: true, message: `${result.count} task(s) cancelled`, data: { deleted: result.count } };
  }

  async addComment(
    taskId: string,
    userId: string,
    content: string,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const task = await db.task.findUnique({ where: { id: taskId } });
    if (!task) return { success: false, message: 'Task not found' };

    const comment = await db.taskComment.create({
      data: { taskId, userId, content },
      include: {
        user: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    // Include projectId so the controller can broadcast without a second query
    return { success: true, message: 'Comment added successfully', data: { ...comment, projectId: task.projectId } };
  }

  async deleteComment(
    commentId: string,
    userId: string,
    db: PrismaClient,
  ): Promise<ApiResponse<null>> {
    const comment = await db.taskComment.findUnique({ where: { id: commentId } });
    if (!comment) return { success: false, message: 'Comment not found' };
    if (comment.userId !== userId)
      return { success: false, message: 'Not authorized to delete this comment' };
    await db.taskComment.delete({ where: { id: commentId } });
    return { success: true, message: 'Comment deleted successfully' };
  }
}
