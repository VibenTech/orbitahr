import { PrismaClient, Prisma, LeaveStatus } from '@prisma/tenant-client';
import type { ApiResponse, PaginatedResponse } from '../types';
import { NotificationService } from './notificationService';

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

interface LeaveApprovalPolicy {
  requireManagerLeaveApproval: boolean;
  requireHrLeaveApproval: boolean;
  requireAdminLeaveApproval: boolean;
}

export class LeaveService {
  async createLeaveRequest(data: CreateLeaveRequestData, db: PrismaClient): Promise<ApiResponse<any>> {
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

      const publicHolidays = await this.getPublicHolidaysInRange(db, data.startDate, data.endDate);
      if (data.isHalfDay && publicHolidays.length > 0) {
        return {
          success: false,
          message: `Half-day leave cannot fall on a public holiday: ${publicHolidays.map((h: { name: string }) => h.name).join(', ')}`,
        };
      }

      let daysRequested = this.calculateDaysRequested(data.startDate, data.endDate, data.isHalfDay);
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

      // Calculate new days requested if dates changed
      const daysRequested = data.startDate && data.endDate 
        ? this.calculateDaysRequested(data.startDate, data.endDate, data.isHalfDay)
        : existingLeave.daysRequested;

      const updateData: Prisma.LeaveRequestUpdateInput = {
        ...(data.startDate && { startDate: data.startDate }),
        ...(data.endDate && { endDate: data.endDate }),
        ...(data.leaveTypeId && { leaveTypeId: data.leaveTypeId }),
        ...(data.reason && { reason: data.reason }),
        ...(data.isHalfDay !== undefined && { isHalfDay: data.isHalfDay }),
        ...(data.halfDayType && { halfDayType: data.halfDayType }),
        ...(daysRequested !== existingLeave.daysRequested && { daysRequested })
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

      // Restore leave balance if the request had already been fully approved.
      if (leaveRequest.status === 'APPROVED') {
        await this.updateEmployeeLeaveBalance(
          leaveRequest.userId,
          leaveRequest.leaveTypeId,
          leaveRequest.daysRequested,
          'restore',
          db
        );
      }

      await db.leaveRequest.delete({
        where: { id: leaveRequestId }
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
  ): Promise<ApiResponse<any>> {
    try {
      const leaveRequest = await db.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          user: {
          }
        },
        include: {
          user: true
        }
      });

      if (!leaveRequest) {
        return {
          success: false,
          message: 'Leave request not found'
        };
      }

      const approvalPolicy = await this.getLeaveApprovalPolicy(db);

      // Check if approver has permission to approve at current level
      const employeeHasManager = Boolean(leaveRequest.user.managerId);
      const canApprove = this.canApproveAtLevel(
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
      const nextStatus = this.getNextApprovalStatus(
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

      // Wrap status update + balance deduction in a single transaction to prevent race conditions
      const updatedLeave = await db.$transaction(async (tx) => {
        const updated = await tx.leaveRequest.update({
          where: { id: leaveRequestId },
          data: updateData,
          include: {
            user: {
              select: { id: true, firstName: true, lastName: true, email: true, role: true }
            },
            managerApprover: {
              select: { id: true, firstName: true, lastName: true, email: true }
            },
            hrApprover: {
              select: { id: true, firstName: true, lastName: true, email: true }
            },
            adminApprover: {
              select: { id: true, firstName: true, lastName: true, email: true }
            }
          }
        });

        if (nextStatus === 'APPROVED') {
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
        // Fire-and-forget email — never block the response
        import('../services/emailService').then(({ emailService }) => {
          const { user } = updatedLeave as any;
          const start = leaveRequest.startDate.toDateString();
          const end = leaveRequest.endDate.toDateString();
          emailService.sendLeaveApproved(user.email, user.firstName, leaveRequest.leaveTypeId, start, end).catch(() => null);
        }).catch((err) => console.warn('[email] sendLeaveApproved failed:', err));

        notificationService.create(leaveRequest.userId, 'Leave request approved', 'Your leave request has been approved.', db).catch(() => {});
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
  ): Promise<ApiResponse<any>> {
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
          }
        }
      });

      if (!leaveRequest) {
        return {
          success: false,
          message: 'Leave request not found'
        };
      }

      const approvalPolicy = await this.getLeaveApprovalPolicy(db);

      // Check if rejector has permission to reject at current level
      const employeeHasManager = Boolean(leaveRequest.user.managerId);
      const canReject = this.canRejectAtLevel(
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

        if (leaveRequest.status === 'APPROVED' || leaveRequest.status === 'HR_APPROVED') {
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

      // Fire-and-forget email
      import('../services/emailService').then(({ emailService }) => {
        const { user } = updatedLeave as any;
        emailService.sendLeaveRejected(
          user.email, user.firstName, leaveRequest.leaveTypeId,
          leaveRequest.startDate.toDateString(), leaveRequest.endDate.toDateString(), rejectionReason,
        ).catch(() => null);
      }).catch(() => null);

      notificationService.create(leaveRequest.userId, 'Leave request rejected', 'Your leave request has been rejected.', db).catch(() => {});

      return {
        success: true,
        message: 'Leave request rejected successfully',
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

      const [totalRequests, pendingRequests, approvedRequests, rejectedRequests] = await Promise.all([
        db.leaveRequest.count({ where }),
        db.leaveRequest.count({ where: { ...where, status: { in: ['PENDING', 'MANAGER_APPROVED'] } } }),
        db.leaveRequest.count({ where: { ...where, status: { in: ['APPROVED', 'HR_APPROVED'] } } }),
        db.leaveRequest.count({ where: { ...where, status: 'REJECTED' } })
      ]);

      // Get leave type breakdown
      const leaveTypeStats = await db.leaveRequest.groupBy({
        by: ['leaveTypeId'],
        where: { ...where, status: { in: ['APPROVED', 'HR_APPROVED', 'MANAGER_APPROVED'] } },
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

  // Helper methods
  private calculateDaysRequested(startDate: Date, endDate: Date, isHalfDay?: boolean): number {
    const timeDiff = endDate.getTime() - startDate.getTime();
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24)) + 1; // +1 to include both start and end dates
    
    if (isHalfDay) {
      return 0.5;
    }
    
    return daysDiff;
  }

  private canApproveAtLevel(
    currentStatus: LeaveStatus,
    approverRole: string,
    employeeHasManager: boolean,
    policy: LeaveApprovalPolicy,
  ): boolean {
    const nextRole = this.getNextRequiredApproverRole(currentStatus, employeeHasManager, policy);
    return nextRole === approverRole;
  }

  private canRejectAtLevel(
    currentStatus: LeaveStatus,
    rejectorRole: string,
    employeeHasManager: boolean,
    policy: LeaveApprovalPolicy,
  ): boolean {
    const nextRole = this.getNextRequiredApproverRole(currentStatus, employeeHasManager, policy);
    return nextRole === rejectorRole;
  }

  private getNextApprovalStatus(
    currentStatus: LeaveStatus,
    approverRole: string,
    employeeHasManager: boolean,
    policy: LeaveApprovalPolicy,
  ): LeaveStatus {
    const stages = this.getApprovalStages(employeeHasManager, policy);
    const roleIndex = stages.indexOf(approverRole);
    if (roleIndex === -1) return currentStatus;

    const isFinalApproval = roleIndex === stages.length - 1;
    if (isFinalApproval) return 'APPROVED';

    if (approverRole === 'MANAGER') return 'MANAGER_APPROVED';
    if (approverRole === 'HR') return 'HR_APPROVED';
    return currentStatus;
  }

  private getApprovalStages(employeeHasManager: boolean, policy: LeaveApprovalPolicy): string[] {
    const stages: string[] = [];
    if (policy.requireManagerLeaveApproval && employeeHasManager) stages.push('MANAGER');
    if (policy.requireHrLeaveApproval) stages.push('HR');
    if (policy.requireAdminLeaveApproval) stages.push('ADMIN');
    return stages;
  }

  private getNextRequiredApproverRole(
    currentStatus: LeaveStatus,
    employeeHasManager: boolean,
    policy: LeaveApprovalPolicy,
  ): string | null {
    const stages = this.getApprovalStages(employeeHasManager, policy);
    if (stages.length === 0) return null;

    if (currentStatus === 'PENDING') return stages[0] ?? null;

    if (currentStatus === 'MANAGER_APPROVED') {
      return stages.includes('HR') ? 'HR' : stages.includes('ADMIN') ? 'ADMIN' : null;
    }

    if (currentStatus === 'HR_APPROVED') {
      return stages.includes('ADMIN') ? 'ADMIN' : null;
    }

    return null;
  }

  private async getLeaveApprovalPolicy(db: PrismaClient): Promise<LeaveApprovalPolicy> {
    const rules = await db.attendanceRules.findFirst({
      select: {
        requireManagerLeaveApproval: true,
        requireHrLeaveApproval: true,
        requireAdminLeaveApproval: true,
      },
    });

    return {
      requireManagerLeaveApproval: rules?.requireManagerLeaveApproval ?? true,
      requireHrLeaveApproval: rules?.requireHrLeaveApproval ?? true,
      requireAdminLeaveApproval: rules?.requireAdminLeaveApproval ?? false,
    };
  }

  private async getPublicHolidaysInRange(db: PrismaClient, startDate: Date, endDate: Date): Promise<any[]> {
    return await db.publicHoliday.findMany({
      where: {

        date: {
          gte: startDate,
          lte: endDate
        }
      }
    });
  }

  async bulkApproveLeaveRequests(
    leaveRequestIds: string[],
    approverId: string,
    approverRole: string,
    approvalData: ApprovalData,
    db: PrismaClient
  ): Promise<ApiResponse<any>> {
    try {
      const settled = await Promise.allSettled(
        leaveRequestIds.map(id => this.approveLeaveRequest(id, approverId, approverRole, approvalData, db))
      );

      const results = [];
      const errors = [];
      for (let i = 0; i < settled.length; i++) {
        const entry = settled[i]!;
        const reqId = leaveRequestIds[i]!;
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
      const settled = await Promise.allSettled(
        leaveRequestIds.map(id => this.rejectLeaveRequest(id, rejectorId, rejectorRole, rejectionReason, db))
      );

      const results = [];
      const errors = [];
      for (let i = 0; i < settled.length; i++) {
        const entry = settled[i]!;
        const reqId = leaveRequestIds[i]!;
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

    for (const id of leaveRequestIds) {
      const leave = await db.leaveRequest.findUnique({ where: { id } });
      if (!leave) { errors.push({ id, error: 'Not found' }); continue; }

      const canCancel =
        requesterRole === 'ADMIN' ||
        requesterRole === 'HR' ||
        (leave.userId === requesterId && leave.status === 'PENDING');

      if (!canCancel) { errors.push({ id, error: 'Not authorized to cancel this request' }); continue; }
      if (leave.status === 'CANCELLED') { errors.push({ id, error: 'Already cancelled' }); continue; }

      await db.$transaction(async (tx) => {
        await tx.leaveRequest.update({ where: { id }, data: { status: 'CANCELLED' } });

        if (leave.status === 'APPROVED' || leave.status === 'HR_APPROVED') {
          await this.updateEmployeeLeaveBalance(
            leave.userId,
            leave.leaveTypeId,
            (leave as any).daysRequested,
            'restore',
            tx as any
          );
        }
      });
      cancelled.push(id);
    }

    return {
      success: true,
      message: `Bulk cancel completed. ${cancelled.length} cancelled, ${errors.length} failed.`,
      data: { cancelled, errors },
    };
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

      if (balance.remainingDays < daysRequested) {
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
    days: number,
    operation: 'deduct' | 'restore',
    db: PrismaClient
  ): Promise<void> {
    try {
      const currentYear = new Date().getFullYear();
      
      const balance = await db.employeeLeaveBalance.findUnique({
        where: {
          userId_leaveTypeId_year: {
            userId,
            leaveTypeId,
            year: currentYear
          }
        }
      });

      if (!balance) {
        console.error(`No leave balance found for user ${userId}, leave type ${leaveTypeId}, year ${currentYear}`);
        return;
      }

      let newUsedDays =
        operation === 'deduct'
          ? new Prisma.Decimal(balance.usedDays).plus(new Prisma.Decimal(days))
          : new Prisma.Decimal(balance.usedDays).minus(new Prisma.Decimal(days));
      if (operation === 'restore' && newUsedDays.lessThan(0)) {
        newUsedDays = new Prisma.Decimal(0);
      }

      const newRemainingDays = new Prisma.Decimal(balance.totalDays).minus(newUsedDays);

      await db.employeeLeaveBalance.update({
        where: {
          userId_leaveTypeId_year: {
            userId,
            leaveTypeId,
            year: currentYear
          }
        },
        data: {
          usedDays: Math.round(Number(newUsedDays)),
          remainingDays: Math.round(Number(newRemainingDays)),
        }
      });

      console.log(`Updated leave balance for user ${userId}: ${operation} ${days} days`);
    } catch (error) {
      console.error('Error updating employee leave balance:', error);
    }
  }
}
