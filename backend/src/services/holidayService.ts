import { PrismaClient, Prisma } from '@prisma/client';
import type { ApiResponse, PaginatedResponse } from '../types';

const prisma = new PrismaClient();

export interface CreateHolidayData {
  name: string;
  date: Date;
  description?: string;
  isRecurring?: boolean;
}

export interface UpdateHolidayData {
  name?: string;
  date?: Date;
  description?: string;
  isRecurring?: boolean;
}

export interface HolidayFilters {
  year?: number;
  isRecurring?: boolean;
  search?: string;
}

export class HolidayService {
  async createHoliday(data: CreateHolidayData, companyId: string): Promise<ApiResponse<any>> {
    try {
      // Check if holiday already exists for this date
      const existingHoliday = await prisma.publicHoliday.findFirst({
        where: {
          companyId,
          date: data.date
        }
      });

      if (existingHoliday) {
        return {
          success: false,
          message: 'A holiday already exists for this date'
        };
      }

      const holiday = await prisma.publicHoliday.create({
        data: {
          name: data.name,
          date: data.date,
          description: data.description,
          isRecurring: data.isRecurring || false,
          companyId
        }
      });

      return {
        success: true,
        message: 'Public holiday created successfully',
        data: holiday
      };
    } catch (error) {
      console.error('Error creating holiday:', error);
      return {
        success: false,
        message: 'Failed to create public holiday',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getHolidays(
    companyId: string,
    page: number = 1,
    limit: number = 10,
    filters: HolidayFilters = {}
  ): Promise<PaginatedResponse<any>> {
    try {
      const where: Prisma.PublicHolidayWhereInput = {
        companyId,
        ...(filters.year && {
          date: {
            gte: new Date(filters.year, 0, 1),
            lt: new Date(filters.year + 1, 0, 1)
          }
        }),
        ...(filters.isRecurring !== undefined && { isRecurring: filters.isRecurring }),
        ...(filters.search && {
          OR: [
            { name: { contains: filters.search, mode: 'insensitive' } },
            { description: { contains: filters.search, mode: 'insensitive' } }
          ]
        })
      };

      const skip = (page - 1) * limit;
      const [data, total] = await Promise.all([
        prisma.publicHoliday.findMany({
          where,
          orderBy: { date: 'asc' },
          skip,
          take: limit
        }),
        prisma.publicHoliday.count({ where })
      ]);

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      };

      return {
        success: true,
        message: 'Public holidays retrieved successfully',
        data,
        pagination
      };
    } catch (error) {
      console.error('Error getting holidays:', error);
      return {
        success: false,
        message: 'Failed to retrieve public holidays',
        error: error instanceof Error ? error.message : 'Unknown error',
        data: [],
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0
        }
      };
    }
  }

  async getHolidayById(holidayId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const holiday = await prisma.publicHoliday.findFirst({
        where: {
          id: holidayId,
          companyId
        }
      });

      if (!holiday) {
        return {
          success: false,
          message: 'Public holiday not found'
        };
      }

      return {
        success: true,
        message: 'Public holiday retrieved successfully',
        data: holiday
      };
    } catch (error) {
      console.error('Error getting holiday:', error);
      return {
        success: false,
        message: 'Failed to retrieve public holiday',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async updateHoliday(
    holidayId: string,
    data: UpdateHolidayData,
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      // Check if holiday exists
      const existingHoliday = await prisma.publicHoliday.findFirst({
        where: {
          id: holidayId,
          companyId
        }
      });

      if (!existingHoliday) {
        return {
          success: false,
          message: 'Public holiday not found'
        };
      }

      // Check if new date conflicts with existing holiday
      if (data.date && data.date.getTime() !== existingHoliday.date.getTime()) {
        const conflictingHoliday = await prisma.publicHoliday.findFirst({
          where: {
            companyId,
            date: data.date,
            id: { not: holidayId }
          }
        });

        if (conflictingHoliday) {
          return {
            success: false,
            message: 'A holiday already exists for this date'
          };
        }
      }

      const updateData: Prisma.PublicHolidayUpdateInput = {
        ...(data.name && { name: data.name }),
        ...(data.date && { date: data.date }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.isRecurring !== undefined && { isRecurring: data.isRecurring })
      };

      const updatedHoliday = await prisma.publicHoliday.update({
        where: { id: holidayId },
        data: updateData
      });

      return {
        success: true,
        message: 'Public holiday updated successfully',
        data: updatedHoliday
      };
    } catch (error) {
      console.error('Error updating holiday:', error);
      return {
        success: false,
        message: 'Failed to update public holiday',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async deleteHoliday(holidayId: string, companyId: string): Promise<ApiResponse<null>> {
    try {
      const holiday = await prisma.publicHoliday.findFirst({
        where: {
          id: holidayId,
          companyId
        }
      });

      if (!holiday) {
        return {
          success: false,
          message: 'Public holiday not found'
        };
      }

      await prisma.publicHoliday.delete({
        where: { id: holidayId }
      });

      return {
        success: true,
        message: 'Public holiday deleted successfully'
      };
    } catch (error) {
      console.error('Error deleting holiday:', error);
      return {
        success: false,
        message: 'Failed to delete public holiday',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getHolidaysInRange(companyId: string, startDate: Date, endDate: Date): Promise<ApiResponse<any[]>> {
    try {
      const holidays = await prisma.publicHoliday.findMany({
        where: {
          companyId,
          date: {
            gte: startDate,
            lte: endDate
          }
        },
        orderBy: { date: 'asc' }
      });

      return {
        success: true,
        message: 'Holidays in range retrieved successfully',
        data: holidays
      };
    } catch (error) {
      console.error('Error getting holidays in range:', error);
      return {
        success: false,
        message: 'Failed to retrieve holidays in range',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getUpcomingHolidays(companyId: string, limit: number = 5): Promise<ApiResponse<any[]>> {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const holidays = await prisma.publicHoliday.findMany({
        where: {
          companyId,
          date: {
            gte: today
          }
        },
        orderBy: { date: 'asc' },
        take: limit
      });

      return {
        success: true,
        message: 'Upcoming holidays retrieved successfully',
        data: holidays
      };
    } catch (error) {
      console.error('Error getting upcoming holidays:', error);
      return {
        success: false,
        message: 'Failed to retrieve upcoming holidays',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async createRecurringHolidays(companyId: string, year: number): Promise<ApiResponse<any>> {
    try {
      // Get all recurring holidays
      const recurringHolidays = await prisma.publicHoliday.findMany({
        where: {
          companyId,
          isRecurring: true
        }
      });

      const createdHolidays = [];

      for (const holiday of recurringHolidays) {
        // Create holiday for the specified year
        const newDate = new Date(holiday.date);
        newDate.setFullYear(year);

        // Check if holiday already exists for this year
        const existingHoliday = await prisma.publicHoliday.findFirst({
          where: {
            companyId,
            date: newDate
          }
        });

        if (!existingHoliday) {
          const newHoliday = await prisma.publicHoliday.create({
            data: {
              name: holiday.name,
              date: newDate,
              description: holiday.description,
              isRecurring: true,
              companyId
            }
          });
          createdHolidays.push(newHoliday);
        }
      }

      return {
        success: true,
        message: `Created ${createdHolidays.length} recurring holidays for ${year}`,
        data: createdHolidays
      };
    } catch (error) {
      console.error('Error creating recurring holidays:', error);
      return {
        success: false,
        message: 'Failed to create recurring holidays',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
