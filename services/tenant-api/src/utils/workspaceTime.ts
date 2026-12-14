import type { Prisma, PrismaClient } from '@prisma/tenant-client';

const MINUTE_MS = 60_000;

/** The timezone this workspace keeps its clock in: its own setting, then the company default, then UTC. */
export async function getWorkspaceTimezone(workspaceId: string, db: PrismaClient | Prisma.TransactionClient): Promise<string> {
  const [workspace, config] = await Promise.all([
    db.workspace.findUnique({ where: { id: workspaceId }, select: { timezone: true } }),
    db.tenantConfig.findFirst({ select: { timezone: true } }),
  ]);
  for (const tz of [workspace?.timezone, config?.timezone]) {
    if (tz && isTimezone(tz)) return tz;
  }
  return 'UTC';
}

function isTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The wall clock in `tz` at `instant`, expressed as if it were UTC. */
function wallClock(instant: Date, tz: string): number {
  const parts: Record<string, number> = {};
  for (const { type, value } of new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(instant)) {
    if (type !== 'literal') parts[type] = Number(value);
  }
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
}

/** The calendar day in `tz`, as the UTC-midnight date that `@db.Date` columns store. */
export function calendarDay(instant: Date, tz: string): Date {
  const d = new Date(wallClock(instant, tz));
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Minutes past midnight in `tz` — the frame HH:mm shift times are written in. */
export function minutesOfDay(instant: Date, tz: string): number {
  const d = new Date(wallClock(instant, tz));
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** The instant at which clocks in `tz` read `minutes` past midnight on calendar day `day`. */
export function instantAt(day: Date, minutes: number, tz: string): Date {
  const wall = day.getTime() + minutes * MINUTE_MS;
  // Two passes: the first guess can sit on the other side of a clock change.
  let guess = wall;
  for (let i = 0; i < 2; i++) guess = wall - (wallClock(new Date(guess), tz) - guess);
  return new Date(guess);
}

/** "HH:mm" in `tz`. */
export function clockTime(instant: Date, tz: string): string {
  return new Date(wallClock(instant, tz)).toISOString().slice(11, 16);
}
