import { PrismaClient, Prisma, LeaveStatus, type LeaveRequest } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';
import { NotificationService } from './notificationService';
import { calculateDaysRequested, getPublicHolidaysInRange } from './leaveComputation';
import {
  fetchLeaveApprovalPolicy,
  getApprovalStages,
  canApproveAtLevel,
  canRejectAtLevel,
  getNextApprovalStatus,
} from './leaveApprovalFlow';

const notificationService = new NotificationService();


export interface CreateLeaveRequestData {
  userId: string;
  startDate: Date;
  endDate: Date;
  leaveTypeId: string;
  reason: string;
  isHalfDay?: boolean;
  halfDayType?: 'first_half' | 'second_half';
}

export interface UpdateLeaveRequestData {
  startDate?: Date;
  endDate?: Date;
  leaveTypeId?: string;
  reason?: string;
  isHalfDay?: boolean;
  halfDayType?: 'first_half' | 'second_half';
}

export interface LeaveFilters {
  userId?: string;
  managerId?: string;
  leaveTypeId?: string;
  status?: LeaveStatus;
  dateFrom?: Date;
  dateTo?: Date;
  search?: string;
}

export interface ApprovalData {
  comments?: string;
}

export class LeaveService {
  async createLeaveRequest(data: CreateLeaveRequestData, db: PrismaClient): Promise<ApiResponse<LeaveRequest>> {
    try {
      // Validate user belongs to company
      const user = await db.user.findFirst({
        where: {
          id: data.userId,
        },
        include: {
          manager: true
        }
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found or does not belong to your company'
        };
      }

      // Enforce: admin cannot have leave requests
      if (user.role === 'ADMIN') {
        return {
          success: false,
          message: 'Admins do not need to apply for leave'
        };
      }

      // Half-day must span exactly one calendar day
      const startDay = new Date(data.startDate);
      const endDay = new Date(data.endDate);
      if (data.isHalfDay) {
        if (
          startDay.getFullYear() !== endDay.getFullYear() ||
          startDay.getMonth() !== endDay.getMonth() ||
          startDay.getDate() !== endDay.getDate()
        ) {
          return {
            success: false,
            message: 'Half-day leave must start and end on the same calendar day',
          };
        }
      }

      const publicHolidays = await getPublicHolidaysInRange(data.startDate, data.endDate, db);
      if (data.isHalfDay && publicHolidays.length > 0) {
        return {
          success: false,
          message: `Half-day leave cannot fall on a public holiday: ${publicHolidays.map((h: { name: string }) => h.name).join(', ')}`,
        };
      }

      let daysRequested = calculateDaysRequested(data.startDate, data.endDate, data.isHalfDay);
      if (!data.isHalfDay && publicHolidays.length > 0) {
        const chargeable = daysRequested - publicHolidays.length;
        if (chargeable < 1) {
          return {
            success: false,
            message: 'No chargeable leave days remain after excluding public holidays in this range',
          };
        }
        daysRequested = chargeable;
      }
      const overlappingLeave = await db.leaveRequest.findFirst({
        where: {
          userId: data.userId,
          status: {
            in: ['PENDING', 'MANAGER_APPROVED', 'HR_APPROVED', 'APPROVED']
          },
          OR: [
            {
              startDate: { lte: data.endDate },
              endDate: { gte: data.startDate }
            }
          ]
        }
      });

      if (overlappingLeave) {
        return {
          success: false,
          message: 'You already have a leave request for overlapping dates'
        };
      }

      // Ensure a current-year balance row exists (year rollover / new leave types)
      await this.ensureLeaveBalances(data.userId, db);

      // Check if employee has sufficient leave balance
      const balanceCheck = await this.checkLeaveBalance(data.userId, data.leaveTypeId, daysRequested, db);
      if (!balanceCheck.success) {
        return balanceCheck;
      }

      // Create leave request
      const leaveRequest = await db.leaveRequest.create({
        data: {
          userId: data.userId,
          startDate: data.startDate,
          endDate: data.endDate,
          leaveTypeId: data.leaveTypeId,
          reason: data.reason,
          daysRequested,
          isHalfDay: data.isHalfDay || false,
          halfDayType: data.halfDayType,
          status: 'PENDING'
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              manager: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  email: true
                }
              }
            }
          }
        }
      });

      // Notify whoever needs to action this request first.
      try {
        const policy = await fetchLeaveApprovalPolicy(db);
        const stages = getApprovalStages(Boolean(user.managerId), policy);
        const firstStage = stages[0];
        const employeeName = `${user.firstName} ${user.lastName}`.trim();
        const title = 'New leave request to review';
        const message = `${employeeName} submitted a leave request awaiting your approval.`;
        if (firstStage === 'MANAGER' && user.managerId) {
          notificationService
            .create(user.managerId, title, message, db, { type: 'warning', category: 'leave', actionUrl: '/leave' })
            .catch(() => {});
        } else if (firstStage === 'HR' || firstStage === 'ADMIN') {
          const approvers = await db.user.findMany({
            where: { role: firstStage as any, isActive: true },
            select: { id: true },
          });
          for (const a of approvers) {
            notificationService
              .create(a.id, title, message, db, { type: 'warning', category: 'leave', actionUrl: '/leave' })
              .catch(() => {});
          }
        }
      } catch (err) {
        console.warn('[notify] leave submission notification failed:', err);
      }

      return {
        success: true,
        message: 'Leave request created successfully',
        data: leaveRequest
      };
    } catch (error) {
      console.error('Error creating leave request:', error);
      return {
        success: false,
        message: 'Failed to create leave request',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getLeaveRequests(
    page: number = 1,
    limit: number = 10,
    filters: LeaveFilters = {},
    db: PrismaClient
  ): Promise<PaginatedResponse<any>> {
    try {
      const where: Prisma.LeaveRequestWhereInput = {
        user: {

          ...(filters.managerId && { managerId: filters.managerId })
        },
        ...(filters.userId && { userId: filters.userId }),
        ...(filters.leaveTypeId && { leaveTypeId: filters.leaveTypeId }),
        ...(filters.status && { status: filters.status }),
        ...(filters.dateFrom && filters.dateTo && {
          OR: [
            {
              startDate: { gte: filters.dateFrom, lte: filters.dateTo }
            },
            {
              endDate: { gte: filters.dateFrom, lte: filters.dateTo }
            },
            {
              startDate: { lte: filters.dateFrom },
              endDate: { gte: filters.dateTo }
            }
          ]
        }),
        ...(filters.search && {
          OR: [
            { reason: { contains: filters.search, mode: 'insensitive' } },
            { user: { firstName: { contains: filters.search, mode: 'insensitive' } } },
            { user: { lastName: { contains: filters.search, mode: 'insensitive' } } }
          ]
        })
      };

      const skip = (page - 1) * limit;
      const [data, total] = await Promise.all([
        db.leaveRequest.findMany({
          where,
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true,
                managerId: true,
                department: {
                  select: {
                    id: true,
                    name: true
                  }
                },
                position: {
                  select: {
                    id: true,
                    title: true,
                    description: true
                  }
                }
              }
            },
            managerApprover: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            },
            hrApprover: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            },
            adminApprover: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            },
            rejector: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            },
            leaveType: {
              select: {
                id: true,
                name: true,
                description: true
              }
            }
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        }),
        db.leaveRequest.count({ where })
      ]);

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      };

      // Transform data to match frontend expectations
      const transformedData = data.map(request => ({
        ...request,
        employee: request.user, // Map user to employee
        employeeId: request.userId // Add employeeId field
      }));

      return {
        success: true,
        message: 'Leave requests retrieved successfully',
        data: transformedData,
        pagination
      };
    } catch (error) {
      console.error('Error getting leave requests:', error);
      return {
        success: false,
        message: 'Failed to retrieve leave requests',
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

  async getLeaveTypes(db: PrismaClient): Promise<ApiResponse<any[]>> {
    try {
      const leaveTypes = await db.leaveType.findMany({
        where: { 

          isActive: true 
        },
        select: {
          id: true,
          name: true,
          description: true,
          maxDaysPerYear: true,
          isPaid: true,
          requiresApproval: true
        }
      });
      
      return {
        success: true,
        message: 'Leave types retrieved successfully',
        data: leaveTypes
      };
    } catch (error) {
      console.error('Error getting leave types:', error);
      return {
        success: false,
        message: 'Failed to retrieve leave types',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getLeaveBalances(userId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    try {
      // Validate user exists and belongs to company
      const user = await db.user.findFirst({
        where: {
          id: userId,
        }
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found or does not belong to your company'
        };
      }

      const currentYear = new Date().getFullYear();

      // Backfill any missing current-year rows before reading.
      await this.ensureLeaveBalances(userId, db);

      // Get employee leave balances for the current year
      const leaveBalances = await db.employeeLeaveBalance.findMany({
        where: {
          userId,
          year: currentYear,
          isActive: true
        },
        include: {
          leaveType: {
            select: {
              id: true,
              name: true,
              description: true,
              isPaid: true,
              requiresApproval: true
            }
          }
        }
      });

      if (leaveBalances.length === 0) {
        return {
          success: true,
          message: 'No leave balances found for this year',
          data: []
        };
      }

      // Format the response
      const balances = leaveBalances.map((balance) => ({
        leaveTypeId: balance.leaveTypeId,
        type: balance.leaveType.name,
        description: balance.leaveType.description,
        allowance: balance.totalDays,
        used: balance.usedDays,
        remaining: balance.remainingDays,
        isPaid: balance.leaveType.isPaid,
        requiresApproval: balance.leaveType.requiresApproval
      }));

      return {
        success: true,
        message: 'Leave balances retrieved successfully',
        data: balances
      };
    } catch (error) {
      console.error('Error getting leave balances:', error);
      return {
        success: false,
        message: 'Failed to retrieve leave balances',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getLeaveRequestById(leaveRequestId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    try {
      const leaveRequest = await db.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          user: {
          }
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              managerId: true,
              department: {
                select: {
                  id: true,
                  name: true
                }
              },
              position: {
                select: {
                  id: true,
                  title: true,
                  description: true
                }
              }
            }
          },
          managerApprover: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          },
          hrApprover: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          },
          adminApprover: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          },
          rejector: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          },
          leaveType: {
            select: {
              id: true,
              name: true,
              description: true
            }
          }
        }
      });

      if (!leaveRequest) {
        return {
          success: false,
          message: 'Leave request not found'
        };
      }

      // Transform data to match frontend expectations
      const transformedData = {
        ...leaveRequest,
        employee: leaveRequest.user, // Map user to employee
        employeeId: leaveRequest.userId // Add employeeId field
      };

      return {
        success: true,
        message: 'Leave request retrieved successfully',
        data: transformedData
      };
    } catch (error) {
      console.error('Error getting leave request:', error);
      return {
        success: false,
        message: 'Failed to retrieve leave request',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async updateLeaveRequest(
    leaveRequestId: string,
    data: UpdateLeaveRequestData,
    userId: string,
    db: PrismaClient
  ): Promise<ApiResponse<any>> {
    try {
      // Check if leave request exists and user can modify it
      const existingLeave = await db.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          userId,
          user: {
          },
          status: 'PENDING' // Only pending requests can be modified
        }
      });

      if (!existingLeave) {
        return {
          success: false,
          message: 'Leave request not found or cannot be modified'
        };
      }

      // Resolve the effective values after applying the requested changes, then
      // re-run the same validations as creation so an edit can't bypass them.
      const effectiveStart = data.startDate ?? existingLeave.startDate;
      const effectiveEnd = data.endDate ?? existingLeave.endDate;
      const effectiveLeaveTypeId = data.leaveTypeId ?? existingLeave.leaveTypeId;
      const effectiveIsHalfDay = data.isHalfDay ?? existingLeave.isHalfDay;

      if (effectiveEnd < effectiveStart) {
        return { success: false, message: 'End date must not be before start date' };
      }

      if (effectiveIsHalfDay) {
        const s = new Date(effectiveStart);
        const e = new Date(effectiveEnd);
        if (s.getFullYear() !== e.getFullYear() || s.getMonth() !== e.getMonth() || s.getDate() !== e.getDate()) {
          return { success: false, message: 'Half-day leave must start and end on the same calendar day' };
        }
      }

      const publicHolidays = await getPublicHolidaysInRange(effectiveStart, effectiveEnd, db);
      if (effectiveIsHalfDay && publicHolidays.length > 0) {
        return {
          success: false,
          message: `Half-day leave cannot fall on a public holiday: ${publicHolidays.map((h) => h.name).join(', ')}`,
        };
      }

      let daysRequested = calculateDaysRequested(effectiveStart, effectiveEnd, effectiveIsHalfDay);
      if (!effectiveIsHalfDay && publicHolidays.length > 0) {
        const chargeable = daysRequested - publicHolidays.length;
        if (chargeable < 1) {
          return {
            success: false,
            message: 'No chargeable leave days remain after excluding public holidays in this range',
          };
        }
        daysRequested = chargeable;
      }

      // Reject edits that overlap another active request (ignoring this one).
      const overlapping = await db.leaveRequest.findFirst({
        where: {
          id: { not: leaveRequestId },
          userId,
          status: { in: ['PENDING', 'MANAGER_APPROVED', 'HR_APPROVED', 'APPROVED'] },
          startDate: { lte: effectiveEnd },
          endDate: { gte: effectiveStart },
        },
      });
      if (overlapping) {
        return { success: false, message: 'You already have a leave request for overlapping dates' };
      }

      // Ensure the (possibly changed) leave type still has enough balance.
      await this.ensureLeaveBalances(userId, db);
      const balanceCheck = await this.checkLeaveBalance(userId, effectiveLeaveTypeId, daysRequested, db);
      if (!balanceCheck.success) {
        return balanceCheck;
      }

      const updateData: Prisma.LeaveRequestUpdateInput = {
        startDate: effectiveStart,
        endDate: effectiveEnd,
        ...(data.leaveTypeId && { leaveTypeId: data.leaveTypeId }),
        ...(data.reason && { reason: data.reason }),
        isHalfDay: effectiveIsHalfDay,
        ...(data.halfDayType && { halfDayType: data.halfDayType }),
        daysRequested,
      };

      const updatedLeave = await db.leaveRequest.update({
        where: { id: leaveRequestId },
        data: updateData,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true
            }
          }
        }
      });

      return {
        success: true,
        message: 'Leave request updated successfully',
        data: updatedLeave
      };
    } catch (error) {
      console.error('Error updating leave request:', error);
      return {
        success: false,
        message: 'Failed to update leave request',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async cancelLeaveRequest(
    leaveRequestId: string,
    userId: string,
    db: PrismaClient,
    reason?: string
  ): Promise<ApiResponse<null>> {
    try {
      const leaveRequest = await db.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          userId,
          status: {
            in: ['PENDING', 'MANAGER_APPROVED', 'HR_APPROVED']
          }
        }
      });

      if (!leaveRequest) {
        const existing = await db.leaveRequest.findFirst({
          where: { id: leaveRequestId, userId },
          select: { status: true }
        });

        if (existing) {
          return {
            success: false,
            message: `Cannot cancel leave request in ${existing.status} status`
          };
        }

        return {
          success: false,
          message: 'Leave request not found or cannot be cancelled'
        };
      }

      await db.leaveRequest.update({
        where: { id: leaveRequestId },
        data: {
          status: 'CANCELLED',
          ...(reason && { rejectionReason: reason }),
          updatedAt: new Date()
        }
      });

      return {
        success: true,
        message: 'Leave request cancelled successfully'
      };
    } catch (error) {
      console.error('Error cancelling leave request:', error);
      return {
        success: false,
        message: 'Failed to cancel leave request',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async deleteLeaveRequest(
    leaveRequestId: string,
    actorRole: string,
    db: PrismaClient
  ): Promise<ApiResponse<null>> {
    try {
      if (actorRole !== 'ADMIN') {
        return {
          success: false,
          message: 'Only admins can delete leave requests'
        };
      }

      const leaveRequest = await db.leaveRequest.findFirst({
        where: { id: leaveRequestId },
        select: {
          id: true,
          status: true,
          userId: true,
          leaveTypeId: true,
          daysRequested: true,
        }
      });

      if (!leaveRequest) {
        return {
          success: false,
          message: 'Leave request not found'
        };
      }

      // Restore leave balance and delete the request atomically.
      await db.$transaction(async (tx) => {
        if (leaveRequest.status === 'APPROVED') {
          await this.updateEmployeeLeaveBalance(
            leaveRequest.userId,
            leaveRequest.leaveTypeId,
            leaveRequest.daysRequested,
            'restore',
            tx as unknown as PrismaClient,
          );
        }
        await tx.leaveRequest.delete({ where: { id: leaveRequestId } });
      });

      return {
        success: true,
        message: 'Leave request deleted successfully'
      };
    } catch (error) {
      console.error('Error deleting leave request:', error);
      return {
        success: false,
        message: 'Failed to delete leave request',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async approveLeaveRequest(
    leaveRequestId: string,
    approverId: string,
    approverRole: string,
    approvalData: ApprovalData,
    db: PrismaClient
  ): Promise<ApiResponse<LeaveRequest>> {
    try {
      const leaveRequest = await db.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          user: {
          }
        },
        include: {
          user: true,
          leaveType: { select: { name: true } },
        }
      });

      if (!leaveRequest) {
        return {
          success: false,
          message: 'Leave request not found'
        };
      }

      if (approverRole === 'MANAGER' && leaveRequest.user.managerId !== approverId) {
        return {
          success: false,
          message: 'Managers can only approve leave for their direct reports',
        };
      }

      const approvalPolicy = await fetchLeaveApprovalPolicy(db);

      // Check if approver has permission to approve at current level
      const employeeHasManager = Boolean(leaveRequest.user.managerId);
      const canApprove = canApproveAtLevel(
        leaveRequest.status,
        approverRole,
        employeeHasManager,
        approvalPolicy,
      );
      if (!canApprove) {
        return {
          success: false,
          message: 'You do not have permission to approve this leave request at the current level'
        };
      }

      // Determine next status and update fields
      const nextStatus = getNextApprovalStatus(
        leaveRequest.status,
        approverRole,
        employeeHasManager,
        approvalPolicy,
      );
      const updateData: Prisma.LeaveRequestUpdateInput = {
        status: nextStatus,
        ...(approverRole === 'MANAGER' && {
          managerApprovedBy: approverId,
          managerApprovedAt: new Date(),
          managerComments: approvalData.comments
        }),
        ...(approverRole === 'HR' && {
          hrApprovedBy: approverId,
          hrApprovedAt: new Date(),
          hrComments: approvalData.comments
        }),
        ...(approverRole === 'ADMIN' && {
          adminApprovedBy: approverId,
          adminApprovedAt: new Date(),
          adminComments: approvalData.comments
        })
      };

      // Wrap status update + balance deduction in one transaction (state guard + atomic balance)
      const updatedLeave = await db.$transaction(async (tx) => {
        const statusRows = await tx.leaveRequest.updateMany({
          where: { id: leaveRequestId, status: leaveRequest.status },
          data: updateData,
        });
        if (statusRows.count !== 1) {
          throw new Error(
            'Leave request is no longer in an approvable state. Refresh and try again.',
          );
        }

        const updated = await tx.leaveRequest.findUnique({
          where: { id: leaveRequestId },
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, email: true, role: true },
            },
            managerApprover: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
            hrApprover: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
            adminApprover: {
              select: { id: true, firstName: true, lastName: true, email: true },
            },
          },
        });
        if (!updated) {
          throw new Error('Leave request not found after update');
        }

        if (nextStatus === 'APPROVED') {
          const currentYear = new Date().getFullYear();
          const currentBalance = await tx.employeeLeaveBalance.findUnique({
            where: {
              userId_leaveTypeId_year: {
                userId: leaveRequest.userId,
                leaveTypeId: leaveRequest.leaveTypeId,
                year: currentYear,
              },
            },
          });
          if (!currentBalance || Number(currentBalance.remainingDays) < Number(leaveRequest.daysRequested)) {
            throw new Error(
              `Insufficient leave balance: ${currentBalance?.remainingDays ?? 0} days remaining, ${leaveRequest.daysRequested} days requested`,
            );
          }
          await this.updateEmployeeLeaveBalance(
            leaveRequest.userId,
            leaveRequest.leaveTypeId,
            leaveRequest.daysRequested,
            'deduct',
            tx as unknown as PrismaClient,
          );
        }

        return updated;
      });

      if (nextStatus === 'APPROVED') {
        let emailNote = '';
        try {
          const { emailService } = await import('../services/emailService');
          const { user } = updatedLeave as any;
          const start = leaveRequest.startDate.toISOString().split('T')[0]!;
          const end = leaveRequest.endDate.toISOString().split('T')[0]!;
          const EMAIL_TIMEOUT_MS = 5_000;
          await Promise.race([
            emailService.sendLeaveApproved(
              user.email, user.firstName,
              leaveRequest.leaveType?.name ?? leaveRequest.leaveTypeId,
              start, end,
            ),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Email send timed out')), EMAIL_TIMEOUT_MS),
            ),
          ]);
        } catch (err) {
          console.warn('[email] sendLeaveApproved failed:', err);
          emailNote = ' Email notification may be delayed.';
        }

        notificationService.create(leaveRequest.userId, 'Leave request approved', 'Your leave request has been approved.', db).catch(() => {});

        return {
          success: true,
          message: `Leave request ${nextStatus.toLowerCase().replace('_', ' ')} successfully.${emailNote}`,
          data: updatedLeave,
        };
      }

      return {
        success: true,
        message: `Leave request ${nextStatus.toLowerCase().replace('_', ' ')} successfully`,
        data: updatedLeave
      };
    } catch (error) {
      console.error('Error approving leave request:', error);
      return {
        success: false,
        message: 'Failed to approve leave request',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async rejectLeaveRequest(
    leaveRequestId: string,
    rejectorId: string,
    rejectorRole: string,
    rejectionReason: string,
    db: PrismaClient
  ): Promise<ApiResponse<LeaveRequest>> {
    try {
      const leaveRequest = await db.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          user: {
          }
        },
        include: {
          user: {
            select: { managerId: true }
          },
          leaveType: { select: { name: true } },
        }
      });

      if (!leaveRequest) {
        return {
          success: false,
          message: 'Leave request not found'
        };
      }

      if (rejectorRole === 'MANAGER' && leaveRequest.user.managerId !== rejectorId) {
        return {
          success: false,
          message: 'Managers can only reject leave for their direct reports',
        };
      }

      const approvalPolicy = await fetchLeaveApprovalPolicy(db);

      // Check if rejector has permission to reject at current level
      const employeeHasManager = Boolean(leaveRequest.user.managerId);
      const canReject = canRejectAtLevel(
        leaveRequest.status,
        rejectorRole,
        employeeHasManager,
        approvalPolicy,
      );
      if (!canReject) {
        return {
          success: false,
          message: 'You do not have permission to reject this leave request at the current level'
        };
      }

      const updatedLeave = await db.$transaction(async (tx) => {
        const updated = await tx.leaveRequest.update({
          where: { id: leaveRequestId },
          data: {
            status: 'REJECTED',
            rejectedBy: rejectorId,
            rejectedAt: new Date(),
            rejectionReason
          },
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true
              }
            },
            rejector: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            }
          }
        });

        // Balance is only deducted once the request reaches the final APPROVED
        // state, so only restore from APPROVED. Intermediate states
        // (MANAGER_APPROVED / HR_APPROVED) were never deducted.
        if (leaveRequest.status === 'APPROVED') {
          await this.updateEmployeeLeaveBalance(
            leaveRequest.userId,
            leaveRequest.leaveTypeId,
            leaveRequest.daysRequested,
            'restore',
            tx as any
          );
        }

        return updated;
      });

      let emailNote = '';
      try {
        const { emailService } = await import('../services/emailService');
        const { user } = updatedLeave as any;
        const EMAIL_TIMEOUT_MS = 5_000;
        await Promise.race([
          emailService.sendLeaveRejected(
            user.email, user.firstName,
            leaveRequest.leaveType?.name ?? leaveRequest.leaveTypeId,
            leaveRequest.startDate.toISOString().split('T')[0]!,
            leaveRequest.endDate.toISOString().split('T')[0]!,
            rejectionReason,
          ),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Email send timed out')), EMAIL_TIMEOUT_MS),
          ),
        ]);
      } catch (err) {
        console.warn('[email] sendLeaveRejected failed:', err);
        emailNote = ' Email notification may be delayed.';
      }

      notificationService.create(leaveRequest.userId, 'Leave request rejected', 'Your leave request has been rejected.', db).catch(() => {});

      return {
        success: true,
        message: `Leave request rejected successfully.${emailNote}`,
        data: updatedLeave
      };
    } catch (error) {
      console.error('Error rejecting leave request:', error);
      return {
        success: false,
        message: 'Failed to reject leave request',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getLeaveStats(db: PrismaClient, userId?: string): Promise<ApiResponse<any>> {
    try {
      const where: Prisma.LeaveRequestWhereInput = {
        user: {

          ...(userId && { id: userId })
        }
      };

      // Pending = any not-yet-final approval state; Approved = the final state only.
      const [totalRequests, pendingRequests, approvedRequests, rejectedRequests] = await Promise.all([
        db.leaveRequest.count({ where }),
        db.leaveRequest.count({ where: { ...where, status: { in: ['PENDING', 'MANAGER_APPROVED', 'HR_APPROVED'] } } }),
        db.leaveRequest.count({ where: { ...where, status: 'APPROVED' } }),
        db.leaveRequest.count({ where: { ...where, status: 'REJECTED' } })
      ]);

      // Get leave type breakdown (only days that are actually committed)
      const leaveTypeStats = await db.leaveRequest.groupBy({
        by: ['leaveTypeId'],
        where: { ...where, status: 'APPROVED' },
        _sum: {
          daysRequested: true
        }
      });

      return {
        success: true,
        message: 'Leave statistics retrieved successfully',
        data: {
          totalRequests,
          pendingRequests,
          approvedRequests,
          rejectedRequests,
          leaveTypeStats: leaveTypeStats.map(stat => ({
            leaveTypeId: stat.leaveTypeId,
            totalDays: stat._sum?.daysRequested || 0
          }))
        }
      };
    } catch (error) {
      console.error('Error getting leave stats:', error);
      return {
        success: false,
        message: 'Failed to retrieve leave statistics',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async bulkApproveLeaveRequests(
    leaveRequestIds: string[],
    approverId: string,
    approverRole: string,
    approvalData: ApprovalData,
    db: PrismaClient
  ): Promise<ApiResponse<any>> {
    try {
      const uniqueIds = [...new Set(leaveRequestIds)];
      if (approverRole === 'MANAGER') {
        const leaves = await db.leaveRequest.findMany({
          where: { id: { in: uniqueIds } },
          include: { user: { select: { managerId: true } } },
        });
        if (leaves.length !== uniqueIds.length) {
          return {
            success: false,
            message: 'One or more leave requests were not found',
          };
        }
        for (const l of leaves) {
          if (l.user.managerId !== approverId) {
            return {
              success: false,
              message: 'Managers can only bulk-approve leave for their direct reports',
            };
          }
        }
      }

      const settled = await Promise.allSettled(
        uniqueIds.map((id) => this.approveLeaveRequest(id, approverId, approverRole, approvalData, db))
      );

      const results = [];
      const errors = [];
      for (let i = 0; i < settled.length; i++) {
        const entry = settled[i]!;
        const reqId = uniqueIds[i]!;
        if (entry.status === 'fulfilled' && entry.value.success) {
          results.push(entry.value.data);
        } else if (entry.status === 'rejected') {
          const msg =
            entry.reason instanceof Error ? entry.reason.message : 'Unknown error';
          errors.push({ id: reqId, error: msg });
        } else {
          errors.push({ id: reqId, error: (entry.value as ApiResponse<any>).message });
        }
      }

      return {
        success: true,
        message: `Bulk approval completed. ${results.length} approved, ${errors.length} failed.`,
        data: { approved: results, errors }
      };
    } catch (error) {
      console.error('Error in bulk approve leave requests:', error);
      return {
        success: false,
        message: 'Failed to bulk approve leave requests',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async bulkRejectLeaveRequests(
    leaveRequestIds: string[],
    rejectorId: string,
    rejectorRole: string,
    rejectionReason: string,
    db: PrismaClient
  ): Promise<ApiResponse<any>> {
    try {
      const uniqueIds = [...new Set(leaveRequestIds)];
      if (rejectorRole === 'MANAGER') {
        const leaves = await db.leaveRequest.findMany({
          where: { id: { in: uniqueIds } },
          include: { user: { select: { managerId: true } } },
        });
        if (leaves.length !== uniqueIds.length) {
          return {
            success: false,
            message: 'One or more leave requests were not found',
          };
        }
        for (const l of leaves) {
          if (l.user.managerId !== rejectorId) {
            return {
              success: false,
              message: 'Managers can only bulk-reject leave for their direct reports',
            };
          }
        }
      }

      const settled = await Promise.allSettled(
        uniqueIds.map((id) => this.rejectLeaveRequest(id, rejectorId, rejectorRole, rejectionReason, db))
      );

      const results = [];
      const errors = [];
      for (let i = 0; i < settled.length; i++) {
        const entry = settled[i]!;
        const reqId = uniqueIds[i]!;
        if (entry.status === 'fulfilled' && entry.value.success) {
          results.push(entry.value.data);
        } else if (entry.status === 'rejected') {
          const msg =
            entry.reason instanceof Error ? entry.reason.message : 'Unknown error';
          errors.push({ id: reqId, error: msg });
        } else {
          errors.push({ id: reqId, error: (entry.value as ApiResponse<any>).message });
        }
      }

      return {
        success: true,
        message: `Bulk rejection completed. ${results.length} rejected, ${errors.length} failed.`,
        data: { rejected: results, errors }
      };
    } catch (error) {
      console.error('Error in bulk reject leave requests:', error);
      return {
        success: false,
        message: 'Failed to bulk reject leave requests',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async bulkCancelLeaveRequests(
    leaveRequestIds: string[],
    requesterId: string,
    requesterRole: string,
    db: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const cancelled: string[] = [];
    const errors: { id: string; error: string }[] = [];

    const fetchedLeaves = await db.leaveRequest.findMany({ where: { id: { in: leaveRequestIds } } });
    const leaveMap = new Map(fetchedLeaves.map((l) => [l.id, l]));

    type CancelEntry = { id: string; leave: (typeof fetchedLeaves)[0] };
    const toCancel: CancelEntry[] = [];

    for (const id of leaveRequestIds) {
      const leave = leaveMap.get(id);
      if (!leave) { errors.push({ id, error: 'Not found' }); continue; }

      const canCancel =
        requesterRole === 'ADMIN' ||
        requesterRole === 'HR' ||
        (leave.userId === requesterId && leave.status === 'PENDING');

      if (!canCancel) { errors.push({ id, error: 'Not authorized to cancel this request' }); continue; }
      if (leave.status === 'CANCELLED') { errors.push({ id, error: 'Already cancelled' }); continue; }

      toCancel.push({ id, leave });
    }

    if (toCancel.length > 0) {
      await db.$transaction(async (tx) => {
        for (const { id, leave } of toCancel) {
          await tx.leaveRequest.update({ where: { id }, data: { status: 'CANCELLED' } });

          // Only APPROVED leave was deducted from the balance, so only it gets restored.
          if (leave.status === 'APPROVED') {
            if (!leave.daysRequested) {
              errors.push({ id, error: 'Leave request is missing daysRequested — balance not restored' });
            } else {
              await this.updateEmployeeLeaveBalance(
                leave.userId,
                leave.leaveTypeId,
                leave.daysRequested,
                'restore',
                tx as any
              );
            }
          }
          cancelled.push(id);
        }
      });
    }

    if (cancelled.length === 0) {
      return {
        success: false,
        message: 'No leave requests were cancelled',
        data: { cancelled, errors },
      };
    }

    return {
      success: true,
      message: `Bulk cancel completed. ${cancelled.length} cancelled, ${errors.length} failed.`,
      data: { cancelled, errors },
    };
  }

  /**
   * Ensure the employee has a balance row for every active leave type in the
   * current year. Idempotent (skipDuplicates), so it safely backfills:
   *  - the new calendar year (no rollover job needed for requests to work), and
   *  - leave types added after the employee was created.
   * Newly created rows start at the leave type's annual entitlement.
   */
  private async ensureLeaveBalances(userId: string, db: PrismaClient): Promise<void> {
    const currentYear = new Date().getFullYear();
    const leaveTypes = await db.leaveType.findMany({
      where: { isActive: true },
      select: { id: true, maxDaysPerYear: true },
    });
    if (!leaveTypes.length) return;

    await db.employeeLeaveBalance.createMany({
      data: leaveTypes.map((lt) => ({
        userId,
        leaveTypeId: lt.id,
        year: currentYear,
        totalDays: lt.maxDaysPerYear,
        usedDays: 0,
        remainingDays: lt.maxDaysPerYear,
        isActive: true,
      })),
      skipDuplicates: true,
    });
  }

  // Check if employee has sufficient leave balance
  private async checkLeaveBalance(
    userId: string,
    leaveTypeId: string,
    daysRequested: number,
    db: PrismaClient
  ): Promise<ApiResponse<any>> {
    try {
      // Validate inputs
      if (!userId || !leaveTypeId) {
        return {
          success: false,
          message: 'User ID and Leave Type ID are required for balance check'
        };
      }

      const currentYear = new Date().getFullYear();
      
      const balance = await db.employeeLeaveBalance.findUnique({
        where: {
          userId_leaveTypeId_year: {
            userId,
            leaveTypeId,
            year: currentYear
          }
        },
        include: {
          leaveType: {
            select: {
              name: true
            }
          }
        }
      });

      if (!balance) {
        return {
          success: false,
          message: 'No leave balance found for this leave type'
        };
      }

      if (Number(balance.remainingDays) < daysRequested) {
        return {
          success: false,
          message: `Insufficient leave balance. You have ${balance.remainingDays} days remaining for ${balance.leaveType.name}, but requested ${daysRequested} days`
        };
      }

      return {
        success: true,
        message: 'Leave balance check passed'
      };
    } catch (error) {
      console.error('Error checking leave balance:', error);
      return {
        success: false,
        message: 'Failed to check leave balance',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getLeaveCalendar(
    params: {
      viewerId: string;
      viewerRole: string;
      from: Date;
      to: Date;
      departmentId?: string;
      managerId?: string;
    },
    db: PrismaClient,
  ): Promise<ApiResponse<{ events: unknown[] }>> {
    const approvedStatuses: LeaveStatus[] = ['APPROVED', 'HR_APPROVED', 'MANAGER_APPROVED'];

    let userFilter: Prisma.UserWhereInput = { isActive: true };

    if (params.viewerRole === 'EMPLOYEE') {
      userFilter.id = params.viewerId;
    } else if (params.viewerRole === 'MANAGER') {
      userFilter.OR = [{ id: params.viewerId }, { managerId: params.viewerId }];
    }

    if (params.departmentId && (params.viewerRole === 'ADMIN' || params.viewerRole === 'HR')) {
      userFilter = { ...userFilter, departmentId: params.departmentId };
    }
    if (params.managerId && (params.viewerRole === 'ADMIN' || params.viewerRole === 'HR')) {
      userFilter = { ...userFilter, managerId: params.managerId };
    }

    const users = await db.user.findMany({ where: userFilter, select: { id: true } });
    const userIds = users.map((u) => u.id);
    if (!userIds.length) {
      return { success: true, message: 'No team members in scope', data: { events: [] } };
    }

    const requests = await db.leaveRequest.findMany({
      where: {
        userId: { in: userIds },
        status: { in: approvedStatuses },
        startDate: { lte: params.to },
        endDate: { gte: params.from },
      },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true, department: { select: { name: true } } } },
        leaveType: { select: { id: true, name: true } },
      },
      orderBy: { startDate: 'asc' },
    });

    const events = requests.map((r) => ({
      id: r.id,
      userId: r.userId,
      employeeName: `${r.user.firstName} ${r.user.lastName}`.trim(),
      email: r.user.email,
      departmentName: r.user.department?.name ?? null,
      leaveType: r.leaveType.name,
      startDate: r.startDate,
      endDate: r.endDate,
      status: r.status,
      isHalfDay: r.isHalfDay,
    }));

    return { success: true, message: 'Leave calendar', data: { events } };
  }

  // Update employee leave balance
  private async updateEmployeeLeaveBalance(
    userId: string,
    leaveTypeId: string,
    days: number | Prisma.Decimal,
    operation: 'deduct' | 'restore',
    db: PrismaClient
  ): Promise<void> {
    try {
      const currentYear = new Date().getFullYear();
      // Keep fractional precision so half-day (0.5) leave is deducted/restored
      // accurately. Columns are NUMERIC(_, 1); Prisma accepts a JS number here.
      const amount = Number(days);

      // Use atomic increment/decrement via Prisma's update with relative operators
      // to avoid a read-modify-write race condition under concurrent approvals.
      // remainingDays is always derived as totalDays - usedDays; we update it
      // symmetrically so it stays consistent.
      if (operation === 'deduct') {
        const result = await (db as any).employeeLeaveBalance.updateMany({
          where: {
            userId,
            leaveTypeId,
            year: currentYear,
            remainingDays: { gte: amount }, // guard: enough balance remains
          },
          data: {
            usedDays: { increment: amount },
            remainingDays: { decrement: amount },
          },
        });
        if (result.count === 0) {
          throw new Error(
            `Could not deduct leave balance for user ${userId} — insufficient days or balance row missing`,
          );
        }
      } else {
        // restore: clamp so usedDays never goes below 0
        const balance = await db.employeeLeaveBalance.findUnique({
          where: { userId_leaveTypeId_year: { userId, leaveTypeId, year: currentYear } },
        });
        if (!balance) {
          console.error(`No leave balance found for user ${userId}, leave type ${leaveTypeId}, year ${currentYear}`);
          return;
        }
        const restoreAmount = Math.min(amount, Number(balance.usedDays));
        if (restoreAmount > 0) {
          await (db as any).employeeLeaveBalance.updateMany({
            where: { userId, leaveTypeId, year: currentYear },
            data: {
              usedDays: { decrement: restoreAmount },
              remainingDays: { increment: restoreAmount },
            },
          });
        }
      }

      console.log(`Updated leave balance for user ${userId}: ${operation} ${days} days`);
    } catch (error) {
      console.error('Error updating employee leave balance:', error);
    }
  }
}
