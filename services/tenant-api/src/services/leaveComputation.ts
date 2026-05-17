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
  db: PrismaClient,
  startDate: Date,
  endDate: Date,
): Promise<{ name: string; date: Date }[]> {
  const holidays = await db.publicHoliday.findMany({
    where: {
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
  });

  const rules = await (db as any).attendanceRules.findFirst();
  const workingDays: number[] = (rules?.workingDays as number[]) ?? [1, 2, 3, 4, 5];
  return holidays.filter((h: { date: Date }) => workingDays.includes(new Date(h.date).getUTCDay()));
}
