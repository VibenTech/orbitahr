import { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

function db(prisma: PrismaClient): any {
  return prisma;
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
    return { success: true, message: 'Offboarding initiated', data: process };
  }

  async list(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).offboardingProcess.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, email: true, department: { select: { name: true } } } },
        initiatedBy: { select: { id: true, firstName: true, lastName: true } },
        tasks: true,
        exitInterview: true,
      },
    });
    return { success: true, message: 'Offboarding processes', data: rows };
  }

  async getById(id: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await db(prisma).offboardingProcess.findUnique({
      where: { id },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, email: true, department: { select: { name: true } }, position: { select: { title: true } } } },
        initiatedBy: { select: { id: true, firstName: true, lastName: true } },
        tasks: { include: { assignedTo: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { createdAt: 'asc' } },
        exitInterview: true,
      },
    });
    if (!row) return { success: false, message: 'Not found' };
    return { success: true, message: 'Offboarding process', data: row };
  }

  async updateStatus(id: string, status: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await db(prisma).offboardingProcess.update({ where: { id }, data: { status } });
    return { success: true, message: 'Status updated', data: row };
  }

  async completeTask(taskId: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const task = await db(prisma).offboardingTask.findUnique({ where: { id: taskId } });
    if (!task) return { success: false, message: 'Task not found' };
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
  ): Promise<ApiResponse<any>> {
    const existing = await db(prisma).exitInterview.findUnique({ where: { processId } });
    const payload = {
      responses: data.responses,
      rating: data.rating ?? null,
      conductedById: data.conductedById ?? null,
      conductedAt: new Date(),
    };
    const row = existing
      ? await db(prisma).exitInterview.update({ where: { processId }, data: payload })
      : await db(prisma).exitInterview.create({ data: { processId, ...payload } });
    return { success: true, message: 'Exit interview saved', data: row };
  }
}
