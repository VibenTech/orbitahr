import type { PrismaClient } from '@prisma/tenant-client';
import { NotificationService } from './notificationService';

const notificationService = new NotificationService();

function xdb(prisma: PrismaClient): any { return prisma; }

const USER_SELECT = { id: true, firstName: true, lastName: true, email: true };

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
    const action = await xdb(db).disciplinaryAction.create({
      data: {
        userId: data.userId,
        type: data.type as any,
        description: data.description,
        actionDate: new Date(data.actionDate),
        status: (data.status as any) ?? 'ACTIVE',
        issuedById: data.issuedById,
        notes: data.notes,
      },
      include: {
        user: { select: USER_SELECT },
        issuedBy: { select: USER_SELECT },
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
    const where: any = {};
    if (filters.userId) where.userId = filters.userId;
    if (filters.status) where.status = filters.status;
    if (filters.type) where.type = filters.type;

    const actions = await xdb(db).disciplinaryAction.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: USER_SELECT },
        issuedBy: { select: USER_SELECT },
      },
    });
    return { success: true, data: actions };
  },

  async getById(id: string, db: PrismaClient) {
    const action = await xdb(db).disciplinaryAction.findUnique({
      where: { id },
      include: {
        user: { select: USER_SELECT },
        issuedBy: { select: USER_SELECT },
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

    const action = await xdb(db).disciplinaryAction.update({
      where: { id },
      data: updateData,
      include: {
        user: { select: USER_SELECT },
        issuedBy: { select: USER_SELECT },
      },
    });
    return { success: true, data: action };
  },

  async delete(id: string, db: PrismaClient) {
    await xdb(db).disciplinaryAction.delete({ where: { id } });
    return { success: true, message: 'Disciplinary action deleted' };
  },
};
