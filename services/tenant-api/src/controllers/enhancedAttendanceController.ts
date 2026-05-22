import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/tenant-client';
import { AttendanceRulesService } from '../services/attendanceRulesService';
import { EnhancedAttendanceService } from '../services/enhancedAttendanceService';
import { UserRole } from '../types';
import {
  buildActiveUserScopeForStats,
  buildAttendanceRecordsScope,
} from '../utils/attendanceAccess';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';

const attendanceServiceInstance = new EnhancedAttendanceService();
const rulesServiceInstance = new AttendanceRulesService();

export class EnhancedAttendanceController {
  private attendanceService = attendanceServiceInstance;
  private rulesService = rulesServiceInstance;

  // Check in with rules validation
  checkIn = async (req: Request, res: Response): Promise<void> => {
    try {
      const { location, latitude, longitude, notes, locationValidation } = req.body;
      const userId = req.user!.userId;
      const db = getDb(req);
      const result = await this.attendanceService.checkIn(
        userId,
        new Date(),
        {
          location,
          latitude,
          longitude,
          notes,
          locationValidation,
        },
        db
      );

      if (result.success) {
        res.status(200).json(successResponse({
          attendance: result.attendance,
          validation: result.validation
        }, result.message));
      } else {
        res.status(400).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Check in controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Check out with rules validation and overtime calculation
  checkOut = async (req: Request, res: Response): Promise<void> => {
    try {
      const { location, latitude, longitude, notes } = req.body;
      const userId = req.user!.userId;
      const db = getDb(req);
      const result = await this.attendanceService.checkOut(
        userId,
        new Date(),
        {
          location,
          latitude,
          longitude,
          notes,
        },
        db
      );

      if (result.success) {
        res.status(200).json(successResponse({
          attendance: result.attendance,
          validation: result.validation,
          overtimeCalculation: result.overtimeCalculation
        }, result.message));
      } else {
        res.status(400).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Check out controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  startBreak = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const db = getDb(req);
      const result = await this.attendanceService.startBreak(userId, db);

      if (result.success) {
        res.status(200).json(successResponse({ attendance: result.attendance }, result.message));
      } else {
        res.status(400).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Start break controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  endBreak = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const db = getDb(req);
      const result = await this.attendanceService.endBreak(userId, db);

      if (result.success) {
        res.status(200).json(successResponse({ attendance: result.attendance }, result.message));
      } else {
        res.status(400).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('End break controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Get today's attendance status
  getTodayAttendance = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const db = getDb(req);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const attendance = await db.attendance.findFirst({
        where: {
          userId,
          date: {
            gte: today,
            lt: tomorrow
          }
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          }
        }
      });

      if (!attendance) {
        res.status(200).json(successResponse({
          status: 'not_checked_in',
          message: 'No attendance record for today'
        }));
        return;
      }

      const rulesApplied = (attendance.rulesApplied as Record<string, any> | null) ?? {};
      const isOnBreak = !!rulesApplied['breakActive'] && !attendance.checkOut;
      const status = attendance.checkOut ? 'checked_out' : isOnBreak ? 'on_break' : 'checked_in';

      res.status(200).json(successResponse({
        attendance,
        status,
        message: attendance.checkOut ? 'Checked out' : isOnBreak ? 'On break' : 'Checked in'
      }));
    } catch (error) {
      console.error('Get today attendance controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Get attendance summary with rules validation
  getAttendanceSummary = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const { startDate, endDate } = req.query;
      const db = getDb(req);

      const start = startDate ? new Date(startDate as string) : new Date();
      const end = endDate ? new Date(endDate as string) : new Date();

      const summary = await this.attendanceService.getAttendanceSummary(
        userId,
        start,
        end,
        db
      );

      res.status(200).json(successResponse(summary));
    } catch (error) {
      console.error('Get attendance summary controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Get overtime calculation for payroll
  getOvertimeCalculation = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const { startDate, endDate, hourlyRate } = req.query;
      const db = getDb(req);

      if (!hourlyRate) {
        res.status(400).json(errorResponse('Hourly rate is required'));
        return;
      }

      const start = startDate ? new Date(startDate as string) : new Date();
      const end = endDate ? new Date(endDate as string) : new Date();

      const calculation = await this.attendanceService.getOvertimeCalculation(
        userId,
        start,
        end,
        parseFloat(hourlyRate as string),
        db
      );

      res.status(200).json(successResponse(calculation));
    } catch (error) {
      console.error('Get overtime calculation controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Get attendance rules
  getAttendanceRules = async (req: Request, res: Response): Promise<void> => {
    try {
      const rules = await this.rulesService.getAttendanceRules(getDb(req));

      if (!rules) {
        // Return default rules if none configured
        const defaultRules = this.rulesService.getDefaultRules();
        res.status(200).json(successResponse(defaultRules));
        return;
      }

      res.status(200).json(successResponse(rules));
    } catch (error) {
      console.error('Get attendance rules controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Update attendance rules
  updateAttendanceRules = async (req: Request, res: Response): Promise<void> => {
    try {
      const rulesData = req.body;
      const db = getDb(req);

      const rules = await this.rulesService.upsertAttendanceRules(rulesData, db);

      res.status(200).json(successResponse(rules, 'Attendance rules updated successfully'));
    } catch (error) {
      console.error('Update attendance rules controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Get attendance records with rules validation
  getAttendanceRecords = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        userId,
        startDate,
        endDate,
        dateFrom,
        dateTo,
        status,
        page = 1,
        limit = 10
      } = req.query;

      const db = getDb(req);
      const viewer = req.user!;

      const scope = await buildAttendanceRecordsScope(
        db,
        viewer.userId,
        viewer.role as UserRole,
        typeof userId === 'string' ? userId : undefined,
      );
      if (!scope.allowed) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }

      // Support both parameter names for backward compatibility
      const fromDate = startDate || dateFrom;
      const toDate = endDate || dateTo;

      const safePage = Math.max(1, parseInt(page as string) || 1);
      const safeLimit = Math.min(100, Math.max(1, parseInt(limit as string) || 10));
      const skip = (safePage - 1) * safeLimit;
      const take = safeLimit;

      const where: Record<string, unknown> = {
        user: { isActive: true },
      };

      if (scope.userFilter !== undefined) {
        where['userId'] = scope.userFilter;
      }

      if (fromDate && toDate) {
        const sd = new Date(fromDate as string);
        sd.setHours(0, 0, 0, 0);
        const ed = new Date(toDate as string);
        ed.setHours(23, 59, 59, 999);
        where['date'] = { gte: sd, lte: ed };
      } else if (fromDate) {
        const sd = new Date(fromDate as string);
        sd.setHours(0, 0, 0, 0);
        where['date'] = { gte: sd };
      } else if (toDate) {
        const ed = new Date(toDate as string);
        ed.setHours(23, 59, 59, 999);
        where['date'] = { lte: ed };
      }

      if (status) {
        where['status'] = status;
      }

      const [attendances, total] = await Promise.all([
        db.attendance.findMany({
          where: where as Prisma.AttendanceWhereInput,
          skip,
          take,
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                department: {
                  select: { name: true }
                }
              }
            }
          },
          orderBy: { date: 'desc' }
        }),
        db.attendance.count({ where: where as Prisma.AttendanceWhereInput })
      ]);

      if (attendances.length === 0) {
        res.status(200).json(successResponse({
          attendances: [],
          pagination: {
            page: parseInt(page as string),
            limit: parseInt(limit as string),
            total: 0,
            pages: 0
          }
        }, 'No attendance records found for the specified criteria'));
      } else {
        res.status(200).json(successResponse({
          attendances,
          pagination: {
            page: parseInt(page as string),
            limit: parseInt(limit as string),
            total,
            pages: Math.ceil(total / parseInt(limit as string))
          }
        }, 'Attendance records retrieved successfully'));
      }
    } catch (error) {
      console.error('Get attendance records controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Get attendance statistics
  getAttendanceStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const { startDate, endDate } = req.query;
      const db = getDb(req);
      const viewer = req.user!;

      const start = startDate ? new Date(startDate as string) : new Date();
      const end = endDate ? new Date(endDate as string) : new Date();

      const userScope = await buildActiveUserScopeForStats(
        db,
        viewer.userId,
        viewer.role as UserRole,
      );

      const stats = await db.attendance.groupBy({
        by: ['status'],
        where: {
          date: { gte: start, lte: end },
          user: userScope,
        },
        _count: { status: true }
      });

      const totalEmployees = await db.user.count({ where: userScope });

      const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
      const todayEnd = new Date(new Date().setHours(23, 59, 59, 999));

      const todayUserFilter = { isActive: true, ...('id' in userScope ? { id: userScope.id } : {}) };

      const presentToday = await db.attendance.count({
        where: { date: { gte: todayStart, lt: todayEnd }, status: 'PRESENT', user: todayUserFilter }
      });

      const lateToday = await db.attendance.count({
        where: { date: { gte: todayStart, lt: todayEnd }, status: 'LATE', user: todayUserFilter }
      });

      const absentToday = Math.max(0, totalEmployees - presentToday - lateToday);

      res.status(200).json(successResponse({
        totalEmployees,
        presentToday,
        lateToday,
        absentToday,
        attendanceRate: totalEmployees > 0 ? ((presentToday + lateToday) / totalEmployees) * 100 : 0,
        lateArrivals: stats.find((s) => s.status === 'LATE')?._count.status ?? 0,
        byStatus: stats.reduce<Record<string, number>>((acc, stat) => {
          acc[stat.status] = stat._count.status;
          return acc;
        }, {})
      }));
    } catch (error) {
      console.error('Get attendance stats controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };
}
