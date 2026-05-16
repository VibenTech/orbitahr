import type { PrismaClient } from '@prisma/tenant-client';

const USER_SELECT = { id: true, firstName: true, lastName: true, email: true };

export const salaryRevisionService = {
  async create(
    data: {
      userId: string;
      previousSalary: number;
      newSalary: number;
      effectiveDate: string;
      reason?: string;
      revisedById: string;
    },
    db: PrismaClient,
  ) {
    const revision = await db.salaryRevision.create({
      data: {
        userId: data.userId,
        previousSalary: data.previousSalary,
        newSalary: data.newSalary,
        effectiveDate: new Date(data.effectiveDate),
        reason: data.reason,
        revisedById: data.revisedById,
      },
      include: {
        user: { select: USER_SELECT },
        revisedBy: { select: USER_SELECT },
      },
    });
    return { success: true, data: revision };
  },

  async listByUser(userId: string, db: PrismaClient) {
    const revisions = await db.salaryRevision.findMany({
      where: { userId },
      orderBy: { effectiveDate: 'desc' },
      include: {
        revisedBy: { select: USER_SELECT },
      },
    });
    return { success: true, data: revisions };
  },

  async listAll(db: PrismaClient) {
    const revisions = await db.salaryRevision.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: USER_SELECT },
        revisedBy: { select: USER_SELECT },
      },
    });
    return { success: true, data: revisions };
  },
};
