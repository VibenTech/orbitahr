import type { Prisma, PrismaClient, AttendanceStatus, AttendanceSource, ApprovalStatus } from '@prisma/tenant-client';
import type { PermissionScope } from '../utils/permissionScope';
import { shortDay } from '../utils/shortDay';
import { NotificationService } from './notificationService';
import { clockTime, calendarDay, getWorkspaceTimezone, instantAt, minutesOfDay } from '../utils/workspaceTime';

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
const notificationService = new NotificationService();
const DEFAULT_HALF_DAY_UNDER_HOURS = 4;
const DEFAULT_OVERTIME_MULTIPLIER = 1;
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

/* ── Attendance policy (a.k.a. clock-in rules) ─────────────────────────── */

export interface AttendancePolicyRow {
  id: string;
  workspaceId: string | null;
  name: string;
  description: string | null;
  standardCheckIn: string;
  standardCheckOut: string;
  flexibleTimings: boolean;
  graceLateMinutes: number;
  graceEarlyLeaveMinutes: number;
  fullDayHours: number;
  halfDayUnderHours: number;
  autoCheckoutAfterHours: number | null;
  accessWindowStart: string | null;
  accessWindowEnd: string | null;
  autoAbsentHours: number | null;
  workingDays: string;
  allowWeekendWork: boolean;
  allowHolidayWork: boolean;
  remoteWorkAllowed: boolean;
  standardBreakMinutes: number;
  overtimeTriggerHours: number;
  overtimeMultiplier: number;
  allowedSources: AttendanceSource[];
  requireGeofence: boolean;
  geofenceRadiusM: number | null;
  officeLatitude: number | null;
  officeLongitude: number | null;
  weekendDays: string;
  lateNotifications: boolean;
  overtimeAlerts: boolean;
  autoCheckoutEnabled: boolean;
  autoCheckoutTime: string | null;
  isActive: boolean;
  updatedAt: string;
}

type AttendancePolicyRecord = Prisma.AttendancePolicyGetPayload<Record<string, never>>;

function toPolicyRow(p: AttendancePolicyRecord): AttendancePolicyRow {
  return {
    id: p.id,
    workspaceId: p.workspaceId,
    name: p.name,
    description: p.description,
    standardCheckIn: p.standardCheckIn,
    standardCheckOut: p.standardCheckOut,
    flexibleTimings: p.flexibleTimings,
    graceLateMinutes: p.graceLateMinutes,
    graceEarlyLeaveMinutes: p.graceEarlyLeaveMinutes,
    fullDayHours: Number(p.fullDayHours),
    halfDayUnderHours: Number(p.halfDayUnderHours),
    autoCheckoutAfterHours: p.autoCheckoutAfterHours === null ? null : Number(p.autoCheckoutAfterHours),
    accessWindowStart: p.accessWindowStart,
    accessWindowEnd: p.accessWindowEnd,
    autoAbsentHours: p.autoAbsentHours === null ? null : Number(p.autoAbsentHours),
    workingDays: p.workingDays,
    allowWeekendWork: p.allowWeekendWork,
    allowHolidayWork: p.allowHolidayWork,
    remoteWorkAllowed: p.remoteWorkAllowed,
    standardBreakMinutes: p.standardBreakMinutes,
    overtimeTriggerHours: Number(p.overtimeTriggerHours),
    overtimeMultiplier: Number(p.overtimeMultiplier),
    allowedSources: p.allowedSources,
    requireGeofence: p.requireGeofence,
    geofenceRadiusM: p.geofenceRadiusM,
    officeLatitude: p.officeLatitude,
    officeLongitude: p.officeLongitude,
    weekendDays: p.weekendDays,
    lateNotifications: p.lateNotifications,
    overtimeAlerts: p.overtimeAlerts,
    autoCheckoutEnabled: p.autoCheckoutEnabled,
    autoCheckoutTime: p.autoCheckoutTime,
    isActive: p.isActive,
    updatedAt: p.updatedAt.toISOString(),
  };
}

export interface UpdateAttendancePolicyInput {
  name?: string;
  description?: string | null;
  standardCheckIn?: string;
  standardCheckOut?: string;
  flexibleTimings?: boolean;
  graceLateMinutes?: number;
  graceEarlyLeaveMinutes?: number;
  fullDayHours?: number;
  halfDayUnderHours?: number;
  autoCheckoutAfterHours?: number | null;
  accessWindowStart?: string | null;
  accessWindowEnd?: string | null;
  autoAbsentHours?: number | null;
  workingDays?: string;
  allowWeekendWork?: boolean;
  allowHolidayWork?: boolean;
  remoteWorkAllowed?: boolean;
  standardBreakMinutes?: number;
  overtimeTriggerHours?: number;
  overtimeMultiplier?: number;
  allowedSources?: string[];
  requireGeofence?: boolean;
  geofenceRadiusM?: number | null;
  officeLatitude?: number | null;
  officeLongitude?: number | null;
  weekendDays?: string;
  lateNotifications?: boolean;
  overtimeAlerts?: boolean;
  autoCheckoutEnabled?: boolean;
  autoCheckoutTime?: string | null;
}

