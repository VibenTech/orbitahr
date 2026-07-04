import type { Request, Response } from 'express';
import type { CreateLeaveTypeData, LeaveTypeFilters, UpdateLeaveTypeData } from '../services/leaveTypeService';
import { LeaveTypeService } from '../services/leaveTypeService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';
import { hasPermission } from '../utils/hasPermission';

const leaveTypeService = new LeaveTypeService();

export class LeaveTypeController {
  createLeaveType = async (req: Request, res: Response): Promise<void> => {
    try {
      const isHr = req.user?.isSuperAdmin || hasPermission(req.user!, 'settings:edit');
      if (!isHr) {
        res.status(403).json(errorResponse('Access denied. Only admin and HR can manage leave types.'));
        return;
      }

      const leaveTypeData: CreateLeaveTypeData = {
        name: req.body.name,
        description: req.body.description,
        maxDaysPerYear: req.body.maxDaysPerYear,
        isPaid: req.body.isPaid ?? true,
        requiresApproval: req.body.requiresApproval ?? true,
        isActive: req.body.isActive ?? true,
      };

      const result = await leaveTypeService.createLeaveType(leaveTypeData, getDb(req));
      res.status(result.success ? 201 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getLeaveTypes = async (req: Request, res: Response): Promise<void> => {
    try {
      const isHr = req.user?.isSuperAdmin || hasPermission(req.user!, 'settings:edit');
      if (!isHr) {
        res.status(403).json(errorResponse('Access denied. Only admin and HR can view leave type management.'));
        return;
      }

      const filters: LeaveTypeFilters = {
        isActive: req.query['isActive'] !== undefined ? req.query['isActive'] === 'true' : undefined,
        search: req.query['search'] as string,
      };

      const result = await leaveTypeService.getLeaveTypes(filters, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getLeaveTypeById = async (req: Request, res: Response): Promise<void> => {
    try {
      const isHr = req.user?.isSuperAdmin || hasPermission(req.user!, 'settings:edit');
      if (!isHr) {
        res.status(403).json(errorResponse('Access denied. Only admin and HR can view leave type details.'));
        return;
      }

      const result = await leaveTypeService.getLeaveTypeById(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updateLeaveType = async (req: Request, res: Response): Promise<void> => {
    try {
      const isHr = req.user?.isSuperAdmin || hasPermission(req.user!, 'settings:edit');
      if (!isHr) {
        res.status(403).json(errorResponse('Access denied. Only admin and HR can update leave types.'));
        return;
      }

      const updateData: UpdateLeaveTypeData = {
        name: req.body.name,
        description: req.body.description,
        maxDaysPerYear: req.body.maxDaysPerYear,
        isPaid: req.body.isPaid,
        requiresApproval: req.body.requiresApproval,
        isActive: req.body.isActive,
      };

      const result = await leaveTypeService.updateLeaveType(req.params['id'] as string, updateData, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  deleteLeaveType = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user?.isSuperAdmin) {
        res.status(403).json(errorResponse('Access denied. Only admin can delete leave types.'));
        return;
      }

      const result = await leaveTypeService.deleteLeaveType(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(null, result.message) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getLeaveTypeUsageStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const isHr = req.user?.isSuperAdmin || hasPermission(req.user!, 'settings:edit');
      if (!isHr) {
        res.status(403).json(errorResponse('Access denied. Only admin and HR can view leave type usage stats.'));
        return;
      }

      const result = await leaveTypeService.getLeaveTypeUsageStats(getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };
}
