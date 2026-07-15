// Date-only helpers — for calendar dates that carry no time-of-day
// (birthdays, start/end dates, due dates, etc.).
//
// These values are stored server-side as Postgres `@db.Date` and serialized as
// UTC-midnight ISO strings (e.g. "2026-07-10T00:00:00.000Z"). Running such a
// value through `new Date(iso).toLocaleDateString()` renders it in the
// browser's timezone, so anyone behind UTC sees the PREVIOUS day — and picking
// a day with `Date.toISOString()` shifts it the other way for anyone ahead of
// UTC. Both produce the classic "I picked the 10th but it saved the 9th" bug.
//
// The fix: never involve the timezone. Read only the calendar Y-M-D and build a
// LOCAL date from those parts, and serialize back from local parts. A date the
// user picks round-trips to the exact same calendar day in every timezone.
import { format } from "date-fns";

/** Parse an ISO or `YYYY-MM-DD` value into a LOCAL Date at midnight of that
 *  calendar day, ignoring any time/zone. Returns undefined for empty/invalid. */
export function parseDateOnly(value: string | Date | null | undefined): Date | undefined {
  if (!value) return undefined;
  const s = typeof value === "string" ? value : value.toISOString();
  const m = s.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Serialize a Date to `YYYY-MM-DD` using its LOCAL calendar parts — so the
 *  day the user clicked in the picker is the day that gets sent to the API. */
export function toDateOnlyString(d: Date | null | undefined): string | undefined {
  if (!d || Number.isNaN(d.getTime())) return undefined;
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

/** Format a date-only value for display without any timezone shift.
 *  Returns "" when the value is empty/invalid. */
export function formatDateOnly(
  value: string | Date | null | undefined,
  fmt = "MMM d, yyyy",
): string {
  const d = parseDateOnly(value);
  return d ? format(d, fmt) : "";
}
