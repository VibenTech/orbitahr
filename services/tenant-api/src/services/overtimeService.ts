import type { PrismaClient } from '@prisma/tenant-client';
import { UserRole } from '../types';
import { canViewUserAttendance, getManagerScopeUserIds } from '../utils/attendanceAccess';

export type OvertimeRecordSource = 'ATTENDANCE' | 'MANUAL';

export type OvertimeListRecord = {
  id: string;
  source: OvertimeRecordSource;
  userId: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  overtimeHours: number | null;
  totalHours: number | null;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  approvalNotes: string | null;
  approvedAt: string | null;
  reason: string | null;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    department: { name: string } | null;
  };
};

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  department: { select: { name: true } },
} as const;

/** Align with attendance check-in/out (local calendar day, not UTC midnight). */
export function startOfCalendarDay(input: string | Date): Date {
  const d = typeof input === 'string' ? new Date(input) : new Date(input.getTime());
  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid date');
  }
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfCalendarDayExclusive(dayStart: Date): Date {
  const end = new Date(dayStart.getTime());
  end.setDate(end.getDate() + 1);
  return end;
}

/** @deprecated Use startOfCalendarDay — kept for tests that assert UTC helper behavior. */
export function startOfUtcDay(input: string | Date): Date {
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) {
    throw new Error('Invalid date');
  }
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export async function findAttendanceOnWorkDate(
  db: PrismaClient,
  userId: string,
  workDate: Date,
) {
  const dayStart = startOfCalendarDay(workDate);
  const dayEnd = endOfCalendarDayExclusive(dayStart);
  return db.attendance.findFirst({
    where: {
      userId,
      date: { gte: dayStart, lt: dayEnd },
    },
    orderBy: { date: 'desc' },
  });
}

function assertTimesOnWorkDate(workDate: Date, checkIn: Date | null, checkOut: Date | null) {
  const dayStart = startOfCalendarDay(workDate);
  const dayEnd = endOfCalendarDayExclusive(dayStart);
  const onDay = (t: Date) => t.getTime() >= dayStart.getTime() && t.getTime() < dayEnd.getTime();
  if (checkIn && !onDay(checkIn)) {
    throw Object.assign(new Error('Check-in time must be on the selected work date'), { statusCode: 400 });
  }
  if (checkOut && !onDay(checkOut)) {
    throw Object.assign(new Error('Check-out time must be on the selected work date'), { statusCode: 400 });
  }
}

function mapAttendanceRow(row: {
  id: string;
  userId: string;
  date: Date;
  checkIn: Date | null;
  checkOut: Date | null;
  overtimeHours: number | null;
  totalHours: number | null;
  approvalStatus: string;
  approvalNotes: string | null;
  approvedAt: Date | null;
  user: OvertimeListRecord['user'];
}): OvertimeListRecord {
  return {
    id: row.id,
    source: 'ATTENDANCE',
    userId: row.userId,
    date: row.date.toISOString(),
    checkIn: row.checkIn?.toISOString() ?? null,
    checkOut: row.checkOut?.toISOString() ?? null,
    overtimeHours: row.overtimeHours,
    totalHours: row.totalHours,
    approvalStatus: row.approvalStatus as OvertimeListRecord['approvalStatus'],
    approvalNotes: row.approvalNotes,
    approvedAt: row.approvedAt?.toISOString() ?? null,
    reason: null,
    user: row.user,
  };
}

function mapManualRow(row: {
  id: string;
  userId: string;
  workDate: Date;
  overtimeHours: number;
  checkInTime: Date | null;
  checkOutTime: Date | null;
  status: string;
  reviewNotes: string | null;
  reviewedAt: Date | null;
  reason: string;
  user: OvertimeListRecord['user'];
}): OvertimeListRecord {
  return {
    id: row.id,
    source: 'MANUAL',
    userId: row.userId,
    date: row.workDate.toISOString(),
    checkIn: row.checkInTime?.toISOString() ?? null,
    checkOut: row.checkOutTime?.toISOString() ?? null,
    overtimeHours: row.overtimeHours,
    totalHours: null,
    approvalStatus: row.status as OvertimeListRecord['approvalStatus'],
    approvalNotes: row.reviewNotes,
    approvedAt: row.reviewedAt?.toISOString() ?? null,
    reason: row.reason,
    user: row.user,
  };
}

