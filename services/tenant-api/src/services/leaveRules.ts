import type { Prisma, PrismaClient, LeavePolicy, EmploymentType, LeaveStatus } from '@prisma/tenant-client';
import { calendarDay, getWorkspaceTimezone } from '../utils/workspaceTime';

/* ────────────────────────────────────────────────────────────────────
   Leave rules engine — the single place LeavePolicy stops being a
   display-only rule card and becomes enforcement.

   Two concerns live here:
   1. Calendar maths — how many days a date range actually costs, given
      the workspace's working week (AttendancePolicy → TenantConfig →
      Mon-Fri) and its Holiday calendar.
   2. Policy gating — waiting period, advance notice, per-request cap,
      concurrency cap, eligibility audience and supporting-document
      requirement, evaluated at submission time.

   Policy resolution follows the precedence estimateAllocation already
   used: the workspace-specific row wins, else the tenant-wide default
   (workspaceId: null), else no policy at all.
──────────────────────────────────────────────────────────────────── */

const DAY_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const DEFAULT_WORKING_DAYS = 'mon,tue,wed,thu,fri';
const MS_PER_DAY = 86_400_000;

/** Statuses that still hold (or have already consumed) an employee's days. */
export const LIVE_LEAVE_STATUSES: LeaveStatus[] = ['PENDING', 'PENDING_MANAGER', 'PENDING_HR', 'APPROVED'];

