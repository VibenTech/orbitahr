/** A 24-hour clock time as "HH:mm" ("9:05" becomes "09:05"), or an error naming the field. */
export function parseClockTime(value: unknown, label: string): string {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(value ?? '').trim());
  if (!match) throw new Error(`${label} must be a 24-hour time, like 09:30`);
  return `${match[1]!.padStart(2, '0')}:${match[2]}`;
}

/** A shift's hours. Ending earlier than it starts means overnight; ending at the same minute means nothing. */
export function parseShiftHours(start: unknown, end: unknown, name = ''): { startTime: string; endTime: string } {
  const startTime = parseClockTime(start, `${name} Start time`.trim());
  const endTime = parseClockTime(end, `${name} End time`.trim());
  if (startTime === endTime) throw new Error(`${name || 'A shift'} must end at a different time than it starts`);
  return { startTime, endTime };
}