/** Same team scope as attendance (direct reports + department-managed). */
export async function managerOvertimeUserIds(db: PrismaClient, managerId: string): Promise<string[]> {
  return getManagerScopeUserIds(db, managerId);
}

export async function assertCanApproveForUser(
  db: PrismaClient,
  approverRole: string,
  approverId: string,
  targetUserId: string,
): Promise<boolean> {
  if (targetUserId === approverId) return true;
  const role = approverRole as UserRole;
  if (!Object.values(UserRole).includes(role)) return false;
  return canViewUserAttendance(db, approverId, role, targetUserId);
}

export async function listOvertimeRecords(
  db: PrismaClient,
  opts: {
    viewerId: string;
    viewerRole: string;
    status?: string;
    page?: number;
    limit?: number;
    filterUserId?: string;
  },
): Promise<{ records: OvertimeListRecord[]; total: number; page: number; limit: number }> {
  const isApprover = ['ADMIN', 'HR', 'MANAGER'].includes(opts.viewerRole);
  const page = Math.max(1, opts.page ?? 1);
  const limit = opts.limit ?? 50;

  const attendanceWhere: Record<string, unknown> = {
    isOvertime: true,
    overtimeHours: { gt: 0 },
  };
  const manualWhere: Record<string, unknown> = {};

  if (!isApprover) {
    attendanceWhere.userId = opts.viewerId;
    manualWhere.userId = opts.viewerId;
  } else if (opts.viewerRole === 'MANAGER') {
    const allowedIds = await managerOvertimeUserIds(db, opts.viewerId);
    const qUser = opts.filterUserId;
    if (qUser) {
      if (!allowedIds.includes(qUser)) {
        throw Object.assign(new Error('Forbidden'), { statusCode: 403 });
      }
      attendanceWhere.userId = qUser;
      manualWhere.userId = qUser;
    } else {
      attendanceWhere.userId = { in: allowedIds };
      manualWhere.userId = { in: allowedIds };
    }
  } else if (opts.filterUserId) {
    attendanceWhere.userId = opts.filterUserId;
    manualWhere.userId = opts.filterUserId;
  }

  if (opts.status && opts.status !== 'ALL') {
    attendanceWhere.approvalStatus = opts.status;
    manualWhere.status = opts.status;
  }

  const [attendanceRows, manualRows] = await Promise.all([
    db.attendance.findMany({
      where: attendanceWhere,
      orderBy: { date: 'desc' },
      include: { user: { select: userSelect } },
    }),
    db.overtimeRequest.findMany({
      where: manualWhere,
      orderBy: { workDate: 'desc' },
      include: { user: { select: userSelect } },
    }),
  ]);

  const merged = [
    ...attendanceRows.map(mapAttendanceRow),
    ...manualRows.map(mapManualRow),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const total = merged.length;
  const skip = (page - 1) * limit;
  const records = merged.slice(skip, skip + limit);

  return { records, total, page, limit };
}

export async function getOvertimeStats(
  db: PrismaClient,
  viewerRole: string,
  viewerId: string,
): Promise<{ pending: number; approved: number; rejected: number }> {
  const attendanceBase: Record<string, unknown> = { isOvertime: true, overtimeHours: { gt: 0 } };
  const manualBase: Record<string, unknown> = {};

  if (viewerRole === 'MANAGER') {
    const allowedIds = await managerOvertimeUserIds(db, viewerId);
    attendanceBase.userId = { in: allowedIds };
    manualBase.userId = { in: allowedIds };
  }

  const [attPending, attApproved, attRejected, manPending, manApproved, manRejected] =
    await Promise.all([
      db.attendance.count({ where: { ...attendanceBase, approvalStatus: 'PENDING' } }),
      db.attendance.count({ where: { ...attendanceBase, approvalStatus: 'APPROVED' } }),
      db.attendance.count({ where: { ...attendanceBase, approvalStatus: 'REJECTED' } }),
      db.overtimeRequest.count({ where: { ...manualBase, status: 'PENDING' } }),
      db.overtimeRequest.count({ where: { ...manualBase, status: 'APPROVED' } }),
      db.overtimeRequest.count({ where: { ...manualBase, status: 'REJECTED' } }),
    ]);

  return {
    pending: attPending + manPending,
    approved: attApproved + manApproved,
    rejected: attRejected + manRejected,
  };
}

export async function createManualOvertimeRequest(
  db: PrismaClient,
  userId: string,
  body: {
    workDate: string;
    overtimeHours: number;
    reason: string;
    checkInTime?: string;
    checkOutTime?: string;
  },
) {
  const workDate = startOfCalendarDay(body.workDate);
  const today = startOfCalendarDay(new Date());
  if (workDate.getTime() > today.getTime()) {
    throw Object.assign(new Error('Work date cannot be in the future'), { statusCode: 400 });
  }

  const hours = Number(body.overtimeHours);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
    throw Object.assign(new Error('Overtime hours must be between 0.1 and 24'), { statusCode: 400 });
  }

  const reason = (body.reason ?? '').trim();
  if (reason.length < 10) {
    throw Object.assign(new Error('Please provide a reason (at least 10 characters)'), { statusCode: 400 });
  }

  let checkInTime: Date | null = null;
  let checkOutTime: Date | null = null;
  if (body.checkInTime) {
    checkInTime = new Date(body.checkInTime);
    if (Number.isNaN(checkInTime.getTime())) {
      throw Object.assign(new Error('Invalid check-in time'), { statusCode: 400 });
    }
  }
  if (body.checkOutTime) {
    checkOutTime = new Date(body.checkOutTime);
    if (Number.isNaN(checkOutTime.getTime())) {
      throw Object.assign(new Error('Invalid check-out time'), { statusCode: 400 });
    }
  }
  if (checkInTime && checkOutTime && checkOutTime <= checkInTime) {
    throw Object.assign(new Error('Check-out must be after check-in'), { statusCode: 400 });
  }
  assertTimesOnWorkDate(workDate, checkInTime, checkOutTime);

  const existingManual = await db.overtimeRequest.findUnique({
    where: { userId_workDate: { userId, workDate } },
  });

  if (existingManual?.status === 'PENDING') {
    throw Object.assign(new Error('You already have a pending overtime request for this date'), {
      statusCode: 400,
    });
  }
  if (existingManual?.status === 'APPROVED') {
    throw Object.assign(new Error('Overtime for this date is already approved'), { statusCode: 400 });
  }

  if (existingManual?.status === 'REJECTED') {
    const updated = await db.overtimeRequest.update({
      where: { id: existingManual.id },
      data: {
        overtimeHours: hours,
        reason,
        checkInTime,
        checkOutTime,
        status: 'PENDING',
        reviewedById: null,
        reviewedAt: null,
        reviewNotes: null,
        attendanceId: null,
      },
      include: { user: { select: userSelect } },
    });
    return mapManualRow(updated);
  }

  const created = await db.overtimeRequest.create({
    data: {
      userId,
      workDate,
      overtimeHours: hours,
      reason,
      checkInTime,
      checkOutTime,
      status: 'PENDING',
    },
    include: { user: { select: userSelect } },
  });

  return mapManualRow(created);
}

