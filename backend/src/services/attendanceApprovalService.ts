import { PrismaClient } from '@prisma/client'
import type { Attendance, ApprovalStatus, UserRole } from '@prisma/client'

export class AttendanceApprovalService {
  constructor(private prisma: PrismaClient) {}

  // Get attendance records requiring approval
  async getPendingApprovals(companyId: string, approverRole: UserRole, approverId?: string) {
    const whereClause: any = {
      companyId,
      requiresApproval: true,
      approvalStatus: 'PENDING'
    }

    // HR and ADMIN can see all pending approvals
    // MANAGER can only see their department's approvals
    if (approverRole === 'MANAGER' && approverId) {
      whereClause.user = {
        department: {
          managerId: approverId
        }
      }
    }

    return await this.prisma.attendance.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            department: {
              select: {
                name: true
              }
            }
          }
        },
        approver: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      },
      orderBy: {
        checkIn: 'desc'
      }
    })
  }

  // Approve or reject attendance
  async updateApprovalStatus(
    attendanceId: string,
    approverId: string,
    status: ApprovalStatus,
    notes?: string
  ) {
    return await this.prisma.attendance.update({
      where: { id: attendanceId },
      data: {
        approvalStatus: status,
        approvedBy: approverId,
        approvedAt: new Date(),
        approvalNotes: notes
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        },
        approver: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      }
    })
  }

  // Get approval statistics
  async getApprovalStats(companyId: string, approverRole: UserRole, approverId?: string) {
    const whereClause: any = {
      companyId,
      requiresApproval: true
    }

    if (approverRole === 'MANAGER' && approverId) {
      whereClause.user = {
        department: {
          managerId: approverId
        }
      }
    }

    const [pending, approved, rejected] = await Promise.all([
      this.prisma.attendance.count({
        where: { ...whereClause, approvalStatus: 'PENDING' }
      }),
      this.prisma.attendance.count({
        where: { ...whereClause, approvalStatus: 'APPROVED' }
      }),
      this.prisma.attendance.count({
        where: { ...whereClause, approvalStatus: 'REJECTED' }
      })
    ])

    return {
      pending,
      approved,
      rejected,
      total: pending + approved + rejected
    }
  }

  // Get attendance records by approval status
  async getAttendancesByApprovalStatus(
    companyId: string,
    status: ApprovalStatus,
    approverRole: UserRole,
    approverId?: string
  ) {
    const whereClause: any = {
      companyId,
      requiresApproval: true,
      approvalStatus: status
    }

    if (approverRole === 'MANAGER' && approverId) {
      whereClause.user = {
        department: {
          managerId: approverId
        }
      }
    }

    return await this.prisma.attendance.findMany({
      where: whereClause,
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            department: {
              select: {
                name: true
              }
            }
          }
        },
        approver: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true
          }
        }
      },
      orderBy: {
        checkIn: 'desc'
      }
    })
  }

  // Bulk approve/reject
  async bulkUpdateApprovalStatus(
    attendanceIds: string[],
    approverId: string,
    status: ApprovalStatus,
    notes?: string
  ) {
    return await this.prisma.attendance.updateMany({
      where: {
        id: {
          in: attendanceIds
        }
      },
      data: {
        approvalStatus: status,
        approvedBy: approverId,
        approvedAt: new Date(),
        approvalNotes: notes
      }
    })
  }
}
