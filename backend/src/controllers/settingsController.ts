import type { Request, Response } from 'express';
import { DepartmentService, type CreateDepartmentData, type UpdateDepartmentData, type DepartmentFilters } from '../services/departmentService';
import { AttendanceRulesService } from '../services/attendanceRulesService';
import type { AttendanceRules } from '@prisma/client';
import { successResponse, errorResponse } from '../utils/response';

export class SettingsController {
  private departmentService: DepartmentService;
  private attendanceRulesService: AttendanceRulesService;

  constructor() {
    this.departmentService = new DepartmentService();
    this.attendanceRulesService = new AttendanceRulesService();
  }

  // Department Management
  createDepartment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, description, managerId } = req.body;
      const companyId = (req as any).user.companyId;
      const createdBy = (req as any).user.id;

      const departmentData: CreateDepartmentData = {
        name,
        description,
        managerId
      };

      const result = await this.departmentService.createDepartment(departmentData, companyId, createdBy);

      if (result.success) {
        res.status(201).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Create department controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getDepartments = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      const filters: DepartmentFilters = {
        search: req.query.search as string,
        isActive: req.query.isActive ? req.query.isActive === 'true' : undefined
      };

      const result = await this.departmentService.getDepartments(companyId, page, limit, filters);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message, result.pagination));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get departments controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getDepartmentById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const companyId = (req as any).user.companyId;

      if (!id) {
        res.status(400).json(errorResponse('Department ID is required'));
        return;
      }

      const result = await this.departmentService.getDepartmentById(id, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(404).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Get department by ID controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  updateDepartment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const companyId = (req as any).user.companyId;

      if (!id) {
        res.status(400).json(errorResponse('Department ID is required'));
        return;
      }

      const updateData: UpdateDepartmentData = {
        name: req.body.name,
        description: req.body.description,
        managerId: req.body.managerId,
        isActive: req.body.isActive
      };

      const result = await this.departmentService.updateDepartment(id, updateData, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Update department controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  deleteDepartment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const companyId = (req as any).user.companyId;

      if (!id) {
        res.status(400).json(errorResponse('Department ID is required'));
        return;
      }

      const result = await this.departmentService.deleteDepartment(id, companyId);

      if (result.success) {
        res.status(200).json(successResponse(null, result.message));
      } else {
        res.status(400).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Delete department controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getDepartmentManagers = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;

      const result = await this.departmentService.getDepartmentManagers(companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get department managers controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  // Attendance Rules Management
  getAttendanceRules = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;

      const attendanceRules = await this.attendanceRulesService.getAttendanceRules(companyId);

      if (attendanceRules) {
        res.status(200).json(successResponse(attendanceRules, 'Attendance rules retrieved successfully'));
      } else {
        res.status(404).json(errorResponse('No attendance rules found for this company'));
      }
    } catch (error) {
      console.error('Get attendance rules controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  updateAttendanceRules = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;

      const rulesData: Partial<AttendanceRules> = {
        standardCheckInTime: req.body.standardCheckInTime,
        standardCheckOutTime: req.body.standardCheckOutTime,
        lateThreshold: req.body.lateThreshold,
        halfDayThreshold: req.body.halfDayThreshold,
        workingHoursPerDay: req.body.workingHoursPerDay,
        breakDurationMinutes: req.body.breakDurationMinutes,
        gracePeriodMinutes: req.body.gracePeriodMinutes,
        maxLateArrivalsPerMonth: req.body.maxLateArrivalsPerMonth,
        autoMarkAbsentAfterHours: req.body.autoMarkAbsentAfterHours,
        weekendWorking: req.body.weekendWorking,
        holidayWorking: req.body.holidayWorking,
        flexibleTimings: req.body.flexibleTimings,
        remoteWorkAllowed: req.body.remoteWorkAllowed,
        overtimeThreshold: req.body.overtimeThreshold,
        overtimeMultiplier: req.body.overtimeMultiplier,
        workingDays: req.body.workingDays,
        workingHoursStart: req.body.workingHoursStart,
        workingHoursEnd: req.body.workingHoursEnd,
        requireLocationCheckIn: req.body.requireLocationCheckIn,
        allowedCheckInRadius: req.body.allowedCheckInRadius,
        officeLatitude: req.body.officeLatitude,
        officeLongitude: req.body.officeLongitude,
        sendLateNotifications: req.body.sendLateNotifications,
        sendOvertimeNotifications: req.body.sendOvertimeNotifications,
        notificationEmail: req.body.notificationEmail
      };

      const attendanceRules = await this.attendanceRulesService.updateAttendanceRules(companyId, rulesData);

      res.status(200).json(successResponse(attendanceRules, 'Attendance rules updated successfully'));
    } catch (error) {
      console.error('Update attendance rules controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  resetAttendanceRules = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;

      const attendanceRules = await this.attendanceRulesService.resetAttendanceRules(companyId);

      res.status(200).json(successResponse(attendanceRules, 'Attendance rules reset to defaults successfully'));
    } catch (error) {
      console.error('Reset attendance rules controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }
}
