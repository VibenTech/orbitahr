import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { NotificationService } from './notificationService';

const notificationService = new NotificationService();

/* ────────────────────────────────────────────────────────────────────
   Performance review service — one row per (subject, cycle, reviewer, type).
   Workspace-scoped; cycles/templates are managed by their own services.
──────────────────────────────────────────────────────────────────── */

const REVIEW_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true } },
  reviewer: { select: { id: true, firstName: true, lastName: true } },
  cycle: { select: { id: true, name: true } },
  template: { select: { id: true, name: true } },
} satisfies Prisma.PerformanceReviewInclude;

type ReviewWithRelations = Prisma.PerformanceReviewGetPayload<{ include: typeof REVIEW_INCLUDE }>;

export interface PerformanceReviewRow {
  id: string;
  employeeId: string;
  employeeName: string;
  reviewerId: string | null;
  reviewerName: string | null;
  cycleId: string;
  cycleName: string;
  templateId: string | null;
  templateName: string | null;
  type: string;
  status: string;
  score: number | null;
  dueDate: string;
  submittedAt: string | null;
  comments: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(r: ReviewWithRelations): PerformanceReviewRow {
  return {
    id: r.id,
    employeeId: r.employeeId,
    employeeName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
    reviewerId: r.reviewerId,
    reviewerName: r.reviewer ? `${r.reviewer.firstName} ${r.reviewer.lastName}`.trim() : null,
    cycleId: r.cycleId,
    cycleName: r.cycle.name,
    templateId: r.templateId,
    templateName: r.template?.name ?? null,
    type: r.type,
    status: r.status,
    score: r.score ? Number(r.score) : null,
    dueDate: r.dueDate.toISOString().slice(0, 10),
    submittedAt: r.submittedAt?.toISOString() ?? null,
    comments: r.comments,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    deletedAt: r.deletedAt?.toISOString() ?? null,
  };
}

export interface PerformanceReviewListFilters {
  search?: string;
  status?: string;
  type?: string;
  cycleId?: string;
  employeeId?: string;
}

export interface CreatePerformanceReviewInput {
  employeeId: string;
  reviewerId?: string;
  cycleId: string;
  templateId?: string;
  type: string;
  status?: string;
  score?: number;
  dueDate: string;
  comments?: string;
}

const REVIEW_TYPES = ['SELF', 'MANAGER', 'PEER', 'THREE_SIXTY'];
const REVIEW_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'COMPLETED'];

function assertReviewFields(input: { type?: unknown; status?: unknown; score?: unknown; dueDate?: unknown }): void {
  if (input.type !== undefined && !REVIEW_TYPES.includes(String(input.type))) throw new Error(`Review type must be one of: ${REVIEW_TYPES.join(', ')}`);
  if (input.status !== undefined && !REVIEW_STATUSES.includes(String(input.status))) throw new Error(`Status must be one of: ${REVIEW_STATUSES.join(', ')}`);
  if (input.score != null && !(Number(input.score) >= 0 && Number(input.score) <= 5)) throw new Error('Score must be from 0 to 5');
  if (input.dueDate !== undefined && Number.isNaN(new Date(String(input.dueDate)).getTime())) throw new Error('Due date is not a valid date');
}

