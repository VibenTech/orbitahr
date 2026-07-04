import { PrismaClient } from '@prisma/tenant-client';
import { type ApiResponse, UserRole } from '../types';
import { NotificationService } from './notificationService';
import { BenefitService } from './benefitService';
import { hasPermission } from '../utils/hasPermission';

const notificationService = new NotificationService();
const benefitService = new BenefitService();

/** Offboarding models exist at runtime; Prisma client typings in-repo may lag until `prisma generate`. */
function db(prisma: PrismaClient) {
  return prisma as any;
}

function normalizeRating(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = typeof value === 'number' ? value : parseInt(String(value), 10);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n;
}

const DEFAULT_TASKS = [
  { title: 'Revoke system access and credentials', category: 'IT' },
  { title: 'Collect company laptop and devices', category: 'IT' },
  { title: 'Deactivate email and accounts', category: 'IT' },
  { title: 'Complete exit interview', category: 'HR' },
  { title: 'Return employee ID and access card', category: 'HR' },
  { title: 'Update employment records', category: 'HR' },
  { title: 'Process final payroll and dues', category: 'FINANCE' },
  { title: 'Settle pending expense claims', category: 'FINANCE' },
  { title: 'Return company credit cards', category: 'FINANCE' },
  { title: 'Handover ongoing projects and responsibilities', category: 'MANAGER' },
  { title: 'Complete knowledge transfer documentation', category: 'MANAGER' },
  { title: 'Sign exit NDA / non-compete if applicable', category: 'LEGAL' },
  { title: 'Return confidential documents', category: 'LEGAL' },
];

const OFFBOARDING_LIST_DEFAULT_TAKE = 150;
const OFFBOARDING_LIST_MAX_TAKE = 500;

function normalizeListTake(raw?: number): number {
  if (raw === undefined || !Number.isFinite(raw)) return OFFBOARDING_LIST_DEFAULT_TAKE;
  return Math.min(Math.max(Math.trunc(raw), 1), OFFBOARDING_LIST_MAX_TAKE);
}

const processListInclude = {
  employee: { select: { id: true, firstName: true, lastName: true, email: true, department: { select: { name: true } } } },
  initiatedBy: { select: { id: true, firstName: true, lastName: true } },
  tasks: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      title: true,
      category: true,
      completedAt: true,
      dueDate: true,
      assignedToId: true,
      assignedTo: { select: { id: true, firstName: true, lastName: true } },
    },
  },
  exitInterview: { select: { id: true, conductedAt: true, rating: true, responses: true } },
};

export class OffboardingService {
  async initiate(
    data: { userId: string; initiatedById: string; reason: string; lastWorkingDate: Date; notes?: string },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const existing = await db(prisma).offboardingProcess.findUnique({ where: { userId: data.userId } });
    if (existing) return { success: false, message: 'Offboarding process already exists for this employee' };

    const process = await db(prisma).offboardingProcess.create({
      data: {
        userId: data.userId,
        initiatedById: data.initiatedById,
        reason: data.reason,
        lastWorkingDate: data.lastWorkingDate,
        notes: data.notes ?? null,
        tasks: {
          create: DEFAULT_TASKS.map((t) => ({ title: t.title, category: t.category })),
        },
      },
      include: { tasks: true, exitInterview: true },
    });
    // Notify the employee that offboarding has started
    notificationService.offboardingStarted(data.userId, prisma);

    return { success: true, message: 'Offboarding initiated', data: process };
  }

  async list(prisma: PrismaClient, opts?: { take?: number }): Promise<ApiResponse<any[]>> {
    const take = normalizeListTake(opts?.take);
    const rows = await db(prisma).offboardingProcess.findMany({
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
      take,
    });
    return { success: true, message: 'Offboarding processes', data: rows };
  }

