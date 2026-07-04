import type { Prisma, PrismaClient, ApprovalStatus } from '@prisma/tenant-client'
import { UserRole } from '../types'
import { ManagerScopeError } from '../errors/scopeErrors'
import { getManagerScopeUserIds } from '../utils/attendanceAccess'

function managerApprovalUserFilter(managerId: string): Prisma.UserWhereInput {
  return {
    OR: [
      { managerId },
      { department: { managerId } },
    ],
  }
}

export class AttendanceApprovalService {
  // Get attendance records requiring approval
  async getPendingApprovals(approverRole: UserRole, db: PrismaClient, approverId?: string) {
    const whereClause: Prisma.AttendanceWhereInput = {
      requiresApproval: true,
      approvalStatus: 'PENDING'
    }

    if (approverRole === 'MANAGER' && approverId) {
      whereClause.user = managerApprovalUserFilter(approverId)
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
    notes?: string,
    approverRole?: UserRole,
  ) {
    const existing = await db.attendance.findFirst({
      where: { id: attendanceId },
      include: {
        user: {
          include: {
            department: { select: { managerId: true } },
          },
        },
      },
    })
    if (!existing) {
      throw new Error('Attendance record not found')
    }

    if (approverRole === 'MANAGER' && approverId) {
      const scope = await getManagerScopeUserIds(db, approverId)
      if (!scope.includes(existing.userId)) {
        throw new ManagerScopeError('You can only approve attendance for your team members')
      }
    }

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
      whereClause.user = managerApprovalUserFilter(approverId)
    }

    const manualWhere: Prisma.OvertimeRequestWhereInput = { status: 'PENDING' }
    if (approverRole === 'MANAGER' && approverId) {
      const scope = await getManagerScopeUserIds(db, approverId)
      manualWhere.userId = { in: scope.length > 0 ? scope : ['__none__'] }
    }

    const [pending, approved, rejected, manualOvertimePending] = await Promise.all([
      db.attendance.count({
        where: { ...whereClause, approvalStatus: 'PENDING' }
      }),
      db.attendance.count({
        where: { ...whereClause, approvalStatus: 'APPROVED' }
      }),
      db.attendance.count({
        where: { ...whereClause, approvalStatus: 'REJECTED' }
      }),
      db.overtimeRequest.count({ where: manualWhere }),
    ])

    return {
      pending,
      approved,
      rejected,
      total: pending + approved + rejected,
      manualOvertimePending,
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
      whereClause.user = managerApprovalUserFilter(approverId)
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
    notes?: string,
    approverRole?: UserRole,
  ) {
    const uniqueIds = [...new Set(attendanceIds)]

    if (approverRole === 'MANAGER' && approverId) {
      const scope = await getManagerScopeUserIds(db, approverId)
      const rows = await db.attendance.findMany({
        where: { id: { in: uniqueIds } },
        select: { id: true, userId: true },
      })
      if (rows.length !== uniqueIds.length) {
        throw new Error('One or more attendance records were not found')
      }
      for (const row of rows) {
        if (!scope.includes(row.userId)) {
          throw new ManagerScopeError('You can only approve attendance for your team members')
        }
      }
    }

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
