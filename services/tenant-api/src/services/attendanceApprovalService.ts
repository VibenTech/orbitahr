import type { PrismaClient, ApprovalStatus, UserRole } from '@prisma/tenant-client'

export class AttendanceApprovalService {
  // Get attendance records requiring approval
  async getPendingApprovals(approverRole: UserRole, db: PrismaClient, approverId?: string) {
    const whereClause: any = {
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

    return await db.attendance.findMany({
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
    db: PrismaClient,
    notes?: string
  ) {
    return await db.attendance.update({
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
  async getApprovalStats(approverRole: UserRole, db: PrismaClient, approverId?: string) {
    const whereClause: any = {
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
      db.attendance.count({
        where: { ...whereClause, approvalStatus: 'PENDING' }
      }),
      db.attendance.count({
        where: { ...whereClause, approvalStatus: 'APPROVED' }
      }),
      db.attendance.count({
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
    status: ApprovalStatus,
    approverRole: UserRole,
    db: PrismaClient,
    approverId?: string
  ) {
    const whereClause: any = {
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

    return await db.attendance.findMany({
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
    db: PrismaClient,
    notes?: string
  ) {
    return await db.attendance.updateMany({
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
