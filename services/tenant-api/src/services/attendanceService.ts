import type { Prisma, PrismaClient, AttendanceStatus, AttendanceSource, ApprovalStatus } from '@prisma/tenant-client';
import type { PermissionScope } from '../utils/permissionScope';

/* ────────────────────────────────────────────────────────────────────
   Attendance service — enterprise (workspace-scoped) schema.
   `Attendance` is a derived daily summary keyed by [employeeId, date];
   PunchEvent is the raw punch log that self-service check-in/out writes.
──────────────────────────────────────────────────────────────────── */

const ATTENDANCE_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true, departmentId: true, department: { select: { name: true } } } },
} satisfies Prisma.AttendanceInclude;

type AttendanceWithRelations = Prisma.AttendanceGetPayload<{ include: typeof ATTENDANCE_INCLUDE }>;

const DEFAULT_START_TIME = '09:00';
const DEFAULT_END_TIME = '17:00';
const DEFAULT_GRACE_MINUTES = 10;
const DEFAULT_FULL_DAY_HOURS = 8;
const DEFAULT_HALF_DAY_UNDER_HOURS = 4;
const DEFAULT_WEEKEND_DAYS = 'sat,sun';
const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export interface AttendanceRow {
  id: string;
  /** Aliased to employeeId — kept as `userId` to match the tenant-web display layer. */
  userId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  breakMinutes: number;
  totalHours: number;
  regularHours: number;
  overtimeHours: number;
  status: AttendanceStatus;
  source: AttendanceSource;
  approvalStatus: ApprovalStatus;
  isLate: boolean;
  isEarly: boolean;
  isHalfDay: boolean;
  isOvertime: boolean;
  isWeekend: boolean;
  isHoliday: boolean;
  isRemote: boolean;
  lateMinutes: number;
  earlyMinutes: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toAttendanceRow(a: AttendanceWithRelations): AttendanceRow {
  return {
    id: a.id,
    userId: a.employeeId,
    employeeId: a.employeeId,
    employeeName: `${a.employee.firstName} ${a.employee.lastName}`.trim(),
    department: a.employee.department?.name ?? 'Unassigned',
    date: a.date.toISOString(),
    checkIn: a.checkIn?.toISOString() ?? null,
    checkOut: a.checkOut?.toISOString() ?? null,
    breakMinutes: a.breakMinutes,
    totalHours: Number(a.totalHours),
    regularHours: Number(a.regularHours),
    overtimeHours: Number(a.overtimeHours),
    status: a.status,
    source: a.source,
    approvalStatus: a.approvalStatus,
    isLate: a.isLate,
    isEarly: a.isEarly,
    isHalfDay: a.isHalfDay,
    isOvertime: a.isOvertime,
    isWeekend: a.isWeekend,
    isHoliday: a.isHoliday,
    isRemote: a.isRemote,
    lateMinutes: a.lateMinutes,
    earlyMinutes: a.earlyMinutes,
    notes: a.notes,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    deletedAt: a.deletedAt?.toISOString() ?? null,
  };
}

function startOfUtcDay(input: Date | string): Date {
  const d = new Date(input);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/** Accepts a bare "HH:mm" (combined onto `date`) or a full ISO datetime string. */
function resolveDateTime(date: Date, value: string): Date {
  const hhmm = /^\d{1,2}:\d{2}$/.exec(value.trim());
  if (hhmm) {
    const minutes = parseHHMM(value.trim());
    return new Date(date.getTime() + minutes * 60_000);
  }
  return new Date(value);
}

async function getActivePolicy(workspaceId: string, db: PrismaClient) {
  const specific = await db.attendancePolicy.findFirst({ where: { workspaceId, isActive: true, deletedAt: null } });
  if (specific) return specific;
  return db.attendancePolicy.findFirst({ where: { workspaceId: null, isActive: true, deletedAt: null } });
}

/** Expected shift start/end for an employee on a given day, from their active ScheduleAssignment. */
async function getExpectedShift(
  employeeId: string,
  dateOnly: Date,
  db: PrismaClient,
): Promise<{ start: string; end: string }> {
  const assignment = await db.scheduleAssignment.findFirst({
    where: {
      employeeId,
      startDate: { lte: dateOnly },
      OR: [{ endDate: null }, { endDate: { gte: dateOnly } }],
    },
    include: { schedule: { select: { startTime: true, endTime: true } } },
    orderBy: { startDate: 'desc' },
  });
  return {
    start: assignment?.schedule.startTime ?? DEFAULT_START_TIME,
    end: assignment?.schedule.endTime ?? DEFAULT_END_TIME,
  };
}

export interface AttendanceListFilters {
  employeeId?: string;
  status?: string;
  date?: string;
  startDate?: string;
  endDate?: string;
}

export interface AttendanceViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
}

export interface CreateAttendanceInput {
  employeeId: string;
  date?: string;
  checkIn?: string;
  checkOut?: string;
  status?: string;
  source?: string;
  breakMinutes?: number;
  isRemote?: boolean;
  notes?: string;
}

const STATUS_VALUES: AttendanceStatus[] = ['PRESENT', 'LATE', 'ABSENT', 'HALF_DAY', 'ON_LEAVE'];
const SOURCE_VALUES: AttendanceSource[] = ['WEB', 'BIOMETRIC', 'MOBILE', 'MANUAL'];
const APPROVAL_VALUES: ApprovalStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];