  /** Employee self-service: only their own exit process (if any). */
  async listForEmployee(userId: string, prisma: PrismaClient, opts?: { take?: number }): Promise<ApiResponse<any[]>> {
    const take = normalizeListTake(opts?.take);
    const rows = await db(prisma).offboardingProcess.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
      take,
    });
    return { success: true, message: 'Offboarding processes', data: rows };
  }

  /** Manager view: offboarding for direct reports only. */
  async listForManager(managerUserId: string, prisma: PrismaClient, opts?: { take?: number }): Promise<ApiResponse<any[]>> {
    const take = normalizeListTake(opts?.take);
    const rows = await db(prisma).offboardingProcess.findMany({
      where: { employee: { managerId: managerUserId } },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
      take,
    });
    return { success: true, message: 'Offboarding processes', data: rows };
  }

  async getById(id: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await db(prisma).offboardingProcess.findUnique({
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
        tasks: { include: { assignedTo: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { createdAt: 'asc' } },
        exitInterview: true,
      },
    });
    if (!row) return { success: false, message: 'Not found' };
    return { success: true, message: 'Offboarding process', data: row };
  }

  async updateStatus(id: string, status: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const exists = await db(prisma).offboardingProcess.findUnique({ where: { id }, select: { id: true, userId: true } });
    if (!exists) return { success: false, message: 'Not found' };
    const row = await db(prisma).offboardingProcess.update({ where: { id }, data: { status } });
    if (status === 'COMPLETED') {
      await benefitService.autoCreateCobraForTerminated(exists.userId, prisma);
    }
    return { success: true, message: 'Status updated', data: row };
  }

  async completeTask(
    taskId: string,
    prisma: PrismaClient,
    actor: { userId: string; role?: UserRole; permissions?: string[]; isSuperAdmin?: boolean },
  ): Promise<ApiResponse<any>> {
    const task = await db(prisma).offboardingTask.findUnique({
      where: { id: taskId },
      include: {
        process: {
          include: {
            employee: { select: { managerId: true } },
          },
        },
      },
    });
    if (!task) return { success: false, message: 'Task not found' };

    const isHr = actor.isSuperAdmin || hasPermission({ ...actor, permissions: actor.permissions || [] }, 'offboarding:process');
    const isLeavingEmployee = task.process.userId === actor.userId;
    const isAssignee = task.assignedToId === actor.userId;
    const isManagerOfLeaver = task.process.employee.managerId === actor.userId;
    if (!isHr && !isLeavingEmployee && !isAssignee && !isManagerOfLeaver) {
      return { success: false, message: 'Access denied' };
    }

    const updated = await db(prisma).offboardingTask.update({
      where: { id: taskId },
      data: { completedAt: task.completedAt ? null : new Date() },
    });
    return { success: true, message: updated.completedAt ? 'Task completed' : 'Task reopened', data: updated };
  }

  async submitExitInterview(
    processId: string,
    data: { responses: Record<string, string>; rating?: number; conductedById?: string },
    prisma: PrismaClient,
    actor: { userId: string; role?: UserRole; permissions?: string[]; isSuperAdmin?: boolean },
  ): Promise<ApiResponse<any>> {
    const ratingNorm = normalizeRating(data.rating);
    if (data.rating !== undefined && data.rating !== null && ratingNorm === null) {
      return { success: false, message: 'Rating must be an integer from 1 to 5' };
    }

    const processRow = await db(prisma).offboardingProcess.findUnique({
      where: { id: processId },
      select: { userId: true },
    });
    if (!processRow) return { success: false, message: 'Process not found' };

    const isHr = actor.isSuperAdmin || hasPermission({ ...actor, permissions: actor.permissions || [] }, 'offboarding:process');
    if (!isHr && processRow.userId !== actor.userId) {
      return { success: false, message: 'Access denied' };
    }

    const existing = await db(prisma).exitInterview.findUnique({ where: { processId } });
    const payload = {
      responses: data.responses,
      rating: ratingNorm,
      conductedById: data.conductedById ?? null,
      conductedAt: new Date(),
    };
    const row = existing
      ? await db(prisma).exitInterview.update({ where: { processId }, data: payload })
      : await db(prisma).exitInterview.create({ data: { processId, ...payload } });
    return { success: true, message: 'Exit interview saved', data: row };
  }

  async getFinalSettlement(processId: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const process = await db(prisma).offboardingProcess.findUnique({
      where: { id: processId },
      select: {
        id: true,
        lastWorkingDate: true,
        employee: { select: { id: true, firstName: true, lastName: true, basicSalary: true } },
      },
    });
    if (!process) return { success: false, message: 'Offboarding process not found' };
    if (!process.employee.basicSalary) return { success: false, message: 'Employee has no base salary on record' };

    const lastDate = new Date(process.lastWorkingDate);
    const daysInMonth = new Date(lastDate.getFullYear(), lastDate.getMonth() + 1, 0).getDate();
    const daysWorked = lastDate.getDate();
    const basicSalary = Number(process.employee.basicSalary);
    const finalSalary = Math.round((basicSalary / daysInMonth) * daysWorked * 100) / 100;

    return {
      success: true,
      message: 'Final settlement calculated',
      data: { employeeId: process.employee.id, basicSalary, daysWorked, daysInMonth, finalSalary },
    };
  }
}
