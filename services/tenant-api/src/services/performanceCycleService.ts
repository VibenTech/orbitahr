import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Performance cycle service — review periods (quarterly/annual/etc.)
   that Reviews, Objectives and Calibration entries hang off of.
──────────────────────────────────────────────────────────────────── */

const CYCLE_COUNT_INCLUDE = {
  _count: { select: { reviews: { where: { deletedAt: null } } } },
} satisfies Prisma.PerformanceCycleInclude;

type CycleWithCounts = Prisma.PerformanceCycleGetPayload<{ include: typeof CYCLE_COUNT_INCLUDE }>;

export interface PerformanceCycleRow {
  id: string;
  name: string;
  type: string;
  status: string;
  startDate: string;
  endDate: string;
  reviewCount: number;
  completedCount: number;
  completion: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

async function toRow(c: CycleWithCounts, db: PrismaClient): Promise<PerformanceCycleRow> {
  const completedCount = await db.performanceReview.count({ where: { cycleId: c.id, deletedAt: null, status: 'COMPLETED' } });
  const reviewCount = c._count.reviews;
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    status: c.status,
    startDate: c.startDate.toISOString().slice(0, 10),
    endDate: c.endDate.toISOString().slice(0, 10),
    reviewCount,
    completedCount,
    completion: reviewCount > 0 ? Math.round((completedCount / reviewCount) * 100) : 0,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    deletedAt: c.deletedAt?.toISOString() ?? null,
  };
}

export interface CreatePerformanceCycleInput {
  name: string;
  type?: string;
  status?: string;
  startDate: string;
  endDate: string;
}

export class PerformanceCycleService {
  async list(workspaceId: string, db: PrismaClient): Promise<PerformanceCycleRow[]> {
    const rows = await db.performanceCycle.findMany({
      where: { workspaceId, deletedAt: null },
      include: CYCLE_COUNT_INCLUDE,
      orderBy: { startDate: 'desc' },
    });
    return Promise.all(rows.map((r) => toRow(r, db)));
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<PerformanceCycleRow | null> {
    const c = await db.performanceCycle.findFirst({ where: { id, workspaceId, deletedAt: null }, include: CYCLE_COUNT_INCLUDE });
    return c ? toRow(c, db) : null;
  }

  async create(input: CreatePerformanceCycleInput, workspaceId: string, db: PrismaClient): Promise<PerformanceCycleRow> {
    if (!input.name?.trim()) throw new Error('Cycle name is required');
    if (!input.startDate || !input.endDate) throw new Error('Start and end dates are required');
    if (new Date(input.endDate) < new Date(input.startDate)) throw new Error('End date must be after start date');

    const row = await db.performanceCycle.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        type: (input.type ?? 'QUARTERLY') as Prisma.PerformanceCycleCreateInput['type'],
        status: (input.status ?? 'DRAFT') as Prisma.PerformanceCycleCreateInput['status'],
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
      },
      include: CYCLE_COUNT_INCLUDE,
    });
    return toRow(row, db);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<PerformanceCycleRow> {
    const existing = await db.performanceCycle.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Cycle not found');

    const data: Prisma.PerformanceCycleUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (patch.type !== undefined) data.type = patch.type as Prisma.PerformanceCycleUpdateInput['type'];
    if (patch.status !== undefined) data.status = patch.status as Prisma.PerformanceCycleUpdateInput['status'];
    if (patch.startDate !== undefined) data.startDate = new Date(patch.startDate as string);
    if (patch.endDate !== undefined) data.endDate = new Date(patch.endDate as string);
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch) data.deletedAt = patch.archivedAt ? new Date(patch.archivedAt as string) : null;

    const row = await db.performanceCycle.update({ where: { id }, data, include: CYCLE_COUNT_INCLUDE });
    return toRow(row, db);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.performanceCycle.findFirst({
      where: { id, workspaceId, deletedAt: null },
      select: { id: true, _count: { select: { reviews: { where: { deletedAt: null } } } } },
    });
    if (!existing) throw new Error('Cycle not found');
    if (existing._count.reviews > 0) throw new Error('Cannot delete a cycle with active reviews — remove or reassign them first');
    await db.performanceCycle.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.performanceCycle.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.performanceCycle.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  async duplicate(id: string, workspaceId: string, db: PrismaClient): Promise<PerformanceCycleRow> {
    const src = await db.performanceCycle.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!src) throw new Error('Cycle not found');
    const row = await db.performanceCycle.create({
      data: {
        workspaceId,
        name: `${src.name} (copy)`,
        type: src.type,
        status: 'DRAFT',
        startDate: src.startDate,
        endDate: src.endDate,
      },
      include: CYCLE_COUNT_INCLUDE,
    });
    return toRow(row, db);
  }
}

export const performanceCycleService = new PerformanceCycleService();