export async function cancelManualOvertimeRequest(
  db: PrismaClient,
  userId: string,
  requestId: string,
) {
  const row = await db.overtimeRequest.findUnique({ where: { id: requestId } });
  if (!row) {
    throw Object.assign(new Error('Overtime request not found'), { statusCode: 404 });
  }
  if (row.userId !== userId) {
    throw Object.assign(new Error('Forbidden'), { statusCode: 403 });
  }
  if (row.status !== 'PENDING') {
    throw Object.assign(new Error('Only pending requests can be cancelled'), { statusCode: 400 });
  }
  await db.overtimeRequest.delete({ where: { id: requestId } });
}

/**
 * Approve/reject manual request. Never creates a duplicate attendance OT row — manual and
 * clock-out OT stay separate in the list and in payroll (both summed when approved).
 */
async function applyManualApprovalToAttendance(
  db: PrismaClient,
  request: {
    id: string;
    userId: string;
    workDate: Date;
    overtimeHours: number;
    checkInTime: Date | null;
    checkOutTime: Date | null;
  },
  reviewerId: string,
  notes: string | null,
  status: 'APPROVED' | 'REJECTED',
) {
  if (status === 'REJECTED') {
    return db.overtimeRequest.update({
      where: { id: request.id },
      data: {
        status: 'REJECTED',
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        reviewNotes: notes,
        attendanceId: null,
      },
    });
  }

  const existingAttendance = await findAttendanceOnWorkDate(db, request.userId, request.workDate);
  const linkedAttendanceId =
    existingAttendance?.isOvertime && (existingAttendance.overtimeHours ?? 0) > 0
      ? existingAttendance.id
      : null;

  return db.overtimeRequest.update({
    where: { id: request.id },
    data: {
      status: 'APPROVED',
      reviewedById: reviewerId,
      reviewedAt: new Date(),
      reviewNotes: notes,
      attendanceId: linkedAttendanceId,
    },
  });
}

