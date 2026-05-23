import type { AttendanceRules } from '@prisma/tenant-client';
import type { Request, Response } from 'express';
import { AttendanceRulesService } from '../services/attendanceRulesService';
import type { CreateDepartmentData, DepartmentFilters, UpdateDepartmentData } from '../services/departmentService';
import { DepartmentService } from '../services/departmentService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';

const departmentService = new DepartmentService();
const attendanceRulesService = new AttendanceRulesService();

export class SettingsController {
  createDepartment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, description, managerId } = req.body;
      const departmentData: CreateDepartmentData = { name, description, managerId };
      const result = await departmentService.createDepartment(departmentData, getDb(req));
      res.status(result.success ? 201 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getDepartments = async (req: Request, res: Response): Promise<void> => {
    try {
      const page = parseInt(req.query['page'] as string) || 1;
      const limit = parseInt(req.query['limit'] as string) || 10;
      const filters: DepartmentFilters = {
        search: req.query['search'] as string,
        isActive: req.query['isActive'] !== undefined ? req.query['isActive'] === 'true' : undefined,
      };
      const result = await departmentService.getDepartments(page, limit, filters, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message, result.pagination) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getDepartmentById = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await departmentService.getDepartmentById(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updateDepartment = async (req: Request, res: Response): Promise<void> => {
    try {
      const updateData: UpdateDepartmentData = {
        name: req.body.name,
        description: req.body.description,
        managerId: req.body.managerId,
        isActive: req.body.isActive,
      };
      const result = await departmentService.updateDepartment(req.params['id'] as string, updateData, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  deleteDepartment = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await departmentService.deleteDepartment(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(null, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getDepartmentManagers = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await departmentService.getDepartmentManagers(getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getAttendanceRules = async (req: Request, res: Response): Promise<void> => {
    try {
      const rules = await attendanceRulesService.ensureAttendanceRules(getDb(req));
      res.json(successResponse(rules, 'Attendance rules retrieved successfully'));
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updateAttendanceRules = async (req: Request, res: Response): Promise<void> => {
    try {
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
        notificationEmail: req.body.notificationEmail,
        requireManagerLeaveApproval: req.body.requireManagerLeaveApproval,
        requireHrLeaveApproval: req.body.requireHrLeaveApproval,
        requireAdminLeaveApproval: req.body.requireAdminLeaveApproval,
        autoCheckOutEnabled: req.body.autoCheckOutEnabled,
        autoCheckOutTime: req.body.autoCheckOutTime,
      };
      const rules = await attendanceRulesService.updateAttendanceRules(rulesData, getDb(req));
      res.json(successResponse(rules, 'Attendance rules updated successfully'));
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  resetAttendanceRules = async (req: Request, res: Response): Promise<void> => {
    try {
      const rules = await attendanceRulesService.resetAttendanceRules(getDb(req));
      res.json(successResponse(rules, 'Attendance rules reset to defaults successfully'));
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getLeaveApprovalPolicy = async (req: Request, res: Response): Promise<void> => {
    try {
      const rules = await attendanceRulesService.upsertAttendanceRules({}, getDb(req));
      res.json(successResponse({
        requireManagerLeaveApproval: rules.requireManagerLeaveApproval,
        requireHrLeaveApproval: rules.requireHrLeaveApproval,
        requireAdminLeaveApproval: rules.requireAdminLeaveApproval,
      }, 'Leave approval policy retrieved successfully'));
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updateLeaveApprovalPolicy = async (req: Request, res: Response): Promise<void> => {
    try {
      const policyData: Partial<AttendanceRules> = {
        requireManagerLeaveApproval: req.body.requireManagerLeaveApproval,
        requireHrLeaveApproval: req.body.requireHrLeaveApproval,
        requireAdminLeaveApproval: req.body.requireAdminLeaveApproval,
        autoCheckOutEnabled: req.body.autoCheckOutEnabled,
        autoCheckOutTime: req.body.autoCheckOutTime,
      };
      const rules = await attendanceRulesService.updateAttendanceRules(policyData, getDb(req));
      res.json(successResponse({
        requireManagerLeaveApproval: rules.requireManagerLeaveApproval,
        requireHrLeaveApproval: rules.requireHrLeaveApproval,
        requireAdminLeaveApproval: rules.requireAdminLeaveApproval,
      }, 'Leave approval policy updated successfully'));
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };
}
