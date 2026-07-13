import { PrismaClient, OnboardingStatus } from '@prisma/tenant-client';
import { type ApiResponse, UserRole } from '../types';
import { NotificationService } from './notificationService';
import { hasPermission } from '../utils/hasPermission';

const notificationService = new NotificationService();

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

const DEFAULT_TEMPLATES = [
  { id: 't1', name: 'Engineering — Standard', stagesCount: 4, duration: '4 weeks', tasksCount: 17, usedCount: 38 },
  { id: 't2', name: 'Sales — AE onboarding', stagesCount: 3, duration: '3 weeks', tasksCount: 14, usedCount: 22 },
  { id: 't3', name: 'Design — Product Designer', stagesCount: 4, duration: '5 weeks', tasksCount: 19, usedCount: 9 },
  { id: 't4', name: 'Operations — Analyst', stagesCount: 3, duration: '2 weeks', tasksCount: 13, usedCount: 12 },
];

const processListInclude = {
  employee: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      jobTitle: true,
      department: { select: { name: true } },
      position: { select: { name: true } },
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
    const existing = await prisma.onboardingProcess.findUnique({ where: { userId: data.userId } });
    if (existing) return { success: false, message: 'Onboarding process already exists for this employee' };

    const process = await prisma.onboardingProcess.create({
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

    notificationService
      .create(
        data.userId,
        'Welcome! Your onboarding has started',
        'Your HR team has set up an onboarding checklist for you. Complete each task to get fully set up.',
        prisma,
        { type: 'info', category: 'onboarding', actionUrl: '/onboarding' },
      )
      .catch(() => {});

    return { success: true, message: 'Onboarding initiated', data: process };
  }

  async list(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await prisma.onboardingProcess.findMany({
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
    });
    return { success: true, message: 'Onboarding processes', data: rows };
  }

  async listForEmployee(userId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await prisma.onboardingProcess.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
    });
    return { success: true, message: 'Onboarding processes', data: rows };
  }

  async listForManager(managerUserId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await prisma.onboardingProcess.findMany({
      where: { employee: { managerId: managerUserId } },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
    });
    return { success: true, message: 'Onboarding processes', data: rows };
  }

  async getById(id: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await prisma.onboardingProcess.findUnique({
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
            position: { select: { name: true } },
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
    const row = await prisma.onboardingProcess.findUnique({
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
            position: { select: { name: true } },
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

  async updateStatus(id: string, status: OnboardingStatus, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const existing = await prisma.onboardingProcess.findUnique({ where: { id }, select: { id: true, userId: true } });
    if (!existing) return { success: false, message: 'Not found' };

    const row = await prisma.onboardingProcess.update({ where: { id }, data: { status } });
    return { success: true, message: 'Status updated', data: row };
  }

  async toggleTask(
    taskId: string,
    prisma: PrismaClient,
    actor: { userId: string; role?: UserRole; permissions?: string[]; isSuperAdmin?: boolean },
  ): Promise<ApiResponse<any>> {
    const task = await prisma.onboardingTask.findUnique({
      where: { id: taskId },
      include: {
        process: {
          include: { employee: { select: { managerId: true } } },
        },
      },
    });
    if (!task) return { success: false, message: 'Task not found' };

    const isHr = actor.isSuperAdmin || hasPermission({ ...actor, permissions: actor.permissions || [] }, 'employees:edit');
    const isEmployee = task.process.userId === actor.userId;
    const isAssignee = task.assignedToId === actor.userId;
    const isManager = task.process.employee.managerId === actor.userId;

    if (!isHr && !isEmployee && !isAssignee && !isManager) {
      return { success: false, message: 'Access denied' };
    }

    const updated = await prisma.onboardingTask.update({
      where: { id: taskId },
      data: { completedAt: task.completedAt ? null : new Date() },
    });

    if (updated.completedAt) {
      const remaining = await prisma.onboardingTask.count({
        where: { processId: task.processId, completedAt: null },
      });
      if (remaining === 0) {
        await prisma.onboardingProcess.update({
          where: { id: task.processId },
          data: { status: 'COMPLETED' },
        });
      }
    }

    return { success: true, message: updated.completedAt ? 'Task completed' : 'Task reopened', data: updated };
  }

  async getTodayTasks(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const tasks = await prisma.onboardingTask.findMany({
      take: 20,
      orderBy: { createdAt: 'asc' },
      include: {
        process: {
          select: {
            employee: { select: { firstName: true, lastName: true } },
          },
        },
        assignedTo: { select: { firstName: true, lastName: true } },
      },
    });

    const mapped = tasks.map((t) => ({
      id: t.id,
      title: `${t.title} — ${t.process.employee.firstName} ${t.process.employee.lastName}`,
      done: !!t.completedAt,
      due: t.dueDate ? new Date(t.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today',
      assignee: t.assignedTo ? `${t.assignedTo.firstName} ${t.assignedTo.lastName}` : 'HR Team',
    }));

    return { success: true, message: "Today's tasks", data: mapped };
  }

  async getUpcomingStarts(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const now = new Date();
    const employees = await prisma.employee.findMany({
      where: {
        startDate: { gte: now },
      },
      orderBy: { startDate: 'asc' },
      take: 10,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        jobTitle: true,
        startDate: true,
      },
    });

    const mapped = employees.map((e) => {
      const start = new Date(e.startDate);
      const diffDays = Math.max(0, Math.round((start.getTime() - Date.now()) / 86_400_000));
      return {
        id: e.id,
        name: `${e.firstName} ${e.lastName}`,
        role: e.jobTitle || 'New Hire',
        date: start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        days: diffDays,
      };
    });

    return { success: true, message: 'Upcoming starts', data: mapped };
  }

  async listTemplates(prisma: PrismaClient, workspaceId?: string): Promise<ApiResponse<any[]>> {
    if (!workspaceId) {
      return { success: true, message: 'Onboarding templates', data: DEFAULT_TEMPLATES };
    }
    const templates = await prisma.onboardingTemplate.findMany({
      where: { workspaceId },
      orderBy: { name: 'asc' },
    });
    if (templates.length === 0) {
      return { success: true, message: 'Onboarding templates', data: DEFAULT_TEMPLATES };
    }
    return { success: true, message: 'Onboarding templates', data: templates };
  }
}