export async function approveOvertimeRecord(
  db: PrismaClient,
  approverRole: string,
  approverId: string,
  recordId: string,
  notes?: string | null,
) {
  const manual = await db.overtimeRequest.findUnique({
    where: { id: recordId },
    include: { user: { select: userSelect } },
  });

  if (manual) {
    if (!(await assertCanApproveForUser(db, approverRole, approverId, manual.userId))) {
      throw Object.assign(new Error('Forbidden'), { statusCode: 403 });
    }
    if (manual.status !== 'PENDING') {
      throw Object.assign(new Error('Request is not pending'), { statusCode: 400 });
    }
    const updated = await applyManualApprovalToAttendance(
      db,
      manual,
      approverId,
      notes ?? null,
      'APPROVED',
    );
    return { kind: 'MANUAL' as const, data: updated };
  }

  const row = await db.attendance.findUnique({
    where: { id: recordId },
    select: { userId: true, isOvertime: true, approvalStatus: true, overtimeHours: true },
  });
  if (!row?.isOvertime || (row.overtimeHours ?? 0) <= 0) {
    throw Object.assign(new Error('Overtime record not found'), { statusCode: 404 });
  }
  if (row.approvalStatus !== 'PENDING') {
    throw Object.assign(new Error('This overtime record is not pending approval'), { statusCode: 400 });
  }
  if (!(await assertCanApproveForUser(db, approverRole, approverId, row.userId))) {
    throw Object.assign(new Error('Forbidden'), { statusCode: 403 });
  }

  const updated = await db.attendance.update({
    where: { id: recordId },
    data: {
      approvalStatus: 'APPROVED',
      approvedBy: approverId,
      approvedAt: new Date(),
      approvalNotes: notes ?? null,
    },
  });
  return { kind: 'ATTENDANCE' as const, data: updated };
}

export async function rejectOvertimeRecord(
  db: PrismaClient,
  approverRole: string,
  approverId: string,
  recordId: string,
  notes?: string | null,
) {
  const manual = await db.overtimeRequest.findUnique({ where: { id: recordId } });
  if (manual) {
    if (!(await assertCanApproveForUser(db, approverRole, approverId, manual.userId))) {
      throw Object.assign(new Error('Forbidden'), { statusCode: 403 });
    }
    if (manual.status !== 'PENDING') {
      throw Object.assign(new Error('Request is not pending'), { statusCode: 400 });
    }
    const updated = await applyManualApprovalToAttendance(
      db,
      manual,
      approverId,
      notes ?? null,
      'REJECTED',
    );
    return { kind: 'MANUAL' as const, data: updated };
  }

  const row = await db.attendance.findUnique({
    where: { id: recordId },
    select: { userId: true, isOvertime: true, approvalStatus: true, overtimeHours: true },
  });
  if (!row?.isOvertime || (row.overtimeHours ?? 0) <= 0) {
    throw Object.assign(new Error('Overtime record not found'), { statusCode: 404 });
  }
  if (row.approvalStatus !== 'PENDING') {
    throw Object.assign(new Error('This overtime record is not pending approval'), { statusCode: 400 });
  }
  if (!(await assertCanApproveForUser(db, approverRole, approverId, row.userId))) {
    throw Object.assign(new Error('Forbidden'), { statusCode: 403 });
  }

  const updated = await db.attendance.update({
    where: { id: recordId },
    data: {
      approvalStatus: 'REJECTED',
      approvedBy: approverId,
      approvedAt: new Date(),
      approvalNotes: notes ?? null,
      // Keep isOvertime for audit; excluded from payroll via approvalStatus filter
    },
  });
  return { kind: 'ATTENDANCE' as const, data: updated };
}
