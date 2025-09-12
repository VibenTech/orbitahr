import { PrismaClient } from '@prisma/client';
import { PaginationQuery, FilterQuery } from '../types';

const prisma = new PrismaClient();

export interface HolidayQuery extends PaginationQuery, FilterQuery {
  companyId: string;
  year?: number;
  isRecurring?: boolean;
}

export interface HolidayResult {
  holidays: any[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export class HolidayService {
  /**
   * Get all holidays with pagination and filtering
   */
  async getHolidays(query: HolidayQuery): Promise<HolidayResult> {
    const { page, limit, search, year, isRecurring, companyId } = query;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {
      companyId
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } }
      ];
    }

    if (year) {
      where.date = {
        gte: new Date(year, 0, 1),
        lt: new Date(year + 1, 0, 1)
      };
    }

    if (isRecurring !== undefined) {
      where.isRecurring = isRecurring;
    }

    // Get holidays and total count
    const [holidays, total] = await Promise.all([
      prisma.publicHoliday.findMany({
        where,
        skip,
        take: limit,
        orderBy: { date: 'asc' }
      }),
      prisma.publicHoliday.count({ where })
    ]);

    return {
      holidays,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Get holiday by ID
   */
  async getHolidayById(id: string, companyId: string) {
    return prisma.publicHoliday.findFirst({
      where: {
        id,
        companyId
      }
    });
  }

  /**
   * Create a new holiday
   */
  async createHoliday(data: {
    name: string;
    date: string;
    description?: string;
    isRecurring: boolean;
    companyId: string;
  }) {
    return prisma.publicHoliday.create({
      data: {
        name: data.name,
        date: new Date(data.date),
        description: data.description,
        isRecurring: data.isRecurring,
        companyId: data.companyId
      }
    });
  }

  /**
   * Update holiday
   */
  async updateHoliday(id: string, updates: any, companyId: string) {
    // Check if holiday exists and belongs to company
    const existingHoliday = await prisma.publicHoliday.findFirst({
      where: { id, companyId }
    });

    if (!existingHoliday) {
      return null;
    }

    // Prepare update data
    const updateData: any = { ...updates };
    if (updates.date) {
      updateData.date = new Date(updates.date);
    }

    return prisma.publicHoliday.update({
      where: { id },
      data: updateData
    });
  }

  /**
   * Delete holiday
   */
  async deleteHoliday(id: string, companyId: string) {
    // Check if holiday exists and belongs to company
    const existingHoliday = await prisma.publicHoliday.findFirst({
      where: { id, companyId }
    });

    if (!existingHoliday) {
      return false;
    }

    await prisma.publicHoliday.delete({
      where: { id }
    });

    return true;
  }
}