import { PrismaClient, Prisma, LeaveStatus } from '@prisma/client';
import type { ApiResponse, PaginatedResponse } from '../types';

const prisma = new PrismaClient();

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
  async createLeaveRequest(data: CreateLeaveRequestData, companyId: string): Promise<ApiResponse<any>> {
    try {
      // Validate user belongs to company
      const user = await prisma.user.findFirst({
        where: {
          id: data.userId,
          companyId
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

      // Calculate days requested
      const daysRequested = this.calculateDaysRequested(data.startDate, data.endDate, data.isHalfDay);

      // Check for overlapping leave requests
      const overlappingLeave = await prisma.leaveRequest.findFirst({
        where: {
          userId: data.userId,
          status: {
            in: ['PENDING', 'MANAGER_APPROVED', 'HR_APPROVED', 'ADMIN_APPROVED']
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

      // Check if dates fall on public holidays
      const publicHolidays = await this.getPublicHolidaysInRange(companyId, data.startDate, data.endDate);
      if (publicHolidays.length > 0) {
        return {
          success: false,
          message: `Leave request overlaps with public holidays: ${publicHolidays.map(h => h.name).join(', ')}`
        };
      }

      // Create leave request
      const leaveRequest = await prisma.leaveRequest.create({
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
    companyId: string,
    page: number = 1,
    limit: number = 10,
    filters: LeaveFilters = {}
  ): Promise<PaginatedResponse<any>> {
    try {
      const where: Prisma.LeaveRequestWhereInput = {
        user: {
          companyId,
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
        prisma.leaveRequest.findMany({
          where,
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true,
                department: {
                  select: {
                    id: true,
                    name: true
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
            }
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        }),
        prisma.leaveRequest.count({ where })
      ]);

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      };

      return {
        success: true,
        message: 'Leave requests retrieved successfully',
        data,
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

  async getLeaveTypes(companyId: string): Promise<ApiResponse<any[]>> {
    try {
      const leaveTypes = await prisma.leaveType.findMany({
        where: { 
          companyId,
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

  async getLeaveBalances(userId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      // Get all leave types for the company
      const leaveTypes = await prisma.leaveType.findMany({
        where: { 
          companyId,
          isActive: true 
        }
      });

      // Sum approved days per leave type for the user
      const approved = await prisma.leaveRequest.groupBy({
        by: ['leaveTypeId'],
        where: {
          userId,
          user: { companyId },
          status: 'ADMIN_APPROVED'
        },
        _sum: { daysRequested: true }
      });

      const balances = leaveTypes.map((leaveType) => {
        const used = approved.find((a) => a.leaveTypeId === leaveType.id)?._sum.daysRequested || 0;
        return {
          leaveTypeId: leaveType.id,
          type: leaveType.name,
          allowance: leaveType.maxDaysPerYear,
          used,
          remaining: Math.max(leaveType.maxDaysPerYear - Number(used), 0),
          isPaid: leaveType.isPaid,
          requiresApproval: leaveType.requiresApproval
        };
      });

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

  async getLeaveRequestById(leaveRequestId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const leaveRequest = await prisma.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          user: {
            companyId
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
              department: {
                select: {
                  id: true,
                  name: true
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
          }
        }
      });

      if (!leaveRequest) {
        return {
          success: false,
          message: 'Leave request not found'
        };
      }

      return {
        success: true,
        message: 'Leave request retrieved successfully',
        data: leaveRequest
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
    companyId: string,
    userId: string
  ): Promise<ApiResponse<any>> {
    try {
      // Check if leave request exists and user can modify it
      const existingLeave = await prisma.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          userId,
          user: {
            companyId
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

      const updatedLeave = await prisma.leaveRequest.update({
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

  async cancelLeaveRequest(leaveRequestId: string, companyId: string, userId: string): Promise<ApiResponse<null>> {
    try {
      const leaveRequest = await prisma.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          userId,
          user: {
            companyId
          },
          status: {
            in: ['PENDING', 'MANAGER_APPROVED', 'HR_APPROVED']
          }
        }
      });

      if (!leaveRequest) {
        return {
          success: false,
          message: 'Leave request not found or cannot be cancelled'
        };
      }

      await prisma.leaveRequest.update({
        where: { id: leaveRequestId },
        data: {
          status: 'CANCELLED',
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

  async approveLeaveRequest(
    leaveRequestId: string,
    approverId: string,
    approverRole: string,
    approvalData: ApprovalData,
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      const leaveRequest = await prisma.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          user: {
            companyId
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

      // Check if approver has permission to approve at current level
      const canApprove = this.canApproveAtLevel(leaveRequest.status, approverRole);
      if (!canApprove) {
        return {
          success: false,
          message: 'You do not have permission to approve this leave request at the current level'
        };
      }

      // Determine next status and update fields
      const nextStatus = this.getNextApprovalStatus(leaveRequest.status, approverRole);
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

      const updatedLeave = await prisma.leaveRequest.update({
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
          }
        }
      });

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
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      const leaveRequest = await prisma.leaveRequest.findFirst({
        where: {
          id: leaveRequestId,
          user: {
            companyId
          }
        }
      });

      if (!leaveRequest) {
        return {
          success: false,
          message: 'Leave request not found'
        };
      }

      // Check if rejector has permission to reject at current level
      const canReject = this.canRejectAtLevel(leaveRequest.status, rejectorRole);
      if (!canReject) {
        return {
          success: false,
          message: 'You do not have permission to reject this leave request at the current level'
        };
      }

      const updatedLeave = await prisma.leaveRequest.update({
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

  async getLeaveStats(companyId: string, userId?: string): Promise<ApiResponse<any>> {
    try {
      const where: Prisma.LeaveRequestWhereInput = {
        user: {
          companyId,
          ...(userId && { id: userId })
        }
      };

      const [totalRequests, pendingRequests, approvedRequests, rejectedRequests] = await Promise.all([
        prisma.leaveRequest.count({ where }),
        prisma.leaveRequest.count({ where: { ...where, status: 'PENDING' } }),
        prisma.leaveRequest.count({ where: { ...where, status: 'ADMIN_APPROVED' } }),
        prisma.leaveRequest.count({ where: { ...where, status: 'REJECTED' } })
      ]);

      // Get leave type breakdown
      const leaveTypeStats = await prisma.leaveRequest.groupBy({
        by: ['leaveTypeId'],
        where: { ...where, status: 'ADMIN_APPROVED' },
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

  private canApproveAtLevel(currentStatus: LeaveStatus, approverRole: string): boolean {
    switch (currentStatus) {
      case 'PENDING':
        return approverRole === 'MANAGER' || approverRole === 'HR' || approverRole === 'ADMIN';
      case 'MANAGER_APPROVED':
        return approverRole === 'HR' || approverRole === 'ADMIN';
      case 'HR_APPROVED':
        return approverRole === 'ADMIN';
      default:
        return false;
    }
  }

  private canRejectAtLevel(currentStatus: LeaveStatus, rejectorRole: string): boolean {
    switch (currentStatus) {
      case 'PENDING':
        return rejectorRole === 'MANAGER' || rejectorRole === 'HR' || rejectorRole === 'ADMIN';
      case 'MANAGER_APPROVED':
        return rejectorRole === 'HR' || rejectorRole === 'ADMIN';
      case 'HR_APPROVED':
        return rejectorRole === 'ADMIN';
      default:
        return false;
    }
  }

  private getNextApprovalStatus(currentStatus: LeaveStatus, approverRole: string): LeaveStatus {
    switch (currentStatus) {
      case 'PENDING':
        if (approverRole === 'MANAGER') return 'MANAGER_APPROVED';
        if (approverRole === 'HR') return 'HR_APPROVED';
        if (approverRole === 'ADMIN') return 'ADMIN_APPROVED';
        return currentStatus;
      case 'MANAGER_APPROVED':
        if (approverRole === 'HR') return 'HR_APPROVED';
        if (approverRole === 'ADMIN') return 'ADMIN_APPROVED';
        return currentStatus;
      case 'HR_APPROVED':
        if (approverRole === 'ADMIN') return 'ADMIN_APPROVED';
        return currentStatus;
      default:
        return currentStatus;
    }
  }

  private async getPublicHolidaysInRange(companyId: string, startDate: Date, endDate: Date): Promise<any[]> {
    return await prisma.publicHoliday.findMany({
      where: {
        companyId,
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
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      const results = [];
      const errors = [];

      for (const leaveRequestId of leaveRequestIds) {
        const result = await this.approveLeaveRequest(leaveRequestId, approverId, approverRole, approvalData, companyId);
        if (result.success) {
          results.push(result.data);
        } else {
          errors.push({ id: leaveRequestId, error: result.message });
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
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      const results = [];
      const errors = [];

      for (const leaveRequestId of leaveRequestIds) {
        const result = await this.rejectLeaveRequest(leaveRequestId, rejectorId, rejectorRole, rejectionReason, companyId);
        if (result.success) {
          results.push(result.data);
        } else {
          errors.push({ id: leaveRequestId, error: result.message });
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
}