const DAY_MS = 86_400_000;

function startOfUtcDay(input: Date | string): Date {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) throw new Error('Invalid date');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/**
 * Accepts a bare "HH:mm" (on `date`, in the workspace's timezone) or a full ISO datetime string.
 * Rejects anything else rather than handing `Invalid Date` to Prisma, which
 * surfaces as an opaque 500.
 */
function resolveDateTime(date: Date, value: string, field: string, tz: string): Date {
  const raw = value.trim();
  if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(raw)) {
    return instantAt(date, parseHHMM(raw), tz);
  }
  // `new Date` guesses at anything ("9:99" is a day in 1999), so only a full timestamp gets this far.
  const parsed = /^\d{4}-\d{2}-\d{2}T/.test(raw) ? new Date(raw) : new Date(NaN);
  if (Number.isNaN(parsed.getTime())) throw new Error(`${field} is not a valid time — use HH:mm or an ISO timestamp`);
  // An overnight shift can end the next day; timezones shift the day by at most one more.
  if (Math.abs(parsed.getTime() - date.getTime()) > 3 * DAY_MS) throw new Error(`${field} is not on the day being recorded`);
  return parsed;
}

/**
 * Check-out earlier than check-in means the shift crossed midnight (e.g. in at
 * 22:00, out at 06:00). Roll the check-out onto the next day so the shift is
 * ~8h rather than a negative span that clamps to zero and loses the whole night.
 */
function adjustForOvernight(checkIn: Date, checkOut: Date): Date {
  if (checkOut.getTime() >= checkIn.getTime()) return checkOut;
  return new Date(checkOut.getTime() + DAY_MS);
}

const EARTH_RADIUS_M = 6_371_000;

/** True for a real, in-range WGS-84 coordinate pair. NaN/±Infinity/out-of-range
 *  values would otherwise propagate through haversine and produce a NaN
 *  distance, which compares false against every radius and silently lets the
 *  geofence through. */
function isValidLatLng(lat: number | undefined, lng: number | undefined): boolean {
  return (
    typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90 &&
    typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180
  );
}

/** Great-circle distance between two lat/lng points, in meters. */
function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface DerivedMetrics {
  totalHours: number;
  regularHours: number;
  overtimeHours: number;
  isHalfDay: boolean;
  isOvertime: boolean;
}

/**
 * Single source of truth for the derived hour figures on an Attendance row.
 *
 * Previously this logic lived only inside checkOut(), so anything that changed
 * break minutes or punch times afterwards (endBreak, a manual edit) left
 * totalHours/overtime stale — and payroll reads those.
 */
export function recomputeMetrics(
  checkIn: Date | null | undefined,
  checkOut: Date | null | undefined,
  breakMinutes: number,
  policy?: {
    fullDayHours?: unknown;
    halfDayUnderHours?: unknown;
    overtimeTriggerHours?: unknown;
    overtimeMultiplier?: unknown;
  } | null,
): DerivedMetrics {
  const fullDayHours = policy?.fullDayHours != null ? Number(policy.fullDayHours) : DEFAULT_FULL_DAY_HOURS;
  const halfDayUnder = policy?.halfDayUnderHours != null ? Number(policy.halfDayUnderHours) : DEFAULT_HALF_DAY_UNDER_HOURS;
  // Overtime kicks in at policy.overtimeTriggerHours (not the plain full-day
  // threshold) and is weighted by policy.overtimeMultiplier — falls back to
  // the full-day threshold / 1x when the policy doesn't define them.
  const overtimeTriggerHours = policy?.overtimeTriggerHours != null ? Number(policy.overtimeTriggerHours) : fullDayHours;
  const overtimeMultiplier = policy?.overtimeMultiplier != null ? Number(policy.overtimeMultiplier) : DEFAULT_OVERTIME_MULTIPLIER;

  if (!checkIn || !checkOut) {
    return { totalHours: 0, regularHours: 0, overtimeHours: 0, isHalfDay: false, isOvertime: false };
  }

  const end = adjustForOvernight(checkIn, checkOut);
  const grossHours = (end.getTime() - checkIn.getTime()) / 3_600_000;
  const totalHours = Math.max(0, grossHours - Math.max(0, breakMinutes) / 60);

  return {
    totalHours,
    regularHours: Math.min(totalHours, fullDayHours),
    overtimeHours: Math.max(0, totalHours - overtimeTriggerHours) * overtimeMultiplier,
    isHalfDay: totalHours < halfDayUnder,
    isOvertime: totalHours > overtimeTriggerHours,
  };
}

async function getActivePolicy(workspaceId: string, db: PrismaClient) {
  const specific = await db.attendancePolicy.findFirst({ where: { workspaceId, isActive: true, deletedAt: null } });
  if (specific) return specific;
  return db.attendancePolicy.findFirst({ where: { workspaceId: null, isActive: true, deletedAt: null } });
}

/**
 * Expected shift start/end for an employee on a given day.
 * Prefers the employee's active ScheduleAssignment; otherwise falls back to the
 * active AttendancePolicy's standard workday, and finally the module defaults.
 */