export class PerformanceReviewService {
  async list(filters: PerformanceReviewListFilters, workspaceId: string, db: PrismaClient): Promise<PerformanceReviewRow[]> {
    const where: Prisma.PerformanceReviewWhereInput = { workspaceId, deletedAt: null };
    if (filters.status) where.status = filters.status as Prisma.EnumReviewStatusFilter['equals'];
    if (filters.type) where.type = filters.type as Prisma.EnumReviewTypeFilter['equals'];
    if (filters.cycleId) where.cycleId = filters.cycleId;
    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { employee: { firstName: { contains: q, mode: 'insensitive' } } },
        { employee: { lastName: { contains: q, mode: 'insensitive' } } },
        { comments: { contains: q, mode: 'insensitive' } },
      ];
    }
    const rows = await db.performanceReview.findMany({
      where,
      include: REVIEW_INCLUDE,
      orderBy: { dueDate: 'asc' },
    });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<PerformanceReviewRow | null> {
    const r = await db.performanceReview.findFirst({ where: { id, workspaceId, deletedAt: null }, include: REVIEW_INCLUDE });
    return r ? toRow(r) : null;
  }

  async create(input: CreatePerformanceReviewInput, workspaceId: string, db: PrismaClient): Promise<PerformanceReviewRow> {
    if (!input.employeeId) throw new Error('Employee is required');
    if (!input.cycleId) throw new Error('Cycle is required');
    if (!input.type) throw new Error('Review type is required');
    if (!input.dueDate) throw new Error('Due date is required');
    assertReviewFields(input);

    const [employee, cycle] = await Promise.all([
      db.employee.findFirst({ where: { id: input.employeeId, workspaceId, deletedAt: null }, select: { id: true, managerId: true } }),
      db.performanceCycle.findFirst({ where: { id: input.cycleId, workspaceId, deletedAt: null }, select: { id: true } }),
    ]);
    if (!employee) throw new Error('Employee not found');
    if (!cycle) throw new Error('Cycle not found');
    // A self-review is written by its subject; a manager review by their manager unless someone else is named.
    const reviewerId = input.type === 'SELF' ? employee.id : input.reviewerId || (input.type === 'MANAGER' ? employee.managerId : null);
    if (input.type !== 'SELF' && reviewerId === employee.id) throw new Error('Only a self-assessment can be written by the employee being reviewed');
    const reviewer = reviewerId
      ? await db.employee.findFirst({ where: { id: reviewerId, workspaceId, deletedAt: null }, select: { id: true, userId: true } })
      : null;
    if (input.reviewerId && !reviewer) throw new Error('Reviewer not found');
    if (input.templateId) {
      const template = await db.performanceReviewTemplate.findFirst({ where: { id: input.templateId, workspaceId, deletedAt: null }, select: { id: true } });
      if (!template) throw new Error('Template not found');
    }

    try {
      const row = await db.performanceReview.create({
        data: {
          workspaceId,
          employeeId: input.employeeId,
          reviewerId: reviewer?.id ?? null,
          cycleId: input.cycleId,
          templateId: input.templateId ?? null,
          type: input.type as Prisma.PerformanceReviewCreateInput['type'],
          status: (input.status ?? 'NOT_STARTED') as Prisma.PerformanceReviewCreateInput['status'],
          score: input.score ?? null,
          dueDate: new Date(input.dueDate),
          comments: input.comments,
        },
        include: REVIEW_INCLUDE,
      });
      if (reviewer?.userId) void notificationService.performanceReviewAssigned(reviewer.userId, row.cycle.name, db);
      return toRow(row);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '';
      if (msg.includes('Unique constraint')) {
        throw new Error('A review already exists for this employee, cycle, type and reviewer');
      }
      throw e;
    }
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<PerformanceReviewRow> {
    const existing = await db.performanceReview.findFirst({ where: { id, workspaceId }, select: { id: true, status: true, submittedAt: true } });
    if (!existing) throw new Error('Review not found');
    if (patch.score === '') patch = { ...patch, score: null };
    assertReviewFields(patch);

    const data: Prisma.PerformanceReviewUpdateInput = {};
    if (patch.reviewerId !== undefined) data.reviewer = patch.reviewerId ? { connect: { id: patch.reviewerId as string } } : { disconnect: true };
    if (patch.cycleId !== undefined && patch.cycleId) data.cycle = { connect: { id: patch.cycleId as string } };
    if (patch.templateId !== undefined) data.template = patch.templateId ? { connect: { id: patch.templateId as string } } : { disconnect: true };
    if (patch.type !== undefined) data.type = patch.type as Prisma.PerformanceReviewUpdateInput['type'];
    if (patch.dueDate !== undefined) data.dueDate = new Date(patch.dueDate as string);
    if (patch.comments !== undefined) data.comments = patch.comments as string | null;
    if (patch.score !== undefined) data.score = patch.score === null ? null : Number(patch.score);
    if (patch.status !== undefined) {
      data.status = patch.status as Prisma.PerformanceReviewUpdateInput['status'];
      if (patch.status === 'SUBMITTED' || (patch.status === 'COMPLETED' && !existing.submittedAt)) {
        data.submittedAt = new Date();
      }
    }
    if (patch.submittedAt !== undefined) data.submittedAt = patch.submittedAt ? new Date(patch.submittedAt as string) : null;

    // Generic CRUD engine's archive/restore actions patch these fields.
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch) data.deletedAt = patch.archivedAt ? new Date(patch.archivedAt as string) : null;

    const row = await db.performanceReview.update({ where: { id }, data, include: REVIEW_INCLUDE });
    return toRow(row);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.performanceReview.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Review not found');
    await db.performanceReview.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.performanceReview.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.performanceReview.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  async duplicate(id: string, workspaceId: string, db: PrismaClient): Promise<PerformanceReviewRow> {
    const src = await db.performanceReview.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!src) throw new Error('Review not found');
    try {
      const row = await db.performanceReview.create({
        data: {
          workspaceId,
          employeeId: src.employeeId,
          reviewerId: src.reviewerId,
          cycleId: src.cycleId,
          templateId: src.templateId,
          type: src.type,
          status: 'NOT_STARTED',
          dueDate: src.dueDate,
          comments: src.comments,
        },
        include: REVIEW_INCLUDE,
      });
      return toRow(row);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '';
      if (msg.includes('Unique constraint')) {
        throw new Error('An identical review already exists for this employee, cycle, type and reviewer');
      }
      throw e;
    }
  }

  toCsv(rows: PerformanceReviewRow[]): string {
    const header = ['Employee', 'Reviewer', 'Cycle', 'Type', 'Status', 'Score', 'Due date', 'Submitted at', 'Comments'];
    const lines = rows.map((r) =>
      [r.employeeName, r.reviewerName ?? '', r.cycleName, r.type, r.status, r.score ?? '', r.dueDate, r.submittedAt ?? '', r.comments ?? '']
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    );
    return [header.join(','), ...lines].join('\n');
  }

  /** Totals over the reviews the viewer can see. */
  async stats(rows: PerformanceReviewRow[], workspaceId: string, db: PrismaClient): Promise<{ activeCycles: number; dueCount: number; completedCount: number; avgScore: number | null }> {
    const activeCycles = await db.performanceCycle.count({ where: { workspaceId, status: 'ACTIVE', deletedAt: null } });
    const completedCount = rows.filter((r) => r.status === 'COMPLETED').length;
    const scores = rows.flatMap((r) => (r.score === null ? [] : [r.score]));
    return {
      activeCycles,
      dueCount: rows.length - completedCount,
      completedCount,
      avgScore: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
    };
  }
}

export const performanceReviewService = new PerformanceReviewService();
