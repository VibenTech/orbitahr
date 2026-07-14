import { describe, it, expect } from 'bun:test';
import { planCompensationTransition } from '../utils/compensationPeriod';

/* The DB enforces:
     CHECK (effectiveTo IS NULL OR effectiveTo > effectiveFrom)   [compensation_period]
     partial UNIQUE (employeeId) WHERE effectiveTo IS NULL

   Closing the open row at the new start date is therefore only legal when the
   new start is strictly later. These tests pin the three cases so a same-day
   change can never regress into a raw Postgres 500. */

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const open = (from: string) => ({ id: 'comp_1', effectiveFrom: d(from) });

describe('planCompensationTransition', () => {
  it('creates when the employee has no compensation yet', () => {
    expect(planCompensationTransition(null, d('2026-01-01'))).toEqual({ action: 'create' });
  });

  it('supersedes when the new record starts later', () => {
    expect(planCompensationTransition(open('2026-01-01'), d('2026-06-01'))).toEqual({
      action: 'supersede',
      closeId: 'comp_1',
    });
  });

  it('replaces in place when the new record starts the same day', () => {
    // A zero-length period is not representable (effectiveTo must be strictly
    // greater than effectiveFrom), and two rows opening the same day is not a
    // history anyone can read.
    expect(planCompensationTransition(open('2026-06-01'), d('2026-06-01'))).toEqual({
      action: 'replace',
      replaceId: 'comp_1',
    });
  });

  it('treats same-day as same-day regardless of time of day', () => {
    // effectiveFrom is a DATE column, so 09:00 and 17:00 are the same record.
    const openRow = { id: 'comp_1', effectiveFrom: new Date('2026-06-01T09:00:00.000Z') };
    expect(planCompensationTransition(openRow, new Date('2026-06-01T17:30:00.000Z'))).toEqual({
      action: 'replace',
      replaceId: 'comp_1',
    });
  });

  it('refuses to back-date before the active record', () => {
    expect(() => planCompensationTransition(open('2026-06-01'), d('2026-03-01'))).toThrow(
      /cannot be before the current compensation start date/,
    );
  });

  it('names the blocking date so the caller can act on the error', () => {
    expect(() => planCompensationTransition(open('2026-06-01'), d('2026-03-01'))).toThrow(/2026-06-01/);
  });
});
