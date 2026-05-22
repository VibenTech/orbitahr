import type { PrismaClient } from '@prisma/tenant-client';

/** Full-day count using UTC calendar days so DST never skews the result. */
export function calculateDaysRequested(startDate: Date, endDate: Date, isHalfDay?: boolean): number {
  if (isHalfDay) {
    return 0.5;
  }

  const startUtc = Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate());
  const endUtc = Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
  const daysDiff = Math.round((endUtc - startUtc) / (1000 * 3600 * 24)) + 1;
  return daysDiff;
}

export type LeaveUnitValue = 'DAY' | 'HOUR';

export interface LeaveDurationInput {
  startDate: Date;
  endDate: Date;
  unit?: LeaveUnitValue;
  isHalfDay?: boolean;
  dayPortion?: number;
  hours?: number;
}

export interface LeaveDurationResult {
  ok: boolean;
  message?: string;
  daysRequested: number;
  unit: LeaveUnitValue;
  dayPortion: number | null;
  hours: number | null;
  isHalfDay: boolean;
  /** True for hourly or partial single-day leave (cannot span days or land on holidays). */
  isPartial: boolean;
}

const VALID_PORTIONS = [0.25, 0.5, 0.75];
const round2 = (n: number) => Math.round(n * 100) / 100;

function sameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

const fail = (message: string): LeaveDurationResult => ({
  ok: false, message, daysRequested: 0, unit: 'DAY', dayPortion: null, hours: null, isHalfDay: false, isPartial: false,
});

/**
 * Resolve the chargeable days and normalized sub-day fields for a leave request,
 * supporting full multi-day, quarter/half/three-quarter day portions, and hourly
 * leave (converted to a day fraction via `workingHoursPerDay`). Holidays are
 * excluded from full-day ranges and disallowed for partial/hourly leave.
 */
export function resolveLeaveDuration(
  input: LeaveDurationInput,
  opts: { workingHoursPerDay: number; publicHolidayCount: number },
): LeaveDurationResult {
  const { startDate, endDate } = input;
  if (endDate < startDate) return fail('End date must not be before start date');

  const unit: LeaveUnitValue = input.unit === 'HOUR' ? 'HOUR' : 'DAY';
  const single = sameCalendarDay(startDate, endDate);
  const wpd = opts.workingHoursPerDay > 0 ? opts.workingHoursPerDay : 8;

  if (unit === 'HOUR') {
    if (!single) return fail('Hourly leave must start and end on the same day');
    const hours = Number(input.hours);
    if (!hours || hours <= 0) return fail('Hours must be greater than 0');
    if (hours > wpd) return fail(`Hourly leave cannot exceed one working day (${wpd}h)`);
    if (opts.publicHolidayCount > 0) return fail('Leave cannot fall on a public holiday');
    const daysRequested = round2(hours / wpd);
    return { ok: true, daysRequested, unit: 'HOUR', dayPortion: daysRequested, hours: round2(hours), isHalfDay: false, isPartial: true };
  }

  const portion = input.isHalfDay ? 0.5 : input.dayPortion != null ? Number(input.dayPortion) : 1;

  if (portion < 1) {
    if (!single) return fail('Partial-day leave must start and end on the same day');
    if (!VALID_PORTIONS.includes(portion)) return fail('Day portion must be 0.25, 0.5, or 0.75');
    if (opts.publicHolidayCount > 0) return fail('Partial-day leave cannot fall on a public holiday');
    return { ok: true, daysRequested: portion, unit: 'DAY', dayPortion: portion, hours: null, isHalfDay: portion === 0.5, isPartial: true };
  }

  // Full days (single or multi-day) — exclude any public holidays in range.
  let daysRequested = calculateDaysRequested(startDate, endDate, false);
  if (opts.publicHolidayCount > 0) {
    const chargeable = daysRequested - opts.publicHolidayCount;
    if (chargeable < 1) return fail('No chargeable leave days remain after excluding public holidays in this range');
    daysRequested = chargeable;
  }
  return { ok: true, daysRequested, unit: 'DAY', dayPortion: null, hours: null, isHalfDay: false, isPartial: false };
}

/** Holidays in range that fall on configured working days (weekend-only holidays excluded). */
export async function getPublicHolidaysInRange(
  startDate: Date,
  endDate: Date,
  db: PrismaClient,
): Promise<{ name: string; date: Date }[]> {
  // A holiday overlaps the range when its startDate <= rangeEnd AND its endDate >= rangeStart
  const holidays = await (db as any).publicHoliday.findMany({
    where: {
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
  });

  const rules = await (db as any).attendanceRules.findFirst();
  const workingDays: number[] = (rules?.workingDays as number[]) ?? [1, 2, 3, 4, 5];

  // Expand each multi-day holiday into individual days within the requested range
  const result: { name: string; date: Date }[] = [];
  for (const h of holidays as { name: string; startDate: Date; endDate: Date }[]) {
    const hStart = new Date(Math.max(new Date(h.startDate).getTime(), startDate.getTime()));
    const hEnd = new Date(Math.min(new Date(h.endDate).getTime(), endDate.getTime()));
    const cursor = new Date(hStart);
    while (cursor <= hEnd) {
      if (workingDays.includes(cursor.getUTCDay())) {
        result.push({ name: h.name, date: new Date(cursor) });
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }
  return result;
}
