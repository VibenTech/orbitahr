import type { Prisma, PrismaClient, HolidayType } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Holiday service — workspace-scoped master data. Single-day rows
   (no start/end range) per the enterprise schema.
──────────────────────────────────────────────────────────────────── */

export interface HolidayRow {
  id: string;
  name: string;
  date: string;
  region: string | null;
  type: HolidayType;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toHolidayRow(h: {
  id: string; name: string; date: Date; region: string | null; type: HolidayType;
  createdAt: Date; updatedAt: Date; deletedAt: Date | null;
}): HolidayRow {
  return {
    id: h.id,
    name: h.name,
    date: h.date.toISOString(),
    region: h.region,
    type: h.type,
    createdAt: h.createdAt.toISOString(),
    updatedAt: h.updatedAt.toISOString(),
    deletedAt: h.deletedAt?.toISOString() ?? null,
  };
}

function startOfUtcDay(input: Date | string): Date {
  const d = new Date(input);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

export interface HolidayListFilters {
  year?: number;
  search?: string;
}

export interface CreateHolidayInput {
  name: string;
  date: string;
  region?: string;
  type?: string;
}

const TYPE_VALUES: HolidayType[] = ['PUBLIC', 'COMPANY', 'REGIONAL'];

function normalizeType(input: unknown): HolidayType {
  if (typeof input !== 'string') return 'PUBLIC';
  const upper = input.trim().toUpperCase();
  return (TYPE_VALUES as string[]).includes(upper) ? (upper as HolidayType) : 'PUBLIC';
}

export class HolidayService {
  async list(filters: HolidayListFilters, workspaceId: string, db: PrismaClient): Promise<HolidayRow[]> {
    const where: Prisma.HolidayWhereInput = { workspaceId, deletedAt: null };
    if (filters.year) {
      where.date = { gte: new Date(Date.UTC(filters.year, 0, 1)), lt: new Date(Date.UTC(filters.year + 1, 0, 1)) };
    }
    if (filters.search?.trim()) {
      where.name = { contains: filters.search.trim(), mode: 'insensitive' };
    }
    const rows = await db.holiday.findMany({ where, orderBy: { date: 'asc' } });
    return rows.map(toHolidayRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<HolidayRow | null> {
    const h = await db.holiday.findFirst({ where: { id, workspaceId, deletedAt: null } });
    return h ? toHolidayRow(h) : null;
  }

  async getUpcoming(limit: number, workspaceId: string, db: PrismaClient): Promise<HolidayRow[]> {
    const rows = await db.holiday.findMany({
      where: { workspaceId, deletedAt: null, date: { gte: startOfUtcDay(new Date()) } },
      orderBy: { date: 'asc' },
      take: limit,
    });
    return rows.map(toHolidayRow);
  }

  async create(input: CreateHolidayInput, workspaceId: string, db: PrismaClient): Promise<HolidayRow> {
    if (!input.name?.trim()) throw new Error('Holiday name is required');
    if (!input.date) throw new Error('Holiday date is required');
    const holiday = await db.holiday.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        date: startOfUtcDay(input.date),
        region: input.region,
        type: normalizeType(input.type),
      },
    });
    return toHolidayRow(holiday);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<HolidayRow> {
    const existing = await db.holiday.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Holiday not found');

    const data: Prisma.HolidayUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.date === 'string') data.date = startOfUtcDay(patch.date);
    if (patch.region !== undefined) data.region = patch.region as string | null;
    if (patch.type !== undefined) data.type = normalizeType(patch.type);
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const holiday = await db.holiday.update({ where: { id }, data });
    return toHolidayRow(holiday);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.holiday.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Holiday not found');
    await db.holiday.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.holiday.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.holiday.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }
}

export const holidayService = new HolidayService();
