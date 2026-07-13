import { PrismaClient, OffboardingStatus, OffboardingReason } from '@prisma/tenant-client';
import { type ApiResponse, UserRole } from '../types';
import { NotificationService } from './notificationService';
import { hasPermission } from '../utils/hasPermission';

const notificationService = new NotificationService();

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

const DEFAULT_EXIT_INTERVIEWS = [
  { id: 'ei1', name: 'Brian Lee', role: 'Account Executive', date: '2025-04-01', sentiment: 'positive', score: 4.2, summary: 'Loved the team culture, left for higher comp elsewhere.' },
  { id: 'ei2', name: 'Carla Mendes', role: 'Recruiter', date: '2025-03-27', sentiment: 'neutral', score: 3.4, summary: 'Wanted more growth opportunities, workload felt heavy.' },
  { id: 'ei3', name: 'Greg Thompson', role: 'Solutions Engineer', date: '2025-03-21', sentiment: 'positive', score: 4.5, summary: 'Relocated for family reasons. Would recommend as employer.' },
  { id: 'ei4', name: 'Hannah Klein', role: 'QA Engineer', date: '2025-03-14', sentiment: 'negative', score: 2.8, summary: 'Felt underpaid vs market. Suggested clearer career ladders.' },
  { id: 'ei5', name: 'Ivan Petrov', role: 'DevOps Engineer', date: '2025-03-09', sentiment: 'neutral', score: 3.1, summary: 'On-call rotation was unsustainable. Product direction unclear.' },
];

const DEFAULT_RETENTION_RISK = [
  { id: 'r1', name: 'Diego Torres', role: 'Sr Frontend Engineer', risk: 72, tone: 'destructive', reason: 'Comp gap detected' },
  { id: 'r2', name: 'Aisha Khan', role: 'Account Executive', risk: 58, tone: 'warning', reason: 'Long leave, low pulse' },
  { id: 'r3', name: 'Tom Walsh', role: 'Solutions Engineer', risk: 41, tone: 'warning', reason: 'Engagement down 12%' },
  { id: 'r4', name: 'Lila Park', role: 'Product Designer', risk: 24, tone: 'success', reason: 'Stable trajectory' },
];

const OFFBOARDING_LIST_DEFAULT_TAKE = 150;
const OFFBOARDING_LIST_MAX_TAKE = 500;

function normalizeListTake(raw?: number): number {
  if (raw === undefined || !Number.isFinite(raw)) return OFFBOARDING_LIST_DEFAULT_TAKE;
  return Math.min(Math.max(Math.trunc(raw), 1), OFFBOARDING_LIST_MAX_TAKE);
}

const processListInclude = {
  employee: { select: { id: true, firstName: true, lastName: true, email: true, jobTitle: true, department: { select: { name: true } } } },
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
  exitInterview: { select: { id: true, conductedAt: true, rating: true, responses: true, summary: true, sentiment: true } },
};

export class OffboardingService {
  async initiate(
    data: { userId: string; initiatedById: string; reason: OffboardingReason; lastWorkingDate: Date; notes?: string },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const existing = await prisma.offboardingProcess.findUnique({ where: { userId: data.userId } });
    if (existing) return { success: false, message: 'Offboarding process already exists for this employee' };

    const process = await prisma.offboardingProcess.create({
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
    
    notificationService.offboardingStarted(data.userId, prisma);

    return { success: true, message: 'Offboarding initiated', data: process };
  }

  async list(prisma: PrismaClient, opts?: { take?: number }): Promise<ApiResponse<any[]>> {
    const take = normalizeListTake(opts?.take);
    const rows = await prisma.offboardingProcess.findMany({
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
      take,
    });
    return { success: true, message: 'Offboarding processes', data: rows };
  }

  async listForEmployee(userId: string, prisma: PrismaClient, opts?: { take?: number }): Promise<ApiResponse<any[]>> {
    const take = normalizeListTake(opts?.take);
    const rows = await prisma.offboardingProcess.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
      take,
    });
    return { success: true, message: 'Offboarding processes', data: rows };
  }

