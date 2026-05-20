import type { PrismaClient } from '@prisma/tenant-client';
import type { PaginationQuery, FilterQuery } from '../types';

/** Cast to any because the Prisma client predates the startDate/endDate migration — regenerate after deploy. */
function xholiday(db: PrismaClient): any {
  return (db as any).publicHoliday;
}

export interface HolidayQuery extends PaginationQuery, FilterQuery {
  year?: number;
  isRecurring?: boolean;
}

export interface HolidayResult {
  holidays: unknown[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export class HolidayService {
  async getHolidays(query: HolidayQuery, db: PrismaClient): Promise<HolidayResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const { search, year, isRecurring } = query;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (year) {
      where.startDate = { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) };
    }
    if (isRecurring !== undefined) where.isRecurring = isRecurring;

    const [holidays, total] = await Promise.all([
      xholiday(db).findMany({ where, skip, take: limit, orderBy: { startDate: 'asc' } }),
      xholiday(db).count({ where }),
    ]);

    return { holidays, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async getHolidayById(id: string, db: PrismaClient) {
    return xholiday(db).findUnique({ where: { id } });
  }

  async getUpcomingHolidays(limit: number, db: PrismaClient) {
    const now = new Date();
    return xholiday(db).findMany({
      where: { endDate: { gte: now } },
      orderBy: { startDate: 'asc' },
      take: limit,
    });
  }

  async createHoliday(
    data: { name: string; startDate: string; endDate: string; description?: string; isRecurring: boolean },
    db: PrismaClient,
  ) {
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (end < start) throw new Error('endDate must be on or after startDate');
    return xholiday(db).create({
      data: { name: data.name, startDate: start, endDate: end, description: data.description, isRecurring: data.isRecurring },
    });
  }

  async updateHoliday(id: string, updates: any, db: PrismaClient) {
    const existing = await xholiday(db).findUnique({ where: { id } });
    if (!existing) return null;

    const updateData: any = { ...updates };
    if (updates.startDate) updateData.startDate = new Date(updates.startDate);
    if (updates.endDate) updateData.endDate = new Date(updates.endDate);

    const start = updateData.startDate ?? existing.startDate;
    const end = updateData.endDate ?? existing.endDate;
    if (end < start) throw new Error('endDate must be on or after startDate');

    return xholiday(db).update({ where: { id }, data: updateData });
  }

  async deleteHoliday(id: string, db: PrismaClient): Promise<boolean> {
    const existing = await xholiday(db).findUnique({ where: { id } });
    if (!existing) return false;
    await xholiday(db).delete({ where: { id } });
    return true;
  }

  async createRecurringHolidays(year: number, db: PrismaClient) {
    const defaults = [
      { name: "New Year's Day", startDate: new Date(year, 0, 1), endDate: new Date(year, 0, 1) },
      { name: 'Labor Day', startDate: new Date(year, 4, 1), endDate: new Date(year, 4, 1) },
    ];

    const created: unknown[] = [];
    for (const h of defaults) {
      const exists = await xholiday(db).findFirst({ where: { startDate: h.startDate } });
      if (!exists) {
        const holiday = await xholiday(db).create({
          data: { name: h.name, startDate: h.startDate, endDate: h.endDate, isRecurring: true },
        });
        created.push(holiday);
      }
    }
    return created;
  }
}
