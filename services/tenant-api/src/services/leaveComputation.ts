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
