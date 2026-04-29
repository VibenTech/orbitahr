import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

export interface CreateTaskData {
  title: string;
  description?: string;
  status?: string;   // free-text, matches a kanbanColumn.id
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  dueDate?: string;
  projectId: string;
  assignedUserIds?: string[];
}

export interface UpdateTaskData {
  title?: string;
  description?: string;
  status?: string;   // free-text
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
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
  ): Promise<ApiResponse<unknown>> {
    const tasks = await db.task.findMany({
      where: { projectId },
      include: TASK_INCLUDE as any,
      orderBy: { createdAt: 'asc' },
    });
    return { success: true, message: 'Tasks retrieved successfully', data: tasks };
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

    const task = await db.task.create({
      data: {
        title: data.title,
        description: data.description,
        status: (data.status ?? 'TODO') as any,
        priority: (data.priority ?? 'MEDIUM') as any,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        projectId: data.projectId,
        createdById,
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
    return { success: true, message: 'Task created successfully', data: task };
  }

  async updateTask(
    taskId: string,
    data: UpdateTaskData,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const existing = await db.task.findUnique({ where: { id: taskId } });
    if (!existing) return { success: false, message: 'Task not found' };

    // Handle assignee updates separately
    if (data.assignedUserIds !== undefined) {
      await db.taskUser.deleteMany({ where: { taskId } });
      if (data.assignedUserIds.length > 0) {
        await db.taskUser.createMany({
          data: data.assignedUserIds.map((userId) => ({ taskId, userId })),
          skipDuplicates: true,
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
    await db.task.delete({ where: { id: taskId } });
    return { success: true, message: 'Task deleted successfully' };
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
    return { success: true, message: 'Comment added successfully', data: comment };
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