async function getExpectedShift(
  employeeId: string,
  dateOnly: Date,
  db: PrismaClient,
  fallback?: { start?: string | null; end?: string | null },
): Promise<{ start: string; end: string }> {
  const assignment = await db.scheduleAssignment.findFirst({
    where: {
      employeeId,
      startDate: { lte: dateOnly },
      OR: [{ endDate: null }, { endDate: { gte: dateOnly } }],
      // An archived shift still explains the days before it was archived, and none after.
      schedule: { OR: [{ deletedAt: null }, { deletedAt: { gt: dateOnly } }] },
    },
    include: { schedule: { select: { startTime: true, endTime: true } } },
    orderBy: { startDate: 'desc' },
  });
  return {
    start: assignment?.schedule.startTime ?? fallback?.start ?? DEFAULT_START_TIME,
    end: assignment?.schedule.endTime ?? fallback?.end ?? DEFAULT_END_TIME,
  };
}

/**
 * Lateness and early leave for a record whose times were typed in rather than
 * punched. Measured from the shift's own start and end on `date`, so a night
 * shift ending the next morning needs no special case.
 */
function punctuality(
  checkIn: Date | null | undefined,
  checkOut: Date | null | undefined,
  date: Date,
  shift: { start: string; end: string },
  policy: { graceLateMinutes?: number | null; graceEarlyLeaveMinutes?: number | null } | null,
  tz: string,
): { isLate: boolean; lateMinutes: number; isEarly: boolean; earlyMinutes: number } {
  const start = parseHHMM(shift.start);
  const end = parseHHMM(shift.end) + (parseHHMM(shift.end) < start ? 1440 : 0);
  const minutesPast = (a: Date, b: Date) => Math.floor((a.getTime() - b.getTime()) / 60_000);
  const lateMinutes = checkIn
    ? Math.max(0, minutesPast(checkIn, instantAt(date, start, tz)) - (policy?.graceLateMinutes ?? DEFAULT_GRACE_MINUTES))
    : 0;
  const earlyMinutes = checkOut
    ? Math.max(0, minutesPast(instantAt(date, end, tz), checkOut) - (policy?.graceEarlyLeaveMinutes ?? DEFAULT_GRACE_MINUTES))
    : 0;
  return { isLate: lateMinutes > 0, lateMinutes, isEarly: earlyMinutes > 0, earlyMinutes };
}

export interface AttendanceListFilters {
  employeeId?: string;
  status?: string;
  date?: string;
  startDate?: string;
  endDate?: string;
  /** 1-based page number */
  page?: number;
  /** rows per page (clamped to MAX_PAGE_SIZE) */
  limit?: number;
}

export interface AttendancePagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AttendanceListResult {
  rows: AttendanceRow[];
  pagination: AttendancePagination;
}

/** Matches the previous hard cap, so callers that don't paginate are unaffected —
 *  but `pagination.total` now tells them when the page isn't the whole set. */
const DEFAULT_PAGE_SIZE = 500;
const MAX_PAGE_SIZE = 500;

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

const isHHMM = (v: unknown): v is string => typeof v === 'string' && /^([01]?\d|2[0-3]):[0-5]\d$/.test(v.trim());
const isNonNegInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isNonNegNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isPosNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Serialize attendance rows to a CSV document (RFC-4180 quoting). */
export function attendanceRowsToCsv(rows: AttendanceRow[], tz = 'UTC'): string {
  const headers = [
    'Date', 'Employee', 'Department', 'Check In', 'Check Out', 'Status',
    'Total Hours', 'Regular Hours', 'Overtime Hours', 'Break (min)',
    'Late', 'Late (min)', 'Early Leave', 'Early (min)', 'Half Day', 'Overtime',
    'Weekend', 'Holiday', 'Remote', 'Source', 'Approval', 'Notes',
  ];
  const esc = (v: unknown): string => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const fmtTime = (iso: string | null) => (iso ? clockTime(new Date(iso), tz) : '');
  const yn = (b: boolean) => (b ? 'Yes' : '');
  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push([
      r.date.slice(0, 10), r.employeeName, r.department, fmtTime(r.checkIn), fmtTime(r.checkOut), r.status,
      r.totalHours.toFixed(2), r.regularHours.toFixed(2), r.overtimeHours.toFixed(2), r.breakMinutes,
      yn(r.isLate), r.lateMinutes, yn(r.isEarly), r.earlyMinutes, yn(r.isHalfDay), yn(r.isOvertime),
      yn(r.isWeekend), yn(r.isHoliday), yn(r.isRemote), r.source, r.approvalStatus, r.notes ?? '',
    ].map(esc).join(','));
  }
  return lines.join('\r\n');
}

/**
 * Row-visibility predicate for the viewer's scope. Returned as a standalone
 * constraint so callers can place it in `where.AND` — a caller-supplied filter
 * (e.g. `?employeeId=`) then *intersects* with it instead of overwriting it.
 */
function scopeWhere(viewer: AttendanceViewer): Prisma.AttendanceWhereInput {
  if (viewer.scope === 'own') return { employeeId: viewer.employeeId ?? '__none__' };
  if (viewer.scope === 'team') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] } };
  }
  if (viewer.scope === 'department') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] } };
  }
  return {};
}

