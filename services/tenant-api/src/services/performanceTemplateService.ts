import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Review template service — reusable question sets attached to reviews.
──────────────────────────────────────────────────────────────────── */

export interface TemplateQuestion {
  id: string;
  label: string;
  kind: 'rating' | 'text';
}

export interface PerformanceReviewTemplateRow {
  id: string;
  name: string;
  description: string | null;
  type: string;
  questions: TemplateQuestion[];
  isDefault: boolean;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(t: Prisma.PerformanceReviewTemplateGetPayload<{ include: { _count: { select: { reviews: true } } } }>): PerformanceReviewTemplateRow {
  return {
    id: t.id,
    name: t.name,
    description: t.description,
    type: t.type,
    questions: Array.isArray(t.questions) ? (t.questions as unknown as TemplateQuestion[]) : [],
    isDefault: t.isDefault,
    reviewCount: t._count.reviews,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    deletedAt: t.deletedAt?.toISOString() ?? null,
  };
}

export interface CreateTemplateInput {
  name: string;
  description?: string;
  type?: string;
  questions?: TemplateQuestion[];
  isDefault?: boolean;
}

export class PerformanceTemplateService {
  async list(workspaceId: string, db: PrismaClient): Promise<PerformanceReviewTemplateRow[]> {
    const rows = await db.performanceReviewTemplate.findMany({
      where: { workspaceId, deletedAt: null },
      include: { _count: { select: { reviews: true } } },
      orderBy: { name: 'asc' },
    });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<PerformanceReviewTemplateRow | null> {
    const t = await db.performanceReviewTemplate.findFirst({
      where: { id, workspaceId, deletedAt: null },
      include: { _count: { select: { reviews: true } } },
    });
    return t ? toRow(t) : null;
  }

  async create(input: CreateTemplateInput, workspaceId: string, db: PrismaClient): Promise<PerformanceReviewTemplateRow> {
    if (!input.name?.trim()) throw new Error('Template name is required');

    if (input.isDefault) {
      await db.performanceReviewTemplate.updateMany({ where: { workspaceId, isDefault: true }, data: { isDefault: false } });
    }

    const row = await db.performanceReviewTemplate.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        description: input.description,
        type: (input.type ?? 'MANAGER') as Prisma.PerformanceReviewTemplateCreateInput['type'],
        questions: (input.questions ?? []) as unknown as Prisma.InputJsonValue,
        isDefault: input.isDefault ?? false,
      },
      include: { _count: { select: { reviews: true } } },
    });
    return toRow(row);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<PerformanceReviewTemplateRow> {
    const existing = await db.performanceReviewTemplate.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Template not found');

    if (patch.isDefault === true) {
      await db.performanceReviewTemplate.updateMany({ where: { workspaceId, isDefault: true, id: { not: id } }, data: { isDefault: false } });
    }

    const data: Prisma.PerformanceReviewTemplateUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (patch.description !== undefined) data.description = patch.description as string | null;
    if (patch.type !== undefined) data.type = patch.type as Prisma.PerformanceReviewTemplateUpdateInput['type'];
    if (patch.questions !== undefined) data.questions = patch.questions as unknown as Prisma.InputJsonValue;
    if (patch.isDefault !== undefined) data.isDefault = patch.isDefault as boolean;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch) data.deletedAt = patch.archivedAt ? new Date(patch.archivedAt as string) : null;

    const row = await db.performanceReviewTemplate.update({ where: { id }, data, include: { _count: { select: { reviews: true } } } });
    return toRow(row);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.performanceReviewTemplate.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Template not found');
    await db.performanceReviewTemplate.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.performanceReviewTemplate.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.performanceReviewTemplate.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  async duplicate(id: string, workspaceId: string, db: PrismaClient): Promise<PerformanceReviewTemplateRow> {
    const src = await db.performanceReviewTemplate.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!src) throw new Error('Template not found');
    const row = await db.performanceReviewTemplate.create({
      data: {
        workspaceId,
        name: `${src.name} (copy)`,
        description: src.description,
        type: src.type,
        questions: src.questions as Prisma.InputJsonValue,
        isDefault: false,
      },
      include: { _count: { select: { reviews: true } } },
    });
    return toRow(row);
  }
}

export const performanceTemplateService = new PerformanceTemplateService();
