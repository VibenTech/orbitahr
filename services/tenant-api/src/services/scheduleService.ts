import { parseShiftHours } from '../utils/clockTime';
import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Schedule service — workspace-scoped shift definitions.
   Per-employee assignment to a schedule lives in ScheduleAssignment
   (see scheduleAssignmentService.ts).
──────────────────────────────────────────────────────────────────── */

export interface ScheduleRow {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  color: string;
  recurrence: string;
  assignedCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

type ScheduleWithCount = Prisma.ScheduleGetPayload<{ include: { _count: { select: { assignments: true } } } }>;

function toRow(s: ScheduleWithCount): ScheduleRow {
  return {
    id: s.id,
    name: s.name,
    startTime: s.startTime,
    endTime: s.endTime,
    color: s.color,
    recurrence: s.recurrence,
    assignedCount: s._count.assignments,
    publishedAt: s.publishedAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    deletedAt: s.deletedAt?.toISOString() ?? null,
  };
}

export interface ScheduleListFilters {
  search?: string;
}

export interface CreateScheduleInput {
  name: string;
  startTime: string;
  endTime: string;
  color?: string;
  recurrence?: string;
}

export class ScheduleService {
  async list(filters: ScheduleListFilters, workspaceId: string, db: PrismaClient): Promise<ScheduleRow[]> {
    const where: Prisma.ScheduleWhereInput = { workspaceId, deletedAt: null };
    if (filters.search?.trim()) where.name = { contains: filters.search.trim(), mode: 'insensitive' };
    const rows = await db.schedule.findMany({ where, include: { _count: { select: { assignments: true } } }, orderBy: { startTime: 'asc' } });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<ScheduleRow | null> {
    const s = await db.schedule.findFirst({ where: { id, workspaceId, deletedAt: null }, include: { _count: { select: { assignments: true } } } });
    return s ? toRow(s) : null;
  }

  async create(input: CreateScheduleInput, workspaceId: string, db: PrismaClient): Promise<ScheduleRow> {
    if (!input.name?.trim()) throw new Error('Shift name is required');
    if (!input.startTime || !input.endTime) throw new Error('Start and end time are required');
    const { startTime, endTime } = parseShiftHours(input.startTime, input.endTime);
    const existing = await db.schedule.findFirst({ where: { workspaceId, name: { equals: input.name.trim(), mode: 'insensitive' }, deletedAt: null }, select: { id: true } });
    if (existing) throw new Error('A shift with this name already exists');

    const schedule = await db.schedule.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        startTime,
        endTime,
        color: input.color ?? 'blue',
        recurrence: input.recurrence ?? 'weekdays',
      },
      include: { _count: { select: { assignments: true } } },
    });
    return toRow(schedule);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<ScheduleRow> {
    const existing = await db.schedule.findFirst({ where: { id, workspaceId }, select: { startTime: true, endTime: true } });
    if (!existing) throw new Error('Shift not found');

    const data: Prisma.ScheduleUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    const nextStart = patch.startTime ?? patch.start;
    const nextEnd = patch.endTime ?? patch.end;
    if (nextStart !== undefined || nextEnd !== undefined) {
      Object.assign(data, parseShiftHours(nextStart ?? existing.startTime, nextEnd ?? existing.endTime));
    }
    if (typeof patch.color === 'string') data.color = patch.color;
    if (typeof patch.recurrence === 'string') data.recurrence = patch.recurrence;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const schedule = await db.schedule.update({ where: { id }, data, include: { _count: { select: { assignments: true } } } });
    return toRow(schedule);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.schedule.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Shift not found');
    await db.schedule.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.schedule.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.schedule.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  /** Stamps publishedAt on every staffed shift so employees see it went live — the "Publish" header action. */
  async publishAll(workspaceId: string, db: PrismaClient): Promise<number> {
    const res = await db.schedule.updateMany({
      where: { workspaceId, deletedAt: null, assignments: { some: {} } },
      data: { publishedAt: new Date() },
    });
    return res.count;
  }
}

export const scheduleService = new ScheduleService();