export class AttendanceService {
  async list(filters: AttendanceListFilters, viewer: AttendanceViewer, workspaceId: string, db: PrismaClient): Promise<AttendanceListResult> {
    const where: Prisma.AttendanceWhereInput = {
      workspaceId,
      deletedAt: null,
      AND: [scopeWhere(viewer)],
    };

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

    const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(filters.limit ?? DEFAULT_PAGE_SIZE)));
    const page = Math.max(1, Math.trunc(filters.page ?? 1));

    const [total, rows] = await Promise.all([
      db.attendance.count({ where }),
      db.attendance.findMany({
        where,
        include: ATTENDANCE_INCLUDE,
        orderBy: [{ date: 'desc' }, { checkIn: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      rows: rows.map(toAttendanceRow),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  /** One record, plus its punch times as "HH:mm" on the workspace's clock: what the edit form shows and sends back. */
  async getById(
    id: string,
    viewer: AttendanceViewer,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<(AttendanceRow & { checkInTime: string | null; checkOutTime: string | null }) | null> {
    // Scope enforced in the query, so team/department viewers are bounded too.
    const a = await db.attendance.findFirst({
      where: { id, workspaceId, deletedAt: null, AND: [scopeWhere(viewer)] },
      include: ATTENDANCE_INCLUDE,
    });
    if (!a) return null;
    const tz = await getWorkspaceTimezone(workspaceId, db);
    return {
      ...toAttendanceRow(a),
      checkInTime: a.checkIn && clockTime(a.checkIn, tz),
      checkOutTime: a.checkOut && clockTime(a.checkOut, tz),
    };
  }

  /**
   * Manual entry. Replaces whatever is recorded for that day and sends it back
   * for approval; a day already approved is only replaceable by someone who can
   * edit attendance (`mayReplaceApproved`), or self-service entry could rewrite
   * approved hours.
   */
  async create(
    input: CreateAttendanceInput,
    workspaceId: string,
    db: PrismaClient,
    { mayReplaceApproved = false }: { mayReplaceApproved?: boolean } = {},
  ): Promise<AttendanceRow> {
    if (!input.employeeId) throw new Error('Employee is required');
    const employee = await db.employee.findFirst({ where: { id: input.employeeId, workspaceId, deletedAt: null }, select: { id: true } });
    if (!employee) throw new Error('Employee not found');

    const tz = await getWorkspaceTimezone(workspaceId, db);
    const date = input.date ? startOfUtcDay(input.date) : calendarDay(new Date(), tz);
    if (date > calendarDay(new Date(), tz)) throw new Error('Attendance cannot be recorded for a future date');
    if (!mayReplaceApproved) {
      const recorded = await this.findLiveDay(input.employeeId, date, db);
      if (recorded?.approvalStatus === 'APPROVED') {
        throw new Error('This day is already approved. Ask HR to correct it.');
      }
    }
    const checkIn = input.checkIn ? resolveDateTime(date, input.checkIn, 'Check-in', tz) : undefined;
    const rawCheckOut = input.checkOut ? resolveDateTime(date, input.checkOut, 'Check-out', tz) : undefined;
    // A check-out before the check-in is an overnight shift, not a negative day.
    const checkOut = checkIn && rawCheckOut ? adjustForOvernight(checkIn, rawCheckOut) : rawCheckOut;

    const breakMinutes = input.breakMinutes ?? 0;
    if (!Number.isInteger(breakMinutes) || breakMinutes < 0) throw new Error('Break minutes must be a non-negative whole number');

    const policy = await getActivePolicy(workspaceId, db);
    const metrics = recomputeMetrics(checkIn, checkOut, breakMinutes, policy);
    const [shift, holiday] = await Promise.all([
      getExpectedShift(input.employeeId, date, db, { start: policy?.standardCheckIn, end: policy?.standardCheckOut }),
      db.holiday.findFirst({ where: { workspaceId, date, deletedAt: null } }),
    ]);
    const timing = punctuality(checkIn, checkOut, date, shift, policy, tz);

    const fields = {
      checkIn,
      checkOut,
      ...metrics,
      ...timing,
      isWeekend: (policy?.weekendDays ?? DEFAULT_WEEKEND_DAYS).split(',').includes(DAY_NAMES[date.getUTCDay()] ?? ''),
      isHoliday: !!holiday,
      status: normalizeStatus(input.status) ?? (metrics.isHalfDay ? 'HALF_DAY' : timing.isLate ? 'LATE' : 'PRESENT'),
      source: normalizeSource(input.source),
      breakMinutes,
      isRemote: input.isRemote ?? false,
      notes: input.notes,
      approvalStatus: 'PENDING' as ApprovalStatus,
      // A manual entry for a day whose record was soft-deleted must revive it,
      // not resurrect a hidden row (the unique key is [employeeId, date]).
      deletedAt: null,
    };

    const attendance = await db.attendance.upsert({
      where: { employeeId_date: { employeeId: input.employeeId, date } },
      update: fields,
      create: { workspaceId, employeeId: input.employeeId, date, ...fields },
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
    const existing = await db.attendance.findFirst({
      where: { id, workspaceId },
      select: { id: true, employeeId: true, date: true, checkIn: true, checkOut: true, breakMinutes: true, status: true, approvalStatus: true },
    });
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

    let breakMinutes: number | undefined;
    if (patch.breakMinutes !== undefined) {
      const mins = Number(patch.breakMinutes);
      if (!Number.isInteger(mins) || mins < 0) throw new Error('Break minutes must be a non-negative whole number');
      breakMinutes = mins;
      data.breakMinutes = mins;
    }

    let checkIn: Date | undefined;
    let checkOut: Date | undefined;
    const timesChanged = typeof patch.checkIn === 'string' || typeof patch.checkOut === 'string';
    const tz = timesChanged ? await getWorkspaceTimezone(workspaceId, db) : 'UTC';
    if (typeof patch.checkIn === 'string') {
      checkIn = resolveDateTime(existing.date, patch.checkIn, 'Check-in', tz);
      data.checkIn = checkIn;
    }
    if (typeof patch.checkOut === 'string') {
      checkOut = resolveDateTime(existing.date, patch.checkOut, 'Check-out', tz);
    }

    // Any change to a punch time OR to break minutes invalidates the derived
    // hours — recompute from the effective values, not just on check-out.
    if (checkIn || checkOut || breakMinutes !== undefined) {
      const effIn = checkIn ?? existing.checkIn;
      const effOutRaw = checkOut ?? existing.checkOut;
      const effOut = effIn && effOutRaw ? adjustForOvernight(effIn, effOutRaw) : effOutRaw;
      if (effOut) data.checkOut = effOut;

      const effBreak = breakMinutes ?? existing.breakMinutes;
      const policy = await getActivePolicy(workspaceId, db);
      const metrics = recomputeMetrics(effIn, effOut, effBreak, policy);
      data.totalHours = metrics.totalHours;
      data.regularHours = metrics.regularHours;
      data.overtimeHours = metrics.overtimeHours;
      data.isHalfDay = metrics.isHalfDay;
      data.isOvertime = metrics.isOvertime;

      // A corrected time has to clear (or set) the late flag it was corrected for.
      if (timesChanged) {
        const shift = await getExpectedShift(existing.employeeId, existing.date, db, { start: policy?.standardCheckIn, end: policy?.standardCheckOut });
        const timing = punctuality(effIn, effOut, existing.date, shift, policy, tz);
        Object.assign(data, timing);
        if (data.status === undefined && existing.status !== 'ON_LEAVE') {
          data.status = metrics.isHalfDay ? 'HALF_DAY' : timing.isLate ? 'LATE' : 'PRESENT';
        }
      }
    }

    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const attendance = await db.attendance.update({ where: { id }, data, include: ATTENDANCE_INCLUDE });
    // Approvals are routine and come by the dozen; only a rejection needs the employee to act.
    if (data.approvalStatus === 'REJECTED' && existing.approvalStatus !== 'REJECTED') {
      void notificationService.requestDecided({
        employeeId: existing.employeeId,
        title: 'Timesheet rejected',
        message: `Your timesheet for ${shortDay(existing.date)} was rejected. Talk to your manager about what to correct.`,
        good: false,
        category: 'attendance',
        actionUrl: '/attendance',
      }, db);
    }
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

  /**
   * Finds today's live (non-deleted) attendance row for an employee.
   *
   * The [employeeId, date] unique key means a soft-deleted row still occupies
   * the slot. Reading through findUnique (as this service used to) surfaced that
   * hidden row as a real one — so once an admin deleted someone's record, the
   * employee was told "Already checked in today" and locked out for the rest of
   * the day. Callers must only ever see live rows; the upsert paths below clear
   * `deletedAt` so a revived slot becomes a real record again.
   */
  private async findLiveDay(employeeId: string, date: Date, db: PrismaClient) {
    return db.attendance.findFirst({ where: { employeeId, date, deletedAt: null } });
  }

  async checkIn(
    employeeId: string,
    workspaceId: string,
    db: PrismaClient,
    opts: { source?: string; isRemote?: boolean; latitude?: number; longitude?: number } = {},
  ): Promise<AttendanceRow> {
    const now = new Date();
    const tz = await getWorkspaceTimezone(workspaceId, db);
    const date = calendarDay(now, tz);

    const policy = await getActivePolicy(workspaceId, db);
    const [shift, holiday] = await Promise.all([
      getExpectedShift(employeeId, date, db, { start: policy?.standardCheckIn, end: policy?.standardCheckOut }),
      db.holiday.findFirst({ where: { workspaceId, date, deletedAt: null } }),
    ]);
    const source = normalizeSource(opts.source ?? 'WEB');

    // ── Enforce clock-in rules ──────────────────────────────────────────
    // Only allow check-ins from sources the policy permits (empty = allow all).
    if (policy && policy.allowedSources.length > 0 && !policy.allowedSources.includes(source)) {
      throw new Error(`Check-in from ${source} is not allowed by your attendance policy`);
    }
    // If the policy requires geofencing, coordinates must be supplied and within radius of the office.
    if (policy?.requireGeofence) {
      if (!isValidLatLng(opts.latitude, opts.longitude)) {
        throw new Error('A valid location is required to check in. Enable location access and try again.');
      }
      if (policy.officeLatitude !== null && policy.officeLongitude !== null && policy.geofenceRadiusM !== null) {
        const distance = haversineMeters(opts.latitude!, opts.longitude!, policy.officeLatitude, policy.officeLongitude);
        if (distance > policy.geofenceRadiusM) {
          throw new Error(`You're ${Math.round(distance)}m from the office — check-in requires being within ${policy.geofenceRadiusM}m.`);
        }
      }
    }

    const grace = policy?.graceLateMinutes ?? DEFAULT_GRACE_MINUTES;
    const nowMinutes = minutesOfDay(now, tz);
    const shiftStartMinutes = parseHHMM(shift.start);
    const shiftEndMinutes = parseHHMM(shift.end);
    const isOvernightShift = shiftStartMinutes > shiftEndMinutes;

    let diffMinutes = nowMinutes - shiftStartMinutes;
    if (isOvernightShift && nowMinutes < 720 && shiftStartMinutes >= 720) {
      // Shift started the previous evening (e.g. 21:00) and check-in occurred past midnight (e.g. 00:30)
      diffMinutes = (nowMinutes + 1440) - shiftStartMinutes;
    }
    const lateMinutes = Math.max(0, diffMinutes - grace);
    const isLate = lateMinutes > 0;
    const weekendDays = (policy?.weekendDays ?? DEFAULT_WEEKEND_DAYS).split(',');
    const isWeekend = weekendDays.includes(DAY_NAMES[date.getUTCDay()] ?? '');

    // The read and both writes run in one transaction so a double-click or a
    // retried request can't produce two CHECK_IN punch events for one punch.
    const attendance = await db.$transaction(async (tx) => {
      const existing = await tx.attendance.findFirst({ where: { employeeId, date, deletedAt: null } });
      if (existing?.checkIn) throw new Error('Already checked in today');

      const row = await tx.attendance.upsert({
        where: { employeeId_date: { employeeId, date } },
        update: {
          checkIn: now, status: isLate ? 'LATE' : 'PRESENT', isLate, lateMinutes, source,
          isWeekend, isHoliday: !!holiday, isRemote: opts.isRemote ?? false,
          // Revive the slot if a soft-deleted row was occupying it.
          deletedAt: null,
        },
        create: {
          workspaceId, employeeId, date, checkIn: now, status: isLate ? 'LATE' : 'PRESENT', isLate,
          lateMinutes, source, isWeekend, isHoliday: !!holiday, isRemote: opts.isRemote ?? false,
        },
        include: ATTENDANCE_INCLUDE,
      });

      await tx.punchEvent.create({
        data: {
          workspaceId, employeeId, punchType: 'CHECK_IN', punchTime: now, source,
          latitude: opts.latitude, longitude: opts.longitude, attendanceId: row.id,
        },
      });
      return row;
    });

    return toAttendanceRow(attendance);
  }

  async checkOut(employeeId: string, workspaceId: string, db: PrismaClient, opts: { latitude?: number; longitude?: number } = {}): Promise<AttendanceRow> {
    const now = new Date();
    const tz = await getWorkspaceTimezone(workspaceId, db);
    const today = calendarDay(now, tz);

    // A night-shift worker who clocked in at 22:00 checks out the *next*
    // calendar day. Looking only at today's row told them "Check in before
    // checking out" and stranded the open shift, so fall back to yesterday's
    // row when it has an unclosed check-in.
    let existing = await this.findLiveDay(employeeId, today, db);
    if (!existing?.checkIn || existing.checkOut) {
      // Check prior recent days (up to 3 days back for night shifts / weekend spans) for an unclosed shift
      for (let daysBack = 1; daysBack <= 3; daysBack++) {
        const priorDay = new Date(today.getTime() - daysBack * DAY_MS);
        const prior = await this.findLiveDay(employeeId, priorDay, db);
        if (prior?.checkIn && !prior.checkOut) {
          existing = prior;
          break;
        }
      }
    }

    if (!existing?.checkIn) throw new Error('Check in before checking out');
    if (existing.checkOut) throw new Error('Already checked out today');

    const policy = await getActivePolicy(workspaceId, db);
    const shift = await getExpectedShift(employeeId, existing.date, db, { start: policy?.standardCheckIn, end: policy?.standardCheckOut });
    const grace = policy?.graceEarlyLeaveMinutes ?? DEFAULT_GRACE_MINUTES;

    // Only meaningful for a same-day shift; leaving "early" is not a coherent
    // notion once the clock has wrapped past midnight into the next day.
    const isOvernight = now.getTime() - existing.checkIn.getTime() > 0 && today.getTime() !== existing.date.getTime();
    const earlyMinutes = isOvernight
      ? 0
      : Math.max(0, parseHHMM(shift.end) - grace - minutesOfDay(now, tz));
    const isEarly = earlyMinutes > 0;

    const metrics = recomputeMetrics(existing.checkIn, now, existing.breakMinutes, policy);

    const attendance = await db.$transaction(async (tx) => {
      const row = await tx.attendance.update({
        where: { id: existing!.id },
        data: {
          checkOut: now,
          ...metrics,
          isEarly,
          earlyMinutes,
          status: metrics.isHalfDay ? 'HALF_DAY' : existing!.status,
        },
        include: ATTENDANCE_INCLUDE,
      });
      await tx.punchEvent.create({
        data: {
          workspaceId, employeeId, punchType: 'CHECK_OUT', punchTime: now, source: existing!.source,
          latitude: opts.latitude, longitude: opts.longitude, attendanceId: row.id,
        },
      });
      return row;
    });

    return toAttendanceRow(attendance);
  }

  async startBreak(employeeId: string, workspaceId: string, db: PrismaClient): Promise<AttendanceRow> {
    const date = calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db));
    const existing = await this.findLiveDay(employeeId, date, db);
    if (!existing?.checkIn) throw new Error('Check in before starting a break');
    if (existing.checkOut) throw new Error('You have already checked out today');

    // Reject a second BREAK_START while one is still open — otherwise endBreak
    // measures only from the latest start and the earlier break is lost.
    if (await this.hasOpenBreak(existing.id, db)) throw new Error('You are already on a break');

    await db.punchEvent.create({
      data: { workspaceId, employeeId, punchType: 'BREAK_START', punchTime: new Date(), source: existing.source, attendanceId: existing.id },
    });
    const row = await db.attendance.findUniqueOrThrow({ where: { id: existing.id }, include: ATTENDANCE_INCLUDE });
    return toAttendanceRow(row);
  }

  async endBreak(employeeId: string, workspaceId: string, db: PrismaClient): Promise<AttendanceRow> {
    const date = calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db));
    const existing = await this.findLiveDay(employeeId, date, db);
    if (!existing) throw new Error('No attendance record for today');

    const now = new Date();
    const lastStart = await db.punchEvent.findFirst({
      where: { attendanceId: existing.id, punchType: 'BREAK_START' },
      orderBy: { punchTime: 'desc' },
    });
    if (!lastStart || !(await this.hasOpenBreak(existing.id, db))) throw new Error('You are not currently on a break');

    const minutes = Math.max(0, Math.round((now.getTime() - lastStart.punchTime.getTime()) / 60_000));
    const breakMinutes = existing.breakMinutes + minutes;

    // Break time is subtracted from worked hours, so ending a break after
    // check-out has to re-derive the totals — payroll reads them.
    const policy = await getActivePolicy(workspaceId, db);
    const metrics = recomputeMetrics(existing.checkIn, existing.checkOut, breakMinutes, policy);

    const attendance = await db.$transaction(async (tx) => {
      await tx.punchEvent.create({
        data: { workspaceId, employeeId, punchType: 'BREAK_END', punchTime: now, source: existing.source, attendanceId: existing.id },
      });
      return tx.attendance.update({
        where: { id: existing.id },
        data: {
          breakMinutes,
          ...(existing.checkOut ? metrics : {}),
        },
        include: ATTENDANCE_INCLUDE,
      });
    });

    return toAttendanceRow(attendance);
  }

  /** True when the latest break punch for this day is a START with no matching END. */
  private async hasOpenBreak(attendanceId: string, db: PrismaClient): Promise<boolean> {
    const last = await db.punchEvent.findFirst({
      where: { attendanceId, punchType: { in: ['BREAK_START', 'BREAK_END'] } },
      orderBy: { punchTime: 'desc' },
      select: { punchType: true },
    });
    return last?.punchType === 'BREAK_START';
  }

  /* ── Attendance policy (clock-in rules) ───────────────────────────── */

  /** Return the workspace's editable policy, creating a default row on first access. */
  async getPolicy(workspaceId: string, db: PrismaClient): Promise<AttendancePolicyRow> {
    const existing = await db.attendancePolicy.findFirst({ where: { workspaceId, deletedAt: null }, orderBy: { createdAt: 'asc' } });
    if (existing) return toPolicyRow(existing);
    const created = await db.attendancePolicy.create({
      data: { workspaceId, name: 'Default', allowedSources: SOURCE_VALUES },
    });
    return toPolicyRow(created);
  }

  async updatePolicy(input: UpdateAttendancePolicyInput, workspaceId: string, db: PrismaClient): Promise<AttendancePolicyRow> {
    const current = await this.getPolicy(workspaceId, db);

    const data: Prisma.AttendancePolicyUpdateInput = {};
    if (typeof input.name === 'string' && input.name.trim()) data.name = input.name.trim();
    if (input.description !== undefined) data.description = input.description;
    if (isHHMM(input.standardCheckIn)) data.standardCheckIn = input.standardCheckIn!;
    if (isHHMM(input.standardCheckOut)) data.standardCheckOut = input.standardCheckOut!;
    if (typeof input.flexibleTimings === 'boolean') data.flexibleTimings = input.flexibleTimings;
    if (isNonNegInt(input.graceLateMinutes)) data.graceLateMinutes = input.graceLateMinutes!;
    if (isNonNegInt(input.graceEarlyLeaveMinutes)) data.graceEarlyLeaveMinutes = input.graceEarlyLeaveMinutes!;
    if (isPosNum(input.fullDayHours)) data.fullDayHours = input.fullDayHours!;
    if (isNonNegNum(input.halfDayUnderHours)) data.halfDayUnderHours = input.halfDayUnderHours!;
    if (input.autoCheckoutAfterHours !== undefined) {
      data.autoCheckoutAfterHours = input.autoCheckoutAfterHours === null || Number.isNaN(Number(input.autoCheckoutAfterHours)) ? null : Number(input.autoCheckoutAfterHours);
    }
    if (input.accessWindowStart !== undefined) {
      data.accessWindowStart = input.accessWindowStart === null ? null : isHHMM(input.accessWindowStart) ? input.accessWindowStart : current.accessWindowStart;
    }
    if (input.accessWindowEnd !== undefined) {
      data.accessWindowEnd = input.accessWindowEnd === null ? null : isHHMM(input.accessWindowEnd) ? input.accessWindowEnd : current.accessWindowEnd;
    }
    if (input.autoAbsentHours !== undefined) {
      data.autoAbsentHours = input.autoAbsentHours === null || Number.isNaN(Number(input.autoAbsentHours)) ? null : Math.max(0, Number(input.autoAbsentHours));
    }
    if (typeof input.workingDays === 'string') {
      const days = input.workingDays.split(',').map((d) => d.trim().toLowerCase()).filter((d) => (DAY_NAMES as string[]).includes(d));
      if (days.length > 0) data.workingDays = days.join(',');
    }
    if (typeof input.allowWeekendWork === 'boolean') data.allowWeekendWork = input.allowWeekendWork;
    if (typeof input.allowHolidayWork === 'boolean') data.allowHolidayWork = input.allowHolidayWork;
    if (typeof input.remoteWorkAllowed === 'boolean') data.remoteWorkAllowed = input.remoteWorkAllowed;
    if (isNonNegInt(input.standardBreakMinutes)) data.standardBreakMinutes = input.standardBreakMinutes!;
    if (isPosNum(input.overtimeTriggerHours)) data.overtimeTriggerHours = input.overtimeTriggerHours!;
    if (isPosNum(input.overtimeMultiplier)) data.overtimeMultiplier = input.overtimeMultiplier!;
    if (Array.isArray(input.allowedSources)) {
      const sources = Array.from(new Set(input.allowedSources.map((s) => String(s).trim().toUpperCase()).filter((s) => (SOURCE_VALUES as string[]).includes(s)))) as AttendanceSource[];
      data.allowedSources = sources;
    }
    if (typeof input.requireGeofence === 'boolean') data.requireGeofence = input.requireGeofence;
    if (input.geofenceRadiusM !== undefined) {
      data.geofenceRadiusM = input.geofenceRadiusM === null || Number.isNaN(Number(input.geofenceRadiusM)) ? null : Math.max(0, Math.round(Number(input.geofenceRadiusM)));
    }
    if (input.officeLatitude !== undefined) {
      data.officeLatitude = input.officeLatitude === null || Number.isNaN(Number(input.officeLatitude)) ? null : Number(input.officeLatitude);
    }
    if (input.officeLongitude !== undefined) {
      data.officeLongitude = input.officeLongitude === null || Number.isNaN(Number(input.officeLongitude)) ? null : Number(input.officeLongitude);
    }
    if (typeof input.weekendDays === 'string') {
      const days = input.weekendDays.split(',').map((d) => d.trim().toLowerCase()).filter((d) => (DAY_NAMES as string[]).includes(d));
      data.weekendDays = days.join(',');
    }
    if (typeof input.lateNotifications === 'boolean') data.lateNotifications = input.lateNotifications;
    if (typeof input.overtimeAlerts === 'boolean') data.overtimeAlerts = input.overtimeAlerts;
    if (typeof input.autoCheckoutEnabled === 'boolean') data.autoCheckoutEnabled = input.autoCheckoutEnabled;
    if (input.autoCheckoutTime !== undefined) {
      data.autoCheckoutTime = input.autoCheckoutTime === null ? null : isHHMM(input.autoCheckoutTime) ? input.autoCheckoutTime : current.autoCheckoutTime;
    }

    const updated = await db.attendancePolicy.update({ where: { id: current.id }, data });
    return toPolicyRow(updated);
  }

  /** Today's live record for the signed-in employee — powers the punch widget.
   *  `onBreak` lets the UI show "End break" instead of "Start break" after a
   *  reload, which it otherwise has no way to know. */
  async getToday(
    employeeId: string,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<(AttendanceRow & { onBreak: boolean }) | null> {
    const date = calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db));
    const a = await db.attendance.findFirst({
      where: { employeeId, date, workspaceId, deletedAt: null },
      include: ATTENDANCE_INCLUDE,
    });
    if (!a) return null;
    return { ...toAttendanceRow(a), onBreak: await this.hasOpenBreak(a.id, db) };
  }
}

export const attendanceService = new AttendanceService();
