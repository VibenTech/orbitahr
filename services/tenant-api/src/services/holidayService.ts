import type { PrismaClient } from '@prisma/tenant-client';
import type { PaginationQuery, FilterQuery } from '../types';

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
      where.date = { gte: new Date(year, 0, 1), lt: new Date(year + 1, 0, 1) };
    }
    if (isRecurring !== undefined) where.isRecurring = isRecurring;

    const [holidays, total] = await Promise.all([
      db.publicHoliday.findMany({ where, skip, take: limit, orderBy: { date: 'asc' } }),
      db.publicHoliday.count({ where }),
    ]);

    return { holidays, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async getHolidayById(id: string, db: PrismaClient) {
    return db.publicHoliday.findUnique({ where: { id } });
  }

  async getUpcomingHolidays(limit: number, db: PrismaClient) {
    return db.publicHoliday.findMany({
      where: { date: { gte: new Date() } },
      orderBy: { date: 'asc' },
      take: limit,
    });
  }

  async createHoliday(data: { name: string; date: string; description?: string; isRecurring: boolean }, db: PrismaClient) {
    return db.publicHoliday.create({
      data: { name: data.name, date: new Date(data.date), description: data.description, isRecurring: data.isRecurring },
    });
  }

  async updateHoliday(id: string, updates: any, db: PrismaClient) {
    const existing = await db.publicHoliday.findUnique({ where: { id } });
    if (!existing) return null;

    const updateData = { ...updates };
    if (updates.date) updateData.date = new Date(updates.date);

    return db.publicHoliday.update({ where: { id }, data: updateData });
  }

  async deleteHoliday(id: string, db: PrismaClient): Promise<boolean> {
    const existing = await db.publicHoliday.findUnique({ where: { id } });
    if (!existing) return false;
    await db.publicHoliday.delete({ where: { id } });
    return true;
  }

  async createRecurringHolidays(year: number, db: PrismaClient) {
    const defaults = [
      { name: "New Year's Day", date: new Date(year, 0, 1) },
      { name: 'Labor Day', date: new Date(year, 4, 1) },
    ];

    const created: unknown[] = [];
    for (const h of defaults) {
      const exists = await db.publicHoliday.findFirst({ where: { date: h.date } });
      if (!exists) {
        const holiday = await db.publicHoliday.create({ data: { name: h.name, date: h.date, isRecurring: true } });
        created.push(holiday);
      }
    }
    return created;
  }
}
