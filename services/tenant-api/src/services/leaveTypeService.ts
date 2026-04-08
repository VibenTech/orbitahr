import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

export interface CreateLeaveTypeData {
  name: string;
  description?: string;
  maxDaysPerYear: number;
  isPaid: boolean;
  requiresApproval: boolean;
  isActive: boolean;
}

export interface UpdateLeaveTypeData {
  name?: string;
  description?: string;
  maxDaysPerYear?: number;
  isPaid?: boolean;
  requiresApproval?: boolean;
  isActive?: boolean;
}

export interface LeaveTypeFilters {
  isActive?: boolean;
  search?: string;
}

export class LeaveTypeService {
  async createLeaveType(data: CreateLeaveTypeData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.leaveType.findFirst({ where: { name: data.name } });
    if (existing) return { success: false, message: 'Leave type with this name already exists' };

    const leaveType = await db.leaveType.create({
      data: {
        name: data.name,
        description: data.description,
        maxDaysPerYear: data.maxDaysPerYear,
        isPaid: data.isPaid,
        requiresApproval: data.requiresApproval,
        isActive: data.isActive,
      },
    });
    return { success: true, message: 'Leave type created successfully', data: leaveType };
  }

  async getLeaveTypes(filters: LeaveTypeFilters = {}, db: PrismaClient): Promise<ApiResponse<unknown[]>> {
    const where: any = {};
    if (filters.isActive !== undefined) where.isActive = filters.isActive;
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const leaveTypes = await db.leaveType.findMany({ where, orderBy: { name: 'asc' } });
    return { success: true, message: 'Leave types retrieved successfully', data: leaveTypes };
  }

  async getLeaveTypeById(id: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const leaveType = await db.leaveType.findUnique({ where: { id } });
    if (!leaveType) return { success: false, message: 'Leave type not found' };
    return { success: true, message: 'Leave type retrieved successfully', data: leaveType };
  }

  async updateLeaveType(id: string, data: UpdateLeaveTypeData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.leaveType.findUnique({ where: { id } });
    if (!existing) return { success: false, message: 'Leave type not found' };

    if (data.name && data.name !== existing.name) {
      const duplicate = await db.leaveType.findFirst({ where: { name: data.name, id: { not: id } } });
      if (duplicate) return { success: false, message: 'Leave type with this name already exists' };
    }

    const updated = await db.leaveType.update({ where: { id }, data: { ...data, updatedAt: new Date() } });
    return { success: true, message: 'Leave type updated successfully', data: updated };
  }

  async deleteLeaveType(id: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.leaveType.findUnique({ where: { id }, include: { leaveRequests: true } });
    if (!existing) return { success: false, message: 'Leave type not found' };
    if (existing.leaveRequests.length > 0) {
      return { success: false, message: 'Cannot delete leave type that has associated leave requests. Please deactivate it instead.' };
    }
    await db.leaveType.delete({ where: { id } });
    return { success: true, message: 'Leave type deleted successfully' };
  }

  async getLeaveTypeUsageStats(db: PrismaClient): Promise<ApiResponse<unknown>> {
    const leaveTypes = await db.leaveType.findMany({
      include: {
        leaveRequests: {
          where: { status: 'ADMIN_APPROVED' },
          select: { daysRequested: true, startDate: true },
        },
      },
    });

    const currentYear = new Date().getFullYear();
    const stats = leaveTypes.map((lt) => {
      const thisYearDaysUsed = lt.leaveRequests
        .filter((r) => new Date(r.startDate).getFullYear() === currentYear)
        .reduce((sum, r) => sum + r.daysRequested, 0);
      return {
        id: lt.id,
        name: lt.name,
        maxDaysPerYear: lt.maxDaysPerYear,
        totalDaysUsed: lt.leaveRequests.reduce((sum, r) => sum + r.daysRequested, 0),
        thisYearDaysUsed,
        remainingDays: lt.maxDaysPerYear - thisYearDaysUsed,
        isActive: lt.isActive,
        totalRequests: lt.leaveRequests.length,
      };
    });
    return { success: true, message: 'Leave type usage stats retrieved successfully', data: stats };
  }
}
