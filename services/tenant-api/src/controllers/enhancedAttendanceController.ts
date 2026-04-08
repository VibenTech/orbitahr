import { getDb } from '../utils/getDb';
import type { Request, Response } from 'express';
import { EnhancedAttendanceService } from '../services/enhancedAttendanceService';
import { AttendanceRulesService } from '../services/attendanceRulesService';
import { successResponse, errorResponse } from '../utils/response';

interface AuthRequest extends Request {
  user: {
    id: string;
    email: string;
    companyId: string;
    role: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  };
}

export class EnhancedAttendanceController {
  private attendanceService: EnhancedAttendanceService;
  private rulesService: AttendanceRulesService;

  constructor() {
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    this.attendanceService = new EnhancedAttendanceService(prisma);
    this.rulesService = new AttendanceRulesService();
  }

  // Check in with rules validation
  checkIn = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { location, latitude, longitude, notes, locationValidation } = req.body;
      const userId = req.user.id;
      const companyId = req.user.companyId;

      const result = await this.attendanceService.checkIn(
        userId,
        companyId,
        new Date(),
        location,
        latitude,
        longitude,
        notes,
        locationValidation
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
  checkOut = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { location, latitude, longitude, notes } = req.body;
      const userId = req.user.id;
      const companyId = req.user.companyId;

      const result = await this.attendanceService.checkOut(
        userId,
        companyId,
        new Date(),
        location,
        latitude,
        longitude,
        notes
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

  // Get today's attendance status
  getTodayAttendance = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user.id;
      const companyId = req.user.companyId;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const attendance = await this.attendanceService['prisma'].attendance.findFirst({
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

      res.status(200).json(successResponse({
        attendance,
        status: attendance.checkOut ? 'checked_out' : 'checked_in',
        message: attendance.checkOut ? 'Checked out' : 'Checked in'
      }));
    } catch (error) {
      console.error('Get today attendance controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Get attendance summary with rules validation
  getAttendanceSummary = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user.id;
      const companyId = req.user.companyId;
      const { startDate, endDate } = req.query;

      const start = startDate ? new Date(startDate as string) : new Date();
      const end = endDate ? new Date(endDate as string) : new Date();

      const summary = await this.attendanceService.getAttendanceSummary(
        userId,
        companyId,
        start,
        end
      );

      res.status(200).json(successResponse(summary));
    } catch (error) {
      console.error('Get attendance summary controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Get overtime calculation for payroll
  getOvertimeCalculation = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user.id;
      const companyId = req.user.companyId;
      const { startDate, endDate, hourlyRate } = req.query;

      if (!hourlyRate) {
        res.status(400).json(errorResponse('Hourly rate is required'));
        return;
      }

      const start = startDate ? new Date(startDate as string) : new Date();
      const end = endDate ? new Date(endDate as string) : new Date();

      const calculation = await this.attendanceService.getOvertimeCalculation(
        userId,
        companyId,
        start,
        end,
        parseFloat(hourlyRate as string)
      );

      res.status(200).json(successResponse(calculation));
    } catch (error) {
      console.error('Get overtime calculation controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Get attendance rules
  getAttendanceRules = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const companyId = req.user.companyId;

      const rules = await this.rulesService.getAttendanceRules(companyId);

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
  updateAttendanceRules = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const companyId = req.user.companyId;
      const rulesData = req.body;

      const rules = await this.rulesService.upsertAttendanceRules(companyId, rulesData);

      res.status(200).json(successResponse(rules, 'Attendance rules updated successfully'));
    } catch (error) {
      console.error('Update attendance rules controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  // Get attendance records with rules validation
  getAttendanceRecords = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const companyId = req.user.companyId;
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

      // Support both parameter names for backward compatibility
      const fromDate = startDate || dateFrom;
      const toDate = endDate || dateTo;

      const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
      const take = parseInt(limit as string);

      const where: any = {};

      if (userId) {
        where.userId = userId;
      } else {
        // If no specific userId, filter by users in the same company
        where.user = {
          companyId: companyId
        };
      }

      if (fromDate && toDate) {
        // Create date range that includes the entire day
        const startDate = new Date(fromDate as string);
        startDate.setHours(0, 0, 0, 0);
        
        const endDate = new Date(toDate as string);
        endDate.setHours(23, 59, 59, 999);
        
        where.date = {
          gte: startDate,
          lte: endDate
        };
      } else if (fromDate) {
        // If only fromDate is provided, filter from that date onwards
        const startDate = new Date(fromDate as string);
        startDate.setHours(0, 0, 0, 0);
        
        where.date = {
          gte: startDate
        };
      } else if (toDate) {
        // If only toDate is provided, filter up to that date
        const endDate = new Date(toDate as string);
        endDate.setHours(23, 59, 59, 999);
        
        where.date = {
          lte: endDate
        };
      }

      if (status) {
        where.status = status;
      }

      const [attendances, total] = await Promise.all([
        this.attendanceService['prisma'].attendance.findMany({
          where,
          skip,
          take,
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                companyId: true,
                department: {
                  select: {
                    name: true
                  }
                }
              }
            }
          },
          orderBy: { date: 'desc' }
        }),
        this.attendanceService['prisma'].attendance.count({ where })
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
  getAttendanceStats = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const companyId = req.user.companyId;
      const { startDate, endDate } = req.query;

      const start = startDate ? new Date(startDate as string) : new Date();
      const end = endDate ? new Date(endDate as string) : new Date();

      const stats = await this.attendanceService['prisma'].attendance.groupBy({
        by: ['status'],
        where: {
          companyId,
          date: {
            gte: start,
            lte: end
          }
        },
        _count: {
          status: true
        }
      });

      const totalEmployees = await this.attendanceService['prisma'].user.count({
        where: { companyId }
      });

      const presentToday = await this.attendanceService['prisma'].attendance.count({
        where: {
          companyId,
          date: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
            lt: new Date(new Date().setHours(23, 59, 59, 999))
          },
          status: 'PRESENT'
        }
      });

      const lateToday = await this.attendanceService['prisma'].attendance.count({
        where: {
          companyId,
          date: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
            lt: new Date(new Date().setHours(23, 59, 59, 999))
          },
          status: 'LATE'
        }
      });

      const absentToday = totalEmployees - presentToday - lateToday;

      res.status(200).json(successResponse({
        totalEmployees,
        presentToday,
        lateToday,
        absentToday,
        attendanceRate: totalEmployees > 0 ? ((presentToday + lateToday) / totalEmployees) * 100 : 0,
        lateArrivals: stats.find(s => s.status === 'LATE')?._count.status || 0,
        byStatus: stats.reduce((acc, stat) => {
          acc[stat.status] = stat._count.status;
          return acc;
        }, {} as Record<string, number>)
      }));
    } catch (error) {
      console.error('Get attendance stats controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };
}
