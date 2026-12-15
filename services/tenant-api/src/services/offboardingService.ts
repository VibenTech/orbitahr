import { PrismaClient, OffboardingStatus, OffboardingReason } from '@prisma/tenant-client';
import { type ApiResponse, UserRole } from '../types';
import { NotificationService } from './notificationService';
import { hasPermission } from '../utils/hasPermission';
import { PAY_PERIODS_PER_YEAR } from './employeeService';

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
    workspaceId: string,
  ): Promise<ApiResponse<any>> {
    // Check if target employee exists
    const employee = await prisma.employee.findUnique({ where: { id: data.userId } });
    if (employee && employee.workspaceId !== workspaceId) return { success: false, message: "Employee not found" };
    if (!employee) return { success: false, message: 'Employee not found' };

    // One exit is kept per employee. A cancelled or archived one, or one from before they were
    // rehired, makes way for the new one.
    const previous = await prisma.offboardingProcess.findFirst({
      where: { userId: data.userId, employee: { workspaceId } },
      select: { id: true, status: true, deletedAt: true },
    });
    if (previous && !previous.deletedAt && previous.status === 'IN_PROGRESS') {
      return { success: false, message: 'Offboarding process already exists for this employee' };
    }
    if (employee.status === 'TERMINATED' && previous?.status === 'COMPLETED') {
      return { success: false, message: 'This person has already left the company' };
    }

    const process = await prisma.$transaction(async (tx) => {
      if (previous) await tx.offboardingProcess.delete({ where: { id: previous.id } });
      const proc = await tx.offboardingProcess.create({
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

      // Cascade employee status to OFFBOARDING
      await tx.employee.update({
        where: { id: data.userId },
        data: { status: 'OFFBOARDING' },
      });

      return proc;
    });

    notificationService.offboardingStarted(employee.userId ?? data.userId, prisma);

    return { success: true, message: 'Offboarding initiated', data: process };
  }

  async list(prisma: PrismaClient, workspaceId: string, opts?: { take?: number }): Promise<ApiResponse<any[]>> {
    const take = normalizeListTake(opts?.take);
    const rows = await prisma.offboardingProcess.findMany({
      // Scoped through employee: OffboardingProcess.workspaceId is nullable, so
      // filtering on it directly would drop legacy rows. Employee.workspaceId is required.
      where: { deletedAt: null, employee: { workspaceId } },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
      take,
    });
    return { success: true, message: 'Offboarding processes', data: rows };
  }

  async listForEmployee(userId: string, prisma: PrismaClient, workspaceId: string, opts?: { take?: number }): Promise<ApiResponse<any[]>> {
    const take = normalizeListTake(opts?.take);
    const rows = await prisma.offboardingProcess.findMany({
      where: { userId, deletedAt: null, employee: { workspaceId } },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
      take,
    });
    return { success: true, message: 'Offboarding processes', data: rows };
  }

  async listForManager(managerUserId: string, prisma: PrismaClient, workspaceId: string, opts?: { take?: number }): Promise<ApiResponse<any[]>> {
    const take = normalizeListTake(opts?.take);
    const rows = await prisma.offboardingProcess.findMany({
      where: { employee: { managerId: managerUserId, workspaceId }, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: processListInclude,
      take,
    });
    return { success: true, message: 'Offboarding processes', data: rows };
  }

  async getById(id: string, prisma: PrismaClient, workspaceId: string): Promise<ApiResponse<any>> {
    const row = await prisma.offboardingProcess.findFirst({
      where: { id, deletedAt: null, employee: { workspaceId } },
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

  async updateStatus(id: string, status: OffboardingStatus, prisma: PrismaClient, workspaceId: string): Promise<ApiResponse<any>> {
    const exists = await prisma.offboardingProcess.findFirst({
      where: { id, deletedAt: null, employee: { workspaceId } },
      select: { id: true, userId: true, lastWorkingDate: true },
    });
    if (!exists) return { success: false, message: 'Not found' };

    const result = await prisma.$transaction(async (tx) => {
      const row = await tx.offboardingProcess.update({
        where: { id },
        data: { status },
      });

      if (status === 'COMPLETED') {
        // Cascade: Employee -> TERMINATED, User -> SUSPENDED, delete Sessions
        await tx.employee.update({
          where: { id: exists.userId },
          data: { status: 'TERMINATED', endDate: exists.lastWorkingDate },
        });

        // Find user by employee ID or userId
        const user = await tx.user.findFirst({
          where: { OR: [{ id: exists.userId }, { employees: { some: { id: exists.userId } } }] },
          select: { id: true },
        });

        if (user) {
          await tx.user.update({
            where: { id: user.id },
            data: { status: 'SUSPENDED' },
          });

          await tx.session.deleteMany({
            where: { userId: user.id },
          });
        }
      } else if (status === 'CANCELLED') {
        await tx.employee.update({
          where: { id: exists.userId },
          data: { status: 'ACTIVE' },
        });
      } else if (status === 'IN_PROGRESS') {
        await tx.employee.update({
          where: { id: exists.userId },
          data: { status: 'OFFBOARDING' },
        });
      }

      return row;
    });

    return { success: true, message: 'Status updated', data: result };
  }

  async deleteProcess(id: string, prisma: PrismaClient, workspaceId: string): Promise<ApiResponse<any>> {
    const exists = await prisma.offboardingProcess.findFirst({
      where: { id, deletedAt: null, employee: { workspaceId } },
      select: { id: true },
    });
    if (!exists) return { success: false, message: 'Not found' };

    const row = await prisma.offboardingProcess.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { success: true, message: 'Offboarding process deleted', data: row };
  }

  async completeTask(
    taskId: string,
    prisma: PrismaClient,
    workspaceId: string,
    actor: { userId: string; role?: UserRole; permissions?: string[]; isSuperAdmin?: boolean },
  ): Promise<ApiResponse<any>> {
    const task = await prisma.offboardingTask.findFirst({
      where: { id: taskId, process: { employee: { workspaceId } } },
      include: {
        process: {
          include: {
            employee: { select: { managerId: true } },
          },
        },
      },
    });
    if (!task) return { success: false, message: 'Task not found' };

    const isHr = actor.isSuperAdmin || hasPermission({ ...actor, permissions: actor.permissions || [] }, 'offboarding:edit');
    const isLeavingEmployee = task.process.userId === actor.userId;
    const isAssignee = task.assignedToId === actor.userId;
    const isManagerOfLeaver = task.process.employee.managerId === actor.userId;

    // Leaving employee can only complete tasks explicitly assigned to them or non-sensitive tasks
    const isSensitiveCategory = task.category ? ['IT', 'FINANCE', 'LEGAL'].includes(task.category) : false;
    if (isLeavingEmployee && isSensitiveCategory && !isAssignee && !isHr) {
      return { success: false, message: 'Access denied' };
    }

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
    workspaceId: string,
    actor: { userId: string; role?: UserRole; permissions?: string[]; isSuperAdmin?: boolean },
  ): Promise<ApiResponse<any>> {
    const ratingNorm = normalizeRating(data.rating);
    if (data.rating !== undefined && data.rating !== null && ratingNorm === null) {
      return { success: false, message: 'Rating must be an integer from 1 to 5' };
    }

    const processRow = await prisma.offboardingProcess.findFirst({
      where: { id: processId, deletedAt: null, employee: { workspaceId } },
      select: { userId: true },
    });
    if (!processRow) return { success: false, message: 'Process not found' };

    const isHr = actor.isSuperAdmin || hasPermission({ ...actor, permissions: actor.permissions || [] }, 'offboarding:edit');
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

  async listExitInterviews(prisma: PrismaClient, workspaceId: string): Promise<ApiResponse<any[]>> {
    const dbRows = await prisma.exitInterview.findMany({
      where: { process: { deletedAt: null, employee: { workspaceId } } },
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
      return { success: true, message: 'Exit interviews', data: [] };
    }

    const mapped = dbRows.map((e) => ({
      id: e.id,
      name: `${e.process.employee.firstName} ${e.process.employee.lastName}`,
      role: e.process.employee.jobTitle || 'Team Member',
      date: new Date(e.conductedAt).toISOString().split('T')[0],
      sentiment: e.sentiment || ((e.rating ?? 3) >= 4 ? 'positive' : (e.rating ?? 3) <= 2 ? 'negative' : 'neutral'),
      score: e.rating,
      reason: (e.responses as Record<string, unknown> | null)?.reasonForLeaving ?? null,
      summary: e.summary || 'Exit interview completed.',
    }));

    return { success: true, message: 'Exit interviews', data: mapped };
  }

  async getRetentionRisk(prisma: PrismaClient, workspaceId: string): Promise<ApiResponse<any[]>> {
    return { success: true, message: 'Retention risk analysis', data: [] };
  }

  async getFinalSettlement(processId: string, prisma: PrismaClient, workspaceId: string): Promise<ApiResponse<any>> {
    const process = await prisma.offboardingProcess.findFirst({
      where: { id: processId, deletedAt: null, employee: { workspaceId } },
      include: {
        employee: {
          select: { id: true, firstName: true, lastName: true, salary: true },
        },
      },
    });

    if (!process) {
      return { success: false, message: 'Process not found' };
    }

    // The same pay record payroll reads. Employee.salary is only a legacy
    // fallback, and holds the annual figure. Both are stored in cents.
    const compensation = await prisma.employeeCompensation.findFirst({
      where: { employeeId: process.employee.id, effectiveFrom: { lte: process.lastWorkingDate } },
      orderBy: { effectiveFrom: 'desc' },
      select: { baseSalary: true, payFrequency: true },
    });
    const annualCents = compensation
      ? compensation.baseSalary * (PAY_PERIODS_PER_YEAR[compensation.payFrequency] ?? 12)
      : process.employee.salary;

    if (annualCents === null) {
      return { success: false, message: 'Employee has no base salary' };
    }

    const lastDate = new Date(process.lastWorkingDate);
    const year = lastDate.getUTCFullYear();
    const month = lastDate.getUTCMonth();

    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const daysWorked = lastDate.getUTCDate();

    const monthlySalary = annualCents / 100 / 12;
    const finalSalary = Math.round((monthlySalary / daysInMonth) * daysWorked * 100) / 100;

    return {
      success: true,
      message: 'Final settlement calculated',
      data: {
        daysWorked,
        daysInMonth,
        finalSalary,
      },
    };
  }
}
