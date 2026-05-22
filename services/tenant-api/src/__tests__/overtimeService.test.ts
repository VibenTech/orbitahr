import { describe, expect, it } from 'bun:test';
import {
  startOfCalendarDay,
  startOfUtcDay,
  endOfCalendarDayExclusive,
} from '../services/overtimeService';

describe('overtimeService', () => {
  it('startOfCalendarDay uses local midnight', () => {
    const d = startOfCalendarDay('2026-05-20T18:30:00');
    expect(d.getHours()).toBe(0);
    expect(d.getMinutes()).toBe(0);
    expect(d.getDate()).toBe(20);
  });

  it('endOfCalendarDayExclusive is next local midnight', () => {
    const start = startOfCalendarDay('2026-05-20');
    const end = endOfCalendarDayExclusive(start);
    expect(end.getTime() - start.getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it('startOfUtcDay normalizes to UTC midnight', () => {
    const d = startOfUtcDay('2026-05-20T18:30:00.000Z');
    expect(d.toISOString()).toBe('2026-05-20T00:00:00.000Z');
  });
});