export function startOfUtcDay(input: Date | string): Date {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) throw new Error('Invalid date');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function utcDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Whole months from `from` to `to`, not rounded up — 5 months + 29 days is still 5. */
function monthsBetween(from: Date, to: Date): number {
  if (to.getUTCFullYear() > from.getUTCFullYear() && to > from && to.getUTCFullYear() > new Date().getUTCFullYear()) {
    // handled below via explicit currentYear check; kept for clarity of intent
  }
  if (to.getUTCFullYear() > new Date().getUTCFullYear()) return 0;
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
  if (to.getUTCDate() < from.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

/**
 * The active policy for a leave type in this workspace, or null.
 * Workspace-specific row beats the tenant-wide default; rows outside
 * their effective window are ignored.
 */
export async function resolveLeavePolicy(
  leaveTypeId: string,
  workspaceId: string,
  db: PrismaClient | Prisma.TransactionClient,
  asOf: Date = new Date(),
): Promise<LeavePolicy | null> {
  const candidates = await db.leavePolicy.findMany({
    where: {
      leaveTypeId,
      isActive: true,
      deletedAt: null,
      OR: [{ workspaceId }, { workspaceId: null }],
      effectiveFrom: { lte: asOf },
      AND: [{ OR: [{ effectiveTo: null }, { effectiveTo: { gte: asOf } }] }],
    },
  });
  return candidates.find((p) => p.workspaceId === workspaceId) ?? candidates.find((p) => p.workspaceId === null) ?? null;
}

/**
 * A leave type only caps against a balance if a policy grants a standing
 * entitlement. ON_REQUEST (unpaid, case-by-case) and unconfigured types
 * have no pool to run down, so approving them must not be balance-gated.
 */
export function isBalanceTracked(policy: LeavePolicy | null): boolean {
  return !!policy && policy.accrualBasis !== 'ON_REQUEST';
}

/** Allocated-days estimate for a balance that has never been touched — accrual-to-date if a policy exists. */
export function estimateAllocation(policy: LeavePolicy | null, year: number): number {
  if (!policy) return 0;
  if (policy.accrualBasis === 'UPFRONT') return policy.maxBalance ? Number(policy.maxBalance) : 0;
  if (policy.accrualBasis === 'MONTHLY' && policy.accrualRate) {
    const now = new Date();
    const monthsElapsed = now.getFullYear() === year ? now.getMonth() + 1 : 12;
    return Math.round(Number(policy.accrualRate) * monthsElapsed * 100) / 100;
  }
  return 0;
}

/** Working-week for the workspace: AttendancePolicy → TenantConfig → Mon-Fri. */
export async function resolveWorkingDays(workspaceId: string, db: PrismaClient | Prisma.TransactionClient): Promise<Set<string>> {
  const policy = await db.attendancePolicy.findFirst({
    where: { workspaceId, isActive: true },
    select: { workingDays: true },
  });
  const config = policy ? null : await db.tenantConfig.findFirst({ select: { workingDays: true } });
  const raw = policy?.workingDays || config?.workingDays || DEFAULT_WORKING_DAYS;

  const days = raw
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter((d) => (DAY_NAMES as readonly string[]).includes(d));
  return new Set(days.length > 0 ? days : DEFAULT_WORKING_DAYS.split(','));
}

/**
 * The chargeable day count for a range: calendar days minus non-working
 * days minus holidays. A Fri→Mon request costs 2 days, not 4.
 * `halfDay` shaves half a day off the total (a half-day on a single date).
 */
export async function countLeaveDays(
  start: Date,
  end: Date,
  halfDay: boolean,
  workspaceId: string,
  db: PrismaClient | Prisma.TransactionClient,
): Promise<number> {
  const [workingDays, holidays] = await Promise.all([
    resolveWorkingDays(workspaceId, db),
    db.holiday.findMany({
      where: {
        workspaceId,
        deletedAt: null,
        date: { gte: startOfUtcDay(start), lte: new Date(startOfUtcDay(end).getTime() + MS_PER_DAY - 1) },
      },
      select: { date: true },
    }),
  ]);
  const holidayKeys = new Set(holidays.map((h) => utcDateKey(startOfUtcDay(h.date))));

  let total = 0;
  for (let t = start.getTime(); t <= end.getTime(); t += MS_PER_DAY) {
    const day = new Date(t);
    const name = DAY_NAMES[day.getUTCDay()] ?? '';
    if (!workingDays.has(name)) continue;
    if (holidayKeys.has(utcDateKey(day))) continue;
    total += 1;
  }

  if (total === 0) {
    throw new Error('This range contains no working days — it falls entirely on weekends or holidays');
  }
  if (halfDay && total > 1) {
    throw new Error('Half-day leave can only be requested for single-day periods. For multi-day leave with a partial day, please submit separate requests.');
  }
  return halfDay ? 0.5 : total;
}

export interface LeaveRuleEmployee {
  id: string;
  startDate: Date;
  employmentType: EmploymentType;
  departmentId: string | null;
}

export interface LeaveRuleRequest {
  leaveTypeId: string;
  leaveTypeName: string;
  startDate: Date;
  endDate: Date;
  days: number;
  documentUrl?: string | null;
  /** Set when re-validating an edit, so the request doesn't collide with itself. */
  excludeRequestId?: string;
}

/**
 * Enforces every LeavePolicy rule the UI advertises. Throws with a
 * user-facing message on the first violation; returns cleanly when the
 * request is allowed (or when no policy is configured for the type).
 */
export async function assertLeavePolicy(
  policy: LeavePolicy | null,
  employee: LeaveRuleEmployee,
  request: LeaveRuleRequest,
  workspaceId: string,
  db: PrismaClient | Prisma.TransactionClient,
): Promise<void> {
  if (!policy) return;

  const today = calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db));
  const hiredOn = startOfUtcDay(employee.startDate);

  // ─── Eligibility audience ───
  if (!policy.appliesToAll) {
    if (policy.employmentTypes.length > 0 && !policy.employmentTypes.includes(employee.employmentType)) {
      throw new Error(`${request.leaveTypeName} is not available to ${employee.employmentType.replace(/_/g, ' ').toLowerCase()} employees`);
    }
    if (policy.departmentIds.length > 0 && (!employee.departmentId || !policy.departmentIds.includes(employee.departmentId))) {
      throw new Error(`${request.leaveTypeName} is not available to your department`);
    }
  }

  // ─── Tenure: waiting period and minimum tenure both measured at the leave's start date ───
  const tenureAtLeaveStart = monthsBetween(hiredOn, request.startDate);
  const requiredMonths = Math.max(policy.waitingPeriodMonths, policy.minTenureMonths);
  if (requiredMonths > 0 && tenureAtLeaveStart < requiredMonths) {
    throw new Error(
      `${request.leaveTypeName} becomes available after ${requiredMonths} month(s) of service — you will have ${tenureAtLeaveStart} month(s) on the requested start date`,
    );
  }

  // ─── Advance notice ───
  if (policy.advanceNoticeDays && policy.advanceNoticeDays > 0) {
    const noticeGiven = Math.round((request.startDate.getTime() - today.getTime()) / MS_PER_DAY);
    if (noticeGiven < policy.advanceNoticeDays) {
      throw new Error(`${request.leaveTypeName} must be requested at least ${policy.advanceNoticeDays} day(s) in advance`);
    }
  }

  // ─── Per-request cap ───
  if (policy.maxDaysPerRequest && request.days > Number(policy.maxDaysPerRequest)) {
    throw new Error(`${request.leaveTypeName} allows at most ${Number(policy.maxDaysPerRequest)} day(s) per request`);
  }

  // ─── Supporting document ───
  if (
    policy.documentRequiredAfterDays &&
    request.days >= policy.documentRequiredAfterDays &&
    !request.documentUrl?.trim()
  ) {
    throw new Error(
      `${request.leaveTypeName} of ${policy.documentRequiredAfterDays} day(s) or more requires a supporting document`,
    );
  }

  // ─── Concurrency cap: how many other people are already off on this type over the range ───
  if (policy.maxConcurrentOnLeave && policy.maxConcurrentOnLeave > 0) {
    const overlapping = await db.leaveRequest.findMany({
      where: {
        workspaceId,
        leaveTypeId: request.leaveTypeId,
        deletedAt: null,
        status: { in: LIVE_LEAVE_STATUSES },
        employeeId: { not: employee.id },
        ...(request.excludeRequestId ? { id: { not: request.excludeRequestId } } : {}),
        startDate: { lte: request.endDate },
        endDate: { gte: request.startDate },
      },
      select: { employeeId: true },
      distinct: ['employeeId'],
    });
    if (overlapping.length >= policy.maxConcurrentOnLeave) {
      throw new Error(
        `${request.leaveTypeName} is capped at ${policy.maxConcurrentOnLeave} employee(s) on leave at once — ${overlapping.length} already booked over these dates`,
      );
    }
  }
}

/** Rejects a second request covering dates the employee has already booked. */
export async function assertNoOverlap(
  employeeId: string,
  startDate: Date,
  endDate: Date,
  workspaceId: string,
  db: PrismaClient | Prisma.TransactionClient,
  excludeRequestId?: string,
): Promise<void> {
  const clash = await db.leaveRequest.findFirst({
    where: {
      workspaceId,
      employeeId,
      deletedAt: null,
      status: { in: LIVE_LEAVE_STATUSES },
      ...(excludeRequestId ? { id: { not: excludeRequestId } } : {}),
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
    select: { startDate: true, endDate: true },
  });
  if (clash) {
    throw new Error(
      `You already have leave booked from ${utcDateKey(clash.startDate)} to ${utcDateKey(clash.endDate)} — cancel it first to change these dates`,
    );
  }
}
