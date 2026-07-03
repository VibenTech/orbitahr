import { PrismaClient, UserRole } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';
import { NotificationService } from './notificationService';
import { hasPermission } from '../utils/hasPermission';

const notificationService = new NotificationService();

function db(prisma: PrismaClient) {
  return prisma as any;
}

const DEFAULT_TASKS = [
  { title: 'Set up workstation and software access', category: 'IT' },
  { title: 'Configure email and communication accounts', category: 'IT' },
  { title: 'Create and share system credentials', category: 'IT' },
  { title: 'Complete employment paperwork and contracts', category: 'HR' },
  { title: 'Complete compliance and policy training', category: 'HR' },
  { title: 'Update personal details and emergency contacts', category: 'HR' },
  { title: 'Complete payroll and bank information form', category: 'FINANCE' },
  { title: 'Review and sign benefits enrollment', category: 'FINANCE' },
  { title: 'Meet with direct manager for role overview', category: 'MANAGER' },
  { title: 'Review team goals and ongoing projects', category: 'MANAGER' },
  { title: 'Get introduced to key team members', category: 'MANAGER' },
  { title: 'Review and sign company NDA', category: 'LEGAL' },
  { title: 'Complete data protection and security training', category: 'LEGAL' },
];

const processListInclude = {
  employee: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      department: { select: { name: true } },
      position: { select: { title: true } },
    },
  },
  initiatedBy: { select: { id: true, firstName: true, lastName: true } },
  tasks: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      title: true,
      category: true,
      completedAt: true,
      dueDate: true,
      notes: true,
      assignedToId: true,
      assignedTo: { select: { id: true, firstName: true, lastName: true } },
    },
  },
};

export class OnboardingService {
  async initiate(
    data: { userId: string; initiatedById: string; startDate: Date; targetDate?: Date; notes?: string },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const existing = await db(prisma).onboardingProcess.findUnique({ where: { userId: data.userId } });
    if (existing) return { success: false, message: 'Onboarding process already exists for this employee' };

    const process = await db(prisma).onboardingProcess.create({
      data: {
        userId: data.userId,
        initiatedById: data.initiatedById,
        startDate: data.startDate,
        targetDate: data.targetDate ?? null,
        notes: data.notes ?? null,
        status: 'IN_PROGRESS',
        tasks: {
          create: DEFAULT_TASKS.map((t) => ({ title: t.title, category: t.category })),
        },
      },
      include: { tasks: true },
    });

    // Mark employee as not yet fully onboarded
    await db(prisma).user.update({ where: { id: data.userId }, data: { isOnboarded: false } });

    notificationService.create(
      data.userId,
      'Welcome! Your onboarding has started',
      'Your HR team has set up an onboarding checklist for you. Complete each task to get fully set up.',
      prisma,
      { type: 'info', category: 'onboarding', actionUrl: '/onboarding' },
    ).catch(() => {});

    return { success: true, message: 'Onboarding initiated', data: process };
  }

  async list(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).onboardingProcess.findMany({
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
    });
    return { success: true, message: 'Onboarding processes', data: rows };
  }

  async listForEmployee(userId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).onboardingProcess.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
    });
    return { success: true, message: 'Onboarding processes', data: rows };
  }

  async listForManager(managerUserId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).onboardingProcess.findMany({
      where: { employee: { managerId: managerUserId } },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
    });
    return { success: true, message: 'Onboarding processes', data: rows };
  }

  async getById(id: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await db(prisma).onboardingProcess.findUnique({
      where: { id },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            managerId: true,
            department: { select: { name: true } },
            position: { select: { title: true } },
          },
        },
        initiatedBy: { select: { id: true, firstName: true, lastName: true } },
        tasks: {
          include: { assignedTo: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!row) return { success: false, message: 'Not found' };
    return { success: true, message: 'Onboarding process', data: row };
  }

  async getByUserId(userId: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await db(prisma).onboardingProcess.findUnique({
      where: { userId },
      include: {
        employee: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            managerId: true,
            department: { select: { name: true } },
            position: { select: { title: true } },
          },
        },
        initiatedBy: { select: { id: true, firstName: true, lastName: true } },
        tasks: {
          include: { assignedTo: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!row) return { success: false, message: 'Onboarding process not found for this user' };
    return { success: true, message: 'Onboarding process', data: row };
  }

  async updateStatus(id: string, status: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const existing = await db(prisma).onboardingProcess.findUnique({ where: { id }, select: { id: true, userId: true } });
    if (!existing) return { success: false, message: 'Not found' };

    const row = await db(prisma).onboardingProcess.update({ where: { id }, data: { status } });

    // When completed, mark employee as fully onboarded
    if (status === 'COMPLETED') {
      await db(prisma).user.update({ where: { id: existing.userId }, data: { isOnboarded: true } });
    }

    return { success: true, message: 'Status updated', data: row };
  }

  async toggleTask(
    taskId: string,
    prisma: PrismaClient,
    actor: { userId: string; role: UserRole; permissions?: string[]; isSuperAdmin?: boolean },
  ): Promise<ApiResponse<any>> {
    const task = await db(prisma).onboardingTask.findUnique({
      where: { id: taskId },
      include: {
        process: {
          include: { employee: { select: { managerId: true } } },
        },
      },
    });
    if (!task) return { success: false, message: 'Task not found' };

    const isHr = hasPermission({ ...actor, permissions: actor.permissions || [] }, 'offboarding:process');
    const isEmployee = task.process.userId === actor.userId;
    const isAssignee = task.assignedToId === actor.userId;
    const isManager =
      actor.role === UserRole.MANAGER && task.process.employee.managerId === actor.userId;

    if (!isHr && !isEmployee && !isAssignee && !isManager) {
      return { success: false, message: 'Access denied' };
    }

    const updated = await db(prisma).onboardingTask.update({
      where: { id: taskId },
      data: { completedAt: task.completedAt ? null : new Date() },
    });

    // Auto-complete process when all tasks are done
    if (updated.completedAt) {
      const remaining = await db(prisma).onboardingTask.count({
        where: { processId: task.processId, completedAt: null },
      });
      if (remaining === 0) {
        await db(prisma).onboardingProcess.update({
          where: { id: task.processId },
          data: { status: 'COMPLETED' },
        });
        await db(prisma).user.update({ where: { id: task.process.userId }, data: { isOnboarded: true } });
      }
    }

    return { success: true, message: updated.completedAt ? 'Task completed' : 'Task reopened', data: updated };
  }
}
