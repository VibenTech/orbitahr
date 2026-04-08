import { getDb } from '../utils/getDb';
import type { Request, Response } from 'express';
import { LeaveService, type CreateLeaveRequestData, type UpdateLeaveRequestData, type LeaveFilters, type ApprovalData } from '../services/leaveService';
import { HolidayService } from '../services/holidayService';
import { successResponse, errorResponse } from '../utils/response';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class LeaveController {
  private leaveService: LeaveService;
  private holidayService: HolidayService;

  constructor() {
    this.leaveService = new LeaveService();
    this.holidayService = new HolidayService();
  }

  // Leave Request Management
  createLeaveRequest = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const userId = (req as any).user.id;
      const userRole = (req as any).user.role as string;

      // Admins do not apply for leave for themselves
      if (userRole === 'ADMIN') {
        const targetUserId = req.body.userId || userId;
        if (targetUserId === userId) {
          res.status(400).json(errorResponse('Admins do not need to apply for leave'));
          return;
        }
      }

      // Handle leave type - frontend sends either name or ID
      let leaveTypeId = req.body.leaveTypeId || req.body.type || req.body.leaveType;
      
      if (!leaveTypeId) {
        res.status(400).json(errorResponse('Leave type is required'));
        return;
      }
      
      // If it's a name (not a UUID), find the ID
      if (leaveTypeId && !leaveTypeId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
        const leaveType = await prisma.leaveType.findFirst({
          where: {
            name: leaveTypeId,
            companyId: companyId
          }
        });
        
        if (!leaveType) {
          res.status(400).json(errorResponse(`Leave type '${leaveTypeId}' not found`));
          return;
        }
        
        leaveTypeId = leaveType.id;
      }

      const leaveData: CreateLeaveRequestData = {
        userId: req.body.userId || userId, // Allow HR/Admin to create for others
        startDate: new Date(req.body.startDate),
        endDate: new Date(req.body.endDate),
        leaveTypeId: leaveTypeId,
        reason: req.body.reason,
        isHalfDay: req.body.isHalfDay,
        halfDayType: req.body.halfDayType
      };

      const result = await this.leaveService.createLeaveRequest(leaveData, companyId);

      if (result.success) {
        res.status(201).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Create leave request controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getLeaveRequests = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      const filters: LeaveFilters = {
        userId: req.query.userId as string,
        managerId: req.query.managerId as string,
        leaveTypeId: req.query.type as any,
        status: req.query.status as any,
        dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined,
        dateTo: req.query.dateTo ? new Date(req.query.dateTo as string) : undefined,
        search: req.query.search as string
      };

      const result = await this.leaveService.getLeaveRequests(companyId, page, limit, filters);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message, result.pagination));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get leave requests controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getLeaveTypes = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const result = await this.leaveService.getLeaveTypes(companyId);
      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get leave types controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getLeaveBalances = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const { userId } = req.params as { userId: string };
      const result = await this.leaveService.getLeaveBalances(userId, companyId);
      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get leave balances controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  bulkApproveLeaveRequests = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const approverId = (req as any).user.id;
      const approverRole = (req as any).user.role;
      const { ids, comments } = req.body;

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        res.status(400).json(errorResponse('Leave request IDs are required'));
        return;
      }

      const approvalData: ApprovalData = { comments };
      const result = await this.leaveService.bulkApproveLeaveRequests(ids, approverId, approverRole, approvalData, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Bulk approve leave requests controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  bulkRejectLeaveRequests = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const rejectorId = (req as any).user.id;
      const rejectorRole = (req as any).user.role;
      const { ids, reason } = req.body;

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        res.status(400).json(errorResponse('Leave request IDs are required'));
        return;
      }

      if (!reason) {
        res.status(400).json(errorResponse('Rejection reason is required'));
        return;
      }

      const result = await this.leaveService.bulkRejectLeaveRequests(ids, rejectorId, rejectorRole, reason, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Bulk reject leave requests controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getLeaveRequestById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const companyId = (req as any).user.companyId;

      const result = await this.leaveService.getLeaveRequestById(id, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(404).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Get leave request by ID controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  updateLeaveRequest = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const companyId = (req as any).user.companyId;
      const userId = (req as any).user.id;

      const updateData: UpdateLeaveRequestData = {
        startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
        endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
        leaveTypeId: req.body.type,
        reason: req.body.reason,
        isHalfDay: req.body.isHalfDay,
        halfDayType: req.body.halfDayType
      };

      const result = await this.leaveService.updateLeaveRequest(id, updateData, companyId, userId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Update leave request controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  cancelLeaveRequest = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const companyId = (req as any).user.companyId;
      const userId = (req as any).user.id;

      const result = await this.leaveService.cancelLeaveRequest(id, companyId, userId);

      if (result.success) {
        res.status(200).json(successResponse(null, result.message));
      } else {
        res.status(400).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Cancel leave request controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  approveLeaveRequest = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const companyId = (req as any).user.companyId;
      const approverId = (req as any).user.id;
      const approverRole = (req as any).user.role;

      const approvalData: ApprovalData = {
        comments: req.body.comments
      };

      const result = await this.leaveService.approveLeaveRequest(id, approverId, approverRole, approvalData, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Approve leave request controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  rejectLeaveRequest = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const companyId = (req as any).user.companyId;
      const rejectorId = (req as any).user.id;
      const rejectorRole = (req as any).user.role;
      const rejectionReason = req.body.rejectionReason;

      const result = await this.leaveService.rejectLeaveRequest(id, rejectorId, rejectorRole, rejectionReason, companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Reject leave request controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getLeaveStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const userId = req.query.userId as string;

      const result = await this.leaveService.getLeaveStats(companyId, userId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get leave stats controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  // Public Holiday Management
  createHoliday = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;

      const holidayData = {
        name: req.body.name,
        date: req.body.date,
        description: req.body.description,
        isRecurring: req.body.isRecurring
      };

      const created = await this.holidayService.createHoliday({ ...holidayData, companyId });
      res.status(201).json(successResponse(created, 'Public holiday created successfully'));
    } catch (error) {
      console.error('Create holiday controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getHolidays = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      const result = await this.holidayService.getHolidays({
        companyId,
        page,
        limit,
        search: (req.query.search as string) || undefined,
        year: req.query.year ? parseInt(req.query.year as string) : undefined,
        isRecurring: req.query.isRecurring ? req.query.isRecurring === 'true' : undefined,
      });

      res.status(200).json(successResponse(result.holidays, 'Public holidays retrieved successfully', result.pagination));
    } catch (error) {
      console.error('Get holidays controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getHolidayById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const companyId = (req as any).user.companyId;

      const holiday = await this.holidayService.getHolidayById(id, companyId);

      if (holiday) {
        res.status(200).json(successResponse(holiday, 'Public holiday retrieved successfully'));
      } else {
        res.status(404).json(errorResponse('Public holiday not found'));
      }
    } catch (error) {
      console.error('Get holiday by ID controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  updateHoliday = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const companyId = (req as any).user.companyId;

      const updateData: any = {
        name: req.body.name,
        date: req.body.date,
        description: req.body.description,
        isRecurring: req.body.isRecurring
      };

      const updated = await this.holidayService.updateHoliday(id, updateData, companyId);

      if (updated) {
        res.status(200).json(successResponse(updated, 'Public holiday updated successfully'));
      } else {
        res.status(400).json(errorResponse('Failed to update public holiday'));
      }
    } catch (error) {
      console.error('Update holiday controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  deleteHoliday = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const companyId = (req as any).user.companyId;

      const ok = await this.holidayService.deleteHoliday(id, companyId);

      if (ok) {
        res.status(200).json(successResponse(null, 'Public holiday deleted successfully'));
      } else {
        res.status(400).json(errorResponse('Failed to delete public holiday'));
      }
    } catch (error) {
      console.error('Delete holiday controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getUpcomingHolidays = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const limit = parseInt(req.query.limit as string) || 5;

      const data = await this.holidayService.getUpcomingHolidays(companyId, limit);
      res.status(200).json(successResponse(data, 'Upcoming holidays retrieved successfully'));
    } catch (error) {
      console.error('Get upcoming holidays controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  createRecurringHolidays = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const year = parseInt(req.body.year) || new Date().getFullYear();

      const data = await this.holidayService.createRecurringHolidays(companyId, year);
      res.status(200).json(successResponse(data, `Recurring holidays ensured for ${year}`));
    } catch (error) {
      console.error('Create recurring holidays controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }
}