function normalizeStatus(input: unknown): AttendanceStatus | undefined {
  if (typeof input !== 'string') return undefined;
  const upper = input.trim().toUpperCase().replace(/-/g, '_');
  return (STATUS_VALUES as string[]).includes(upper) ? (upper as AttendanceStatus) : undefined;
}

function normalizeSource(input: unknown): AttendanceSource {
  if (typeof input !== 'string') return 'MANUAL';
  const upper = input.trim().toUpperCase();
  return (SOURCE_VALUES as string[]).includes(upper) ? (upper as AttendanceSource) : 'MANUAL';
}

export class AttendanceService {
  async list(filters: AttendanceListFilters, viewer: AttendanceViewer, workspaceId: string, db: PrismaClient): Promise<AttendanceRow[]> {
    const where: Prisma.AttendanceWhereInput = { workspaceId, deletedAt: null };

    if (viewer.scope === 'own') {
      where.employeeId = viewer.employeeId ?? '__none__';
    } else if (viewer.scope === 'team') {
      where.employee = { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] };
    } else if (viewer.scope === 'department') {
      where.employee = { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] };
    }

    if (filters.employeeId) where.employeeId = filters.employeeId;
    const status = normalizeStatus(filters.status);
    if (status) where.status = status;
    if (filters.date) where.date = startOfUtcDay(filters.date);
    else if (filters.startDate || filters.endDate) {
      where.date = {
        ...(filters.startDate ? { gte: startOfUtcDay(filters.startDate) } : {}),
        ...(filters.endDate ? { lte: startOfUtcDay(filters.endDate) } : {}),
      };
    } else {
      // Default window: most recent 60 days so the UI has real history without unbounded growth.
      where.date = { gte: startOfUtcDay(new Date(Date.now() - 60 * 86_400_000)) };
    }

    const rows = await db.attendance.findMany({
      where,
      include: ATTENDANCE_INCLUDE,
      orderBy: [{ date: 'desc' }, { checkIn: 'desc' }],
      take: 500,
    });
    return rows.map(toAttendanceRow);
  }

  async getById(id: string, viewer: AttendanceViewer, workspaceId: string, db: PrismaClient): Promise<AttendanceRow | null> {
    const a = await db.attendance.findFirst({ where: { id, workspaceId, deletedAt: null }, include: ATTENDANCE_INCLUDE });
    if (!a) return null;
    if (viewer.scope === 'own' && a.employeeId !== viewer.employeeId) return null;
    return toAttendanceRow(a);
  }

  async create(input: CreateAttendanceInput, workspaceId: string, db: PrismaClient): Promise<AttendanceRow> {
    if (!input.employeeId) throw new Error('Employee is required');
    const employee = await db.employee.findFirst({ where: { id: input.employeeId, workspaceId, deletedAt: null }, select: { id: true } });
    if (!employee) throw new Error('Employee not found');

    const date = startOfUtcDay(input.date ?? new Date());
    const checkIn = input.checkIn ? resolveDateTime(date, input.checkIn) : undefined;
    const checkOut = input.checkOut ? resolveDateTime(date, input.checkOut) : undefined;
    const totalHours = checkIn && checkOut ? Math.max(0, (checkOut.getTime() - checkIn.getTime()) / 3_600_000) : 0;

    const attendance = await db.attendance.upsert({
      where: { employeeId_date: { employeeId: input.employeeId, date } },
      update: {
        checkIn,
        checkOut,
        totalHours,
        regularHours: Math.min(totalHours, DEFAULT_FULL_DAY_HOURS),
        overtimeHours: Math.max(0, totalHours - DEFAULT_FULL_DAY_HOURS),
        status: normalizeStatus(input.status) ?? 'PRESENT',
        source: normalizeSource(input.source),
        breakMinutes: input.breakMinutes ?? 0,
        isRemote: input.isRemote ?? false,
        notes: input.notes,
      },
      create: {
        workspaceId,
        employeeId: input.employeeId,
        date,
        checkIn,
        checkOut,
        totalHours,
        regularHours: Math.min(totalHours, DEFAULT_FULL_DAY_HOURS),
        overtimeHours: Math.max(0, totalHours - DEFAULT_FULL_DAY_HOURS),
        status: normalizeStatus(input.status) ?? 'PRESENT',
        source: normalizeSource(input.source),
        breakMinutes: input.breakMinutes ?? 0,
        isRemote: input.isRemote ?? false,
        notes: input.notes,
      },
      include: ATTENDANCE_INCLUDE,
    });
    return toAttendanceRow(attendance);
  }

  /**
   * Generic update. `patch.status` is dual-purpose to match the tenant-web
   * generic status-change action: an ApprovalStatus token (APPROVED/REJECTED/
   * PENDING) updates `approvalStatus`; anything else updates `status`.
   */
  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<AttendanceRow> {
    const existing = await db.attendance.findFirst({ where: { id, workspaceId }, select: { id: true, date: true, checkIn: true } });
    if (!existing) throw new Error('Attendance record not found');

    const data: Prisma.AttendanceUpdateInput = {};
    if (patch.status !== undefined) {
      const raw = String(patch.status).toUpperCase();
      if ((APPROVAL_VALUES as string[]).includes(raw)) {
        data.approvalStatus = raw as ApprovalStatus;
      } else {
        const status = normalizeStatus(patch.status);
        if (status) data.status = status;
      }
    }
    if (patch.approvalStatus !== undefined) {
      const raw = String(patch.approvalStatus).toUpperCase();
      if ((APPROVAL_VALUES as string[]).includes(raw)) data.approvalStatus = raw as ApprovalStatus;
    }
    if (patch.source !== undefined) data.source = normalizeSource(patch.source);
    if (typeof patch.notes === 'string' || patch.notes === null) data.notes = patch.notes as string | null;
    if (typeof patch.isRemote === 'boolean') data.isRemote = patch.isRemote;
    if (typeof patch.breakMinutes === 'number') data.breakMinutes = patch.breakMinutes;

    let checkIn: Date | undefined;
    let checkOut: Date | undefined;
    if (typeof patch.checkIn === 'string') {
      checkIn = resolveDateTime(existing.date, patch.checkIn);
      data.checkIn = checkIn;
    }
    if (typeof patch.checkOut === 'string') {
      checkOut = resolveDateTime(existing.date, patch.checkOut);
      data.checkOut = checkOut;
    }
    if (checkIn || checkOut) {
      const current = await db.attendance.findUnique({ where: { id }, select: { checkIn: true, checkOut: true } });
      const effIn = checkIn ?? current?.checkIn ?? undefined;
      const effOut = checkOut ?? current?.checkOut ?? undefined;
      if (effIn && effOut) {
        const totalHours = Math.max(0, (effOut.getTime() - effIn.getTime()) / 3_600_000);
        data.totalHours = totalHours;
        data.regularHours = Math.min(totalHours, DEFAULT_FULL_DAY_HOURS);
        data.overtimeHours = Math.max(0, totalHours - DEFAULT_FULL_DAY_HOURS);
      }
    }
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const attendance = await db.attendance.update({ where: { id }, data, include: ATTENDANCE_INCLUDE });
    return toAttendanceRow(attendance);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.attendance.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Attendance record not found');
    await db.attendance.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.attendance.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.attendance.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  /* ── Self-service check-in / check-out / breaks ─────────────────────── */

  async checkIn(
    employeeId: string,
    workspaceId: string,
    db: PrismaClient,
    opts: { source?: string; isRemote?: boolean; latitude?: number; longitude?: number } = {},
  ): Promise<AttendanceRow> {
    const now = new Date();
    const date = startOfUtcDay(now);
    const existing = await db.attendance.findUnique({ where: { employeeId_date: { employeeId, date } } });
    if (existing?.checkIn) throw new Error('Already checked in today');

    const [policy, shift, holiday] = await Promise.all([
      getActivePolicy(workspaceId, db),
      getExpectedShift(employeeId, date, db),
      db.holiday.findFirst({ where: { workspaceId, date, deletedAt: null } }),
    ]);
    const grace = policy?.graceLateMinutes ?? DEFAULT_GRACE_MINUTES;
    const expectedMinutes = parseHHMM(shift.start);
    const actualMinutes = now.getHours() * 60 + now.getMinutes();
    const lateMinutes = Math.max(0, actualMinutes - expectedMinutes - grace);
    const isLate = lateMinutes > 0;
    const weekendDays = (policy?.weekendDays ?? DEFAULT_WEEKEND_DAYS).split(',');
    const isWeekend = weekendDays.includes(DAY_NAMES[now.getDay()] ?? '');
    const source = normalizeSource(opts.source ?? 'WEB');

    const attendance = await db.attendance.upsert({
      where: { employeeId_date: { employeeId, date } },
      update: { checkIn: now, status: isLate ? 'LATE' : 'PRESENT', isLate, lateMinutes, source, isWeekend, isHoliday: !!holiday, isRemote: opts.isRemote ?? false },
      create: { workspaceId, employeeId, date, checkIn: now, status: isLate ? 'LATE' : 'PRESENT', isLate, lateMinutes, source, isWeekend, isHoliday: !!holiday, isRemote: opts.isRemote ?? false },
      include: ATTENDANCE_INCLUDE,
    });
    await db.punchEvent.create({
      data: {
        workspaceId, employeeId, punchType: 'CHECK_IN', punchTime: now, source,
        latitude: opts.latitude, longitude: opts.longitude, attendanceId: attendance.id,
      },
    });
    return toAttendanceRow(attendance);
  }

  async checkOut(employeeId: string, workspaceId: string, db: PrismaClient, opts: { latitude?: number; longitude?: number } = {}): Promise<AttendanceRow> {
    const now = new Date();
    const date = startOfUtcDay(now);
    const existing = await db.attendance.findUnique({ where: { employeeId_date: { employeeId, date } } });
    if (!existing?.checkIn) throw new Error('Check in before checking out');
    if (existing.checkOut) throw new Error('Already checked out today');

    const shift = await getExpectedShift(employeeId, date, db);
    const policy = await getActivePolicy(workspaceId, db);
    const grace = policy?.graceEarlyLeaveMinutes ?? DEFAULT_GRACE_MINUTES;
    const expectedEndMinutes = parseHHMM(shift.end);
    const actualMinutes = now.getHours() * 60 + now.getMinutes();
    const earlyMinutes = Math.max(0, expectedEndMinutes - grace - actualMinutes);
    const isEarly = earlyMinutes > 0;

    const totalHours = Math.max(0, (now.getTime() - existing.checkIn.getTime()) / 3_600_000 - existing.breakMinutes / 60);
    const fullDayHours = policy ? Number(policy.fullDayHours) : DEFAULT_FULL_DAY_HOURS;
    const halfDayUnder = policy ? Number(policy.halfDayUnderHours) : DEFAULT_HALF_DAY_UNDER_HOURS;
    const isHalfDay = totalHours < halfDayUnder;
    const isOvertime = totalHours > fullDayHours;

    const attendance = await db.attendance.update({
      where: { id: existing.id },
      data: {
        checkOut: now,
        totalHours,
        regularHours: Math.min(totalHours, fullDayHours),
        overtimeHours: Math.max(0, totalHours - fullDayHours),
        isEarly,
        earlyMinutes,
        isHalfDay,
        isOvertime,
        status: isHalfDay ? 'HALF_DAY' : existing.status,
      },
      include: ATTENDANCE_INCLUDE,
    });
    await db.punchEvent.create({
      data: { workspaceId, employeeId, punchType: 'CHECK_OUT', punchTime: now, source: existing.source, latitude: opts.latitude, longitude: opts.longitude, attendanceId: attendance.id },
    });
    return toAttendanceRow(attendance);
  }

  async startBreak(employeeId: string, workspaceId: string, db: PrismaClient): Promise<AttendanceRow> {
    const date = startOfUtcDay(new Date());
    const existing = await db.attendance.findUnique({ where: { employeeId_date: { employeeId, date } }, include: ATTENDANCE_INCLUDE });
    if (!existing?.checkIn) throw new Error('Check in before starting a break');
    await db.punchEvent.create({ data: { workspaceId, employeeId, punchType: 'BREAK_START', punchTime: new Date(), source: existing.source, attendanceId: existing.id } });
    return toAttendanceRow(existing);
  }

  async endBreak(employeeId: string, workspaceId: string, db: PrismaClient): Promise<AttendanceRow> {
    const date = startOfUtcDay(new Date());
    const existing = await db.attendance.findUnique({ where: { employeeId_date: { employeeId, date } } });
    if (!existing) throw new Error('No attendance record for today');
    const now = new Date();
    const lastStart = await db.punchEvent.findFirst({
      where: { attendanceId: existing.id, punchType: 'BREAK_START' },
      orderBy: { punchTime: 'desc' },
    });
    await db.punchEvent.create({ data: { workspaceId, employeeId, punchType: 'BREAK_END', punchTime: now, source: existing.source, attendanceId: existing.id } });
    const minutes = lastStart ? Math.max(0, Math.round((now.getTime() - lastStart.punchTime.getTime()) / 60_000)) : 0;
    const attendance = await db.attendance.update({ where: { id: existing.id }, data: { breakMinutes: { increment: minutes } }, include: ATTENDANCE_INCLUDE });
    return toAttendanceRow(attendance);
  }

  async getToday(employeeId: string, workspaceId: string, db: PrismaClient): Promise<AttendanceRow | null> {
    const date = startOfUtcDay(new Date());
    const a = await db.attendance.findUnique({ where: { employeeId_date: { employeeId, date } }, include: ATTENDANCE_INCLUDE });
    if (!a || a.workspaceId !== workspaceId) return null;
    return toAttendanceRow(a);
  }
}

export const attendanceService = new AttendanceService();
