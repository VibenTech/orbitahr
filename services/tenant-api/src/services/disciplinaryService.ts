import type { PrismaClient } from '@prisma/tenant-client';
import { NotificationService } from './notificationService';

const notificationService = new NotificationService();

const EMPLOYEE_SELECT = { id: true, firstName: true, lastName: true, email: true };

export const disciplinaryService = {
  async create(
    data: {
      userId: string;
      type: string;
      description: string;
      actionDate: string;
      status?: string;
      issuedById: string;
      notes?: string;
    },
    db: PrismaClient,
  ) {
    const emp = await db.employee.findUnique({
      where: { id: data.userId },
      select: { workspaceId: true }
    });
    if (!emp) {
      const err = new Error('Employee not found');
      (err as any).statusCode = 400;
      throw err;
    }
    const workspaceId = emp.workspaceId;

    const year = new Date().getFullYear();
    const prefix = `DISC-${year}-`;
    const last = await db.disciplinaryCase.findFirst({
      where: { caseId: { startsWith: prefix } },
      orderBy: { caseId: 'desc' },
      select: { caseId: true },
    });
    const seq = last ? parseInt(last.caseId.slice(prefix.length), 10) + 1 : 1;
    const caseId = `${prefix}${String(seq).padStart(3, '0')}`;

    const action = await db.disciplinaryCase.create({
      data: {
        workspaceId,
        caseId,
        employeeId: data.userId,
        type: data.type,
        description: data.description,
        actionDate: new Date(data.actionDate),
        status: (data.status as any) ?? 'ACTIVE',
        issuedByEmployeeId: data.issuedById || null,
        notes: data.notes,
        reportedDate: new Date(),
      },
      include: {
        employee: { select: EMPLOYEE_SELECT },
        issuedBy: { select: EMPLOYEE_SELECT },
      },
    });

    // Notify the affected employee
    notificationService.disciplinaryActionIssued(data.userId, data.type, db);

    return { success: true, data: action };
  },

  async listAll(
    filters: { userId?: string; status?: string; type?: string },
    db: PrismaClient,
  ) {
    const where: any = { deletedAt: null };
    if (filters.userId) where.employeeId = filters.userId;
    if (filters.status) where.status = filters.status;
    if (filters.type) where.type = filters.type;

    const actions = await db.disciplinaryCase.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        employee: { select: EMPLOYEE_SELECT },
        issuedBy: { select: EMPLOYEE_SELECT },
      },
    });
    return { success: true, data: actions };
  },

  async getById(id: string, db: PrismaClient) {
    const action = await db.disciplinaryCase.findFirst({
      where: { id, deletedAt: null },
      include: {
        employee: { select: EMPLOYEE_SELECT },
        issuedBy: { select: EMPLOYEE_SELECT },
      },
    });
    return action ? { success: true, data: action } : null;
  },

  async update(
    id: string,
    data: { status?: string; notes?: string; resolvedAt?: string },
    db: PrismaClient,
  ) {
    const updateData: any = {};
    if (data.status !== undefined) updateData.status = data.status;
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.status === 'RESOLVED') {
      updateData.resolvedAt = data.resolvedAt ? new Date(data.resolvedAt) : new Date();
    } else if (data.resolvedAt !== undefined) {
      updateData.resolvedAt = new Date(data.resolvedAt);
    }

    const action = await db.disciplinaryCase.update({
      where: { id },
      data: updateData,
      include: {
        employee: { select: EMPLOYEE_SELECT },
        issuedBy: { select: EMPLOYEE_SELECT },
      },
    });
    return { success: true, data: action };
  },

  async delete(id: string, db: PrismaClient) {
    await db.disciplinaryCase.update({
      where: { id },
      data: { deletedAt: new Date() }
    });
    return { success: true, message: 'Disciplinary action deleted' };
  },
};