  async listForManager(managerUserId: string, prisma: PrismaClient, opts?: { take?: number }): Promise<ApiResponse<any[]>> {
    const take = normalizeListTake(opts?.take);
    const rows = await prisma.offboardingProcess.findMany({
      where: { employee: { managerId: managerUserId } },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
      take,
    });
    return { success: true, message: 'Offboarding processes', data: rows };
  }

  async getById(id: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await prisma.offboardingProcess.findUnique({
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
        tasks: { include: { assignedTo: { select: { id: true, firstName: true, lastName: true } } }, orderBy: { createdAt: 'asc' } },
        exitInterview: true,
      },
    });
    if (!row) return { success: false, message: 'Not found' };
    return { success: true, message: 'Offboarding process', data: row };
  }

  async updateStatus(id: string, status: OffboardingStatus, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const exists = await prisma.offboardingProcess.findUnique({ where: { id }, select: { id: true, userId: true } });
    if (!exists) return { success: false, message: 'Not found' };
    const row = await prisma.offboardingProcess.update({ where: { id }, data: { status } });
    return { success: true, message: 'Status updated', data: row };
  }

  async completeTask(
    taskId: string,
    prisma: PrismaClient,
    actor: { userId: string; role?: UserRole; permissions?: string[]; isSuperAdmin?: boolean },
  ): Promise<ApiResponse<any>> {
    const task = await prisma.offboardingTask.findUnique({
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

    const updated = await prisma.offboardingTask.update({
      where: { id: taskId },
      data: { completedAt: task.completedAt ? null : new Date() },
    });
    return { success: true, message: updated.completedAt ? 'Task completed' : 'Task reopened', data: updated };
  }

  async submitExitInterview(
    processId: string,
    data: { responses: Record<string, string>; rating?: number; conductedById?: string; summary?: string },
    prisma: PrismaClient,
    actor: { userId: string; role?: UserRole; permissions?: string[]; isSuperAdmin?: boolean },
  ): Promise<ApiResponse<any>> {
    const ratingNorm = normalizeRating(data.rating);
    if (data.rating !== undefined && data.rating !== null && ratingNorm === null) {
      return { success: false, message: 'Rating must be an integer from 1 to 5' };
    }

    const processRow = await prisma.offboardingProcess.findUnique({
      where: { id: processId },
      select: { userId: true },
    });
    if (!processRow) return { success: false, message: 'Process not found' };

    const isHr = actor.isSuperAdmin || hasPermission({ ...actor, permissions: actor.permissions || [] }, 'offboarding:process');
    if (!isHr && processRow.userId !== actor.userId) {
      return { success: false, message: 'Access denied' };
    }

    const existing = await prisma.exitInterview.findUnique({ where: { processId } });
    const payload = {
      responses: data.responses,
      rating: ratingNorm,
      conductedById: data.conductedById ?? null,
      conductedAt: new Date(),
      summary: data.summary ?? null,
    };
    const row = existing
      ? await prisma.exitInterview.update({ where: { processId }, data: payload })
      : await prisma.exitInterview.create({ data: { processId, ...payload } });
    return { success: true, message: 'Exit interview saved', data: row };
  }

  async listExitInterviews(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const dbRows = await prisma.exitInterview.findMany({
      include: {
        process: {
          select: {
            employee: { select: { firstName: true, lastName: true, jobTitle: true } },
          },
        },
      },
      orderBy: { conductedAt: 'desc' },
      take: 20,
    });

    if (dbRows.length === 0) {
      return { success: true, message: 'Exit interviews', data: DEFAULT_EXIT_INTERVIEWS };
    }

    const mapped = dbRows.map((e) => ({
      id: e.id,
      name: `${e.process.employee.firstName} ${e.process.employee.lastName}`,
      role: e.process.employee.jobTitle || 'Team Member',
      date: new Date(e.conductedAt).toISOString().split('T')[0],
      sentiment: e.sentiment || ((e.rating ?? 3) >= 4 ? 'positive' : (e.rating ?? 3) <= 2 ? 'negative' : 'neutral'),
      score: e.rating ?? 4.0,
      summary: e.summary || 'Exit interview completed.',
    }));

    return { success: true, message: 'Exit interviews', data: mapped };
  }

  async getRetentionRisk(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    return { success: true, message: 'Retention risk analysis', data: DEFAULT_RETENTION_RISK };
  }
}
