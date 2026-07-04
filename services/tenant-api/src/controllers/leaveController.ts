import type { Request, Response } from 'express';
import { HolidayService } from '../services/holidayService';
import { LeaveService, type ApprovalData, type CreateLeaveRequestData, type LeaveFilters, type UpdateLeaveRequestData } from '../services/leaveService';
import { auditService } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';
import { hasPermission } from '../utils/hasPermission';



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
      const userId = req.user!.userId;

      // Admins do not apply for leave for themselves
      if (req.user!.isSuperAdmin) {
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
        const leaveType = await getDb(req).leaveType.findFirst({
          where: {
            name: leaveTypeId,
            isActive: true,
                      }
        });
        
        if (!leaveType) {
          res.status(400).json(errorResponse(`Leave type '${leaveTypeId}' not found`));
          return;
        }
        
        leaveTypeId = leaveType.id;
      }

      const isSuper = req.user!.isSuperAdmin || hasPermission(req.user!, 'leave:view_all');
      const isManager = hasPermission(req.user!, 'leave:view_team');
      const isPrivileged = isSuper || isManager;
      const targetUserId = isPrivileged ? (req.body.userId || userId) : userId;
      const targetUser = await getDb(req).user.findUnique({
        where: { id: targetUserId },
        select: { id: true, managerId: true },
      });
      if (!targetUser) {
        res.status(404).json(errorResponse('User not found'));
        return;
      }

      // Managers may only file leave on behalf of their own direct reports.
      if (!isSuper && isManager && targetUserId !== userId && targetUser.managerId !== userId) {
        res.status(403).json(errorResponse('Managers can only create leave requests for their direct reports'));
        return;
      }

      const leaveData: CreateLeaveRequestData = {
        userId: targetUserId,
        startDate: new Date(req.body.startDate),
        endDate: new Date(req.body.endDate),
        leaveTypeId: leaveTypeId,
        reason: req.body.reason,
        isHalfDay: req.body.isHalfDay,
        halfDayType: req.body.halfDayType,
        unit: req.body.unit,
        dayPortion: req.body.dayPortion != null ? Number(req.body.dayPortion) : undefined,
        hours: req.body.hours != null ? Number(req.body.hours) : undefined,
        attachmentUrl: req.body.attachmentUrl,
        attachmentName: req.body.attachmentName,
      };

      const result = await this.leaveService.createLeaveRequest(leaveData, getDb(req));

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
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      // Scope by permission: Users with leave:view_all see all; leave:view_team are restricted
      // to their direct reports; otherwise, they see only their own.
      const requesterId = req.user!.userId;
      const isSuper = req.user!.isSuperAdmin || hasPermission(req.user!, 'leave:view_all');
      const isManager = hasPermission(req.user!, 'leave:view_team');
      
      const filters: LeaveFilters = {
        userId: isSuper ? req.query.userId as string : (isManager ? req.query.userId as string : requesterId),
        managerId: isManager ? requesterId : (isSuper ? req.query.managerId as string : undefined),
        leaveTypeId: req.query.leaveType as any,
        status: req.query.status as any,
        dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined,
        dateTo: req.query.dateTo ? new Date(req.query.dateTo as string) : undefined,
        search: req.query.search as string
      };

      const result = await this.leaveService.getLeaveRequests(page, limit, filters, getDb(req));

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
      const result = await this.leaveService.getLeaveTypes(getDb(req));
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
      const { userId } = req.params as { userId: string };
      const requesterId = req.user!.userId;
      const isSuperOrManager = req.user!.isSuperAdmin || hasPermission(req.user!, 'leave:view_all') || hasPermission(req.user!, 'leave:view_team');

      // Employees can only view their own balance
      if (!isSuperOrManager && userId !== requesterId) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }

      const result = await this.leaveService.getLeaveBalances(userId, getDb(req));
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

  // Manager approval delegation
  listDelegations = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await this.leaveService.listDelegations(req.user!.userId, getDb(req));
      res.status(result.success ? 200 : 400).json(result.success
        ? successResponse(result.data, result.message)
        : errorResponse(result.message, result.error));
    } catch (error) {
      console.error('List delegations controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  createDelegation = async (req: Request, res: Response): Promise<void> => {
    try {
      const { delegateId, startDate, endDate } = req.body;
      const result = await this.leaveService.createDelegation(
        req.user!.userId,
        delegateId,
        startDate ? new Date(startDate) : undefined,
        endDate ? new Date(endDate) : undefined,
        getDb(req),
      );
      res.status(result.success ? 201 : 400).json(result.success
        ? successResponse(result.data, result.message)
        : errorResponse(result.message, result.error));
    } catch (error) {
      console.error('Create delegation controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  deleteDelegation = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await this.leaveService.deleteDelegation(req.user!.userId, req.params.id as string, getDb(req));
      res.status(result.success ? 200 : 404).json(result.success
        ? successResponse(null, result.message)
        : errorResponse(result.message, result.error));
    } catch (error) {
      console.error('Delete delegation controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  bulkApproveLeaveRequests = async (req: Request, res: Response): Promise<void> => {
    try {
      const approverId = req.user!.userId;
      const approverRole = req.user!.role;
      const { ids, comments } = req.body;

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        res.status(400).json(errorResponse('Leave request IDs are required'));
        return;
      }

      const approvalData: ApprovalData = { comments };
      const result = await this.leaveService.bulkApproveLeaveRequests(ids, approverId, approverRole, approvalData, getDb(req));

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
      const rejectorId = req.user!.userId;
      const rejectorRole = req.user!.role;
      const { ids, reason } = req.body;

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        res.status(400).json(errorResponse('Leave request IDs are required'));
        return;
      }

      if (!reason) {
        res.status(400).json(errorResponse('Rejection reason is required'));
        return;
      }

      const result = await this.leaveService.bulkRejectLeaveRequests(ids, rejectorId, rejectorRole, reason, getDb(req));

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

  bulkCancelLeaveRequests = async (req: Request, res: Response): Promise<void> => {
    try {
      const requesterId = req.user!.userId;
      const requesterRole = req.user!.role;
      const { ids } = req.body;

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        res.status(400).json(errorResponse('Leave request IDs are required'));
        return;
      }

      const result = await this.leaveService.bulkCancelLeaveRequests(ids, requesterId, requesterRole, getDb(req));
      if (!result.success) {
        res.status(422).json(errorResponse(result.message, result.error));
        return;
      }
      res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Bulk cancel leave requests error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getLeaveRequestById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const result = await this.leaveService.getLeaveRequestById(id, getDb(req));

      if (result.success) {
        if (!hasPermission(req.user!, 'leave:view_all') && result.data?.user?.id !== req.user!.userId) {
          res.status(403).json(errorResponse('Access denied'));
          return;
        }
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
      const userId = req.user!.userId;

      // Resolve leave type — frontend may send a UUID (leaveTypeId) or a name (type/leaveType).
      let leaveTypeId: string | undefined = req.body.leaveTypeId || req.body.type || req.body.leaveType;
      if (leaveTypeId && !leaveTypeId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
        const leaveType = await getDb(req).leaveType.findFirst({
          where: { name: leaveTypeId, isActive: true },
        });
        if (!leaveType) {
          res.status(400).json(errorResponse(`Leave type '${leaveTypeId}' not found`));
          return;
        }
        leaveTypeId = leaveType.id;
      }

      const updateData: UpdateLeaveRequestData = {
        startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
        endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
        leaveTypeId,
        reason: req.body.reason,
        isHalfDay: req.body.isHalfDay,
        halfDayType: req.body.halfDayType,
        unit: req.body.unit,
        dayPortion: req.body.dayPortion != null ? Number(req.body.dayPortion) : undefined,
        hours: req.body.hours != null ? Number(req.body.hours) : undefined,
        attachmentUrl: req.body.attachmentUrl,
        attachmentName: req.body.attachmentName,
      };

      const result = await this.leaveService.updateLeaveRequest(id, updateData, userId, getDb(req));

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
      const userId = req.user!.userId;
      const reason = req.body.reason || req.body.notes;

      const result = await this.leaveService.cancelLeaveRequest(id, userId, getDb(req), reason);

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

  deleteLeaveRequest = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const actorRole = req.user!.role;

      const result = await this.leaveService.deleteLeaveRequest(id, actorRole, getDb(req));

      if (result.success) {
        res.status(200).json(successResponse(null, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Delete leave request controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  approveLeaveRequest = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const approverId = req.user!.userId;
      const approverRole = req.user!.role;

      const approvalData: ApprovalData = {
        comments: req.body.comments
      };

      const db = getDb(req);
      const result = await this.leaveService.approveLeaveRequest(
        id,
        approverId,
        approverRole,
        approvalData,
        { departmentId: req.user!.departmentId ?? null, permissions: req.user!.permissions },
        db,
      );

      if (result.success) {
        auditService.log(db, auditService.fromReq(req), 'LEAVE_APPROVE', 'LeaveRequest', id).catch((err) => console.warn('[audit] log failed:', err));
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
      const rejectorId = req.user!.userId;
      const rejectorRole = req.user!.role;
      const rejectionReason = req.body.rejectionReason;

      const db = getDb(req);
      const result = await this.leaveService.rejectLeaveRequest(id, rejectorId, rejectorRole, rejectionReason, db);

      if (result.success) {
        auditService.log(db, auditService.fromReq(req), 'LEAVE_REJECT', 'LeaveRequest', id, null, { reason: rejectionReason }).catch((err) => console.warn('[audit] log failed:', err));
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Reject leave request controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getLeaveCalendar = async (req: Request, res: Response): Promise<void> => {
    try {
      const fromRaw = req.query['from'] as string;
      const toRaw = req.query['to'] as string;
      if (!fromRaw || !toRaw) {
        res.status(400).json(errorResponse('Query params from and to (ISO dates) are required'));
        return;
      }
      const from = new Date(fromRaw);
      const to = new Date(toRaw);
      if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
        res.status(400).json(errorResponse('Invalid from/to date'));
        return;
      }

      const result = await this.leaveService.getLeaveCalendar(
        {
          viewerId: req.user!.userId,
          viewerRole: req.user!.role as string,
          from,
          to,
          departmentId: req.query['departmentId'] as string | undefined,
          managerId: req.query['managerId'] as string | undefined,
        },
        getDb(req),
      );

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, (result as any).error));
      }
    } catch (error) {
      console.error('Get leave calendar controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getLeaveStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.query.userId as string;

      const result = await this.leaveService.getLeaveStats(getDb(req), userId);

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
      const holidayData = {
        name: req.body.name,
        startDate: req.body.startDate ?? req.body.date,
        endDate: req.body.endDate ?? req.body.startDate ?? req.body.date,
        description: req.body.description,
        isRecurring: req.body.isRecurring,
      };

      const created = await this.holidayService.createHoliday({ ...holidayData }, getDb(req));
      res.status(201).json(successResponse(created, 'Public holiday created successfully'));
    } catch (error) {
      console.error('Create holiday controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getHolidays = async (req: Request, res: Response): Promise<void> => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      const result = await this.holidayService.getHolidays({ page,
        limit,
        search: (req.query.search as string) || undefined,
        year: req.query.year ? parseInt(req.query.year as string) : undefined,
        isRecurring: req.query.isRecurring ? req.query.isRecurring === 'true' : undefined,
      }, getDb(req));

      res.status(200).json(successResponse(result.holidays, 'Public holidays retrieved successfully', result.pagination));
    } catch (error) {
      console.error('Get holidays controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getHolidayById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const holiday = await this.holidayService.getHolidayById(id, getDb(req));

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
      const updateData: any = {
        name: req.body.name,
        date: req.body.date,
        description: req.body.description,
        isRecurring: req.body.isRecurring
      };

      const updated = await this.holidayService.updateHoliday(id, updateData, getDb(req));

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
      const ok = await this.holidayService.deleteHoliday(id, getDb(req));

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
      const limit = parseInt(req.query.limit as string) || 5;

      const data = await this.holidayService.getUpcomingHolidays(limit, getDb(req));
      res.status(200).json(successResponse(data, 'Upcoming holidays retrieved successfully'));
    } catch (error) {
      console.error('Get upcoming holidays controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  createRecurringHolidays = async (req: Request, res: Response): Promise<void> => {
    try {
      const year = parseInt(req.body.year) || new Date().getFullYear();

      const data = await this.holidayService.createRecurringHolidays(year, getDb(req));
      res.status(201).json(successResponse(data, `Recurring holidays ensured for ${year}`));
    } catch (error) {
      console.error('Create recurring holidays controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }
}
