import { describe, it, expect, mock } from 'bun:test';
import { calculateDaysRequested, resolveLeaveDuration } from '../services/leaveComputation';
import {
  canApproveAtLevel,
  fetchLeaveApprovalPolicy,
  getNextApprovalStatus,
} from '../services/leaveApprovalFlow';

describe('leaveComputation.resolveLeaveDuration', () => {
  const day = (s: string) => new Date(`${s}T00:00:00Z`);
  const opts = { workingHoursPerDay: 8, publicHolidayCount: 0 };

  it('counts full multi-day inclusive', () => {
    const r = resolveLeaveDuration({ startDate: day('2025-06-02'), endDate: day('2025-06-04') }, opts);
    expect(r.ok).toBe(true);
    expect(r.daysRequested).toBe(3);
    expect(r.unit).toBe('DAY');
    expect(r.isPartial).toBe(false);
  });

  it('excludes public holidays from a full-day range', () => {
    const r = resolveLeaveDuration({ startDate: day('2025-06-02'), endDate: day('2025-06-04') }, { ...opts, publicHolidayCount: 1 });
    expect(r.ok).toBe(true);
    expect(r.daysRequested).toBe(2);
  });

  it('half-day portion charges 0.5 and flags isHalfDay', () => {
    const r = resolveLeaveDuration({ startDate: day('2025-06-02'), endDate: day('2025-06-02'), dayPortion: 0.5 }, opts);
    expect(r.ok).toBe(true);
    expect(r.daysRequested).toBe(0.5);
    expect(r.isHalfDay).toBe(true);
    expect(r.dayPortion).toBe(0.5);
  });

  it('quarter-day portion charges 0.25', () => {
    const r = resolveLeaveDuration({ startDate: day('2025-06-02'), endDate: day('2025-06-02'), dayPortion: 0.25 }, opts);
    expect(r.ok).toBe(true);
    expect(r.daysRequested).toBe(0.25);
    expect(r.isHalfDay).toBe(false);
  });

  it('rejects a partial day spanning multiple days', () => {
    const r = resolveLeaveDuration({ startDate: day('2025-06-02'), endDate: day('2025-06-03'), dayPortion: 0.5 }, opts);
    expect(r.ok).toBe(false);
  });

  it('rejects a partial day on a public holiday', () => {
    const r = resolveLeaveDuration({ startDate: day('2025-06-02'), endDate: day('2025-06-02'), dayPortion: 0.5 }, { ...opts, publicHolidayCount: 1 });
    expect(r.ok).toBe(false);
  });

  it('converts hourly leave to a day fraction', () => {
    const r = resolveLeaveDuration({ startDate: day('2025-06-02'), endDate: day('2025-06-02'), unit: 'HOUR', hours: 2 }, opts);
    expect(r.ok).toBe(true);
    expect(r.daysRequested).toBe(0.25); // 2 / 8
    expect(r.unit).toBe('HOUR');
    expect(r.hours).toBe(2);
  });

  it('rejects hourly leave exceeding one working day', () => {
    const r = resolveLeaveDuration({ startDate: day('2025-06-02'), endDate: day('2025-06-02'), unit: 'HOUR', hours: 10 }, opts);
    expect(r.ok).toBe(false);
  });

  it('rejects an invalid portion', () => {
    const r = resolveLeaveDuration({ startDate: day('2025-06-02'), endDate: day('2025-06-02'), dayPortion: 0.4 }, opts);
    expect(r.ok).toBe(false);
  });
});

describe('leaveComputation.calculateDaysRequested', () => {
  it('returns 0.5 for half-day', () => {
    const a = new Date('2025-06-10T12:00:00Z');
    const b = new Date('2025-06-11T12:00:00Z');
    expect(calculateDaysRequested(a, b, true)).toBe(0.5);
  });

  it('counts inclusive calendar days in UTC (DST-safe)', () => {
    const start = new Date('2025-03-09T00:00:00Z');
    const end = new Date('2025-03-11T00:00:00Z');
    expect(calculateDaysRequested(start, end)).toBe(3);
  });
});

describe('leaveApprovalFlow', () => {
  it('fetchLeaveApprovalPolicy uses attendance rules defaults', async () => {
    const db: any = {
      attendanceRules: {
        findFirst: mock(async () => ({
          requireManagerLeaveApproval: false,
          requireHrLeaveApproval: true,
          requireAdminLeaveApproval: false,
        })),
      },
    };
    const p = await fetchLeaveApprovalPolicy(db);
    expect(p.requireManagerLeaveApproval).toBe(false);
    expect(p.requireHrLeaveApproval).toBe(true);
  });

  it('manager can approve PENDING when manager stage is required and employee has manager', () => {
    const policy = {
      requireManagerLeaveApproval: true,
      requireHrLeaveApproval: true,
      requireAdminLeaveApproval: false,
    };
    expect(canApproveAtLevel('PENDING', 'MANAGER', true, policy)).toBe(true);
    expect(canApproveAtLevel('PENDING', 'HR', true, policy)).toBe(false);
  });

  it('getNextApprovalStatus: MANAGER first step → MANAGER_APPROVED', () => {
    const policy = {
      requireManagerLeaveApproval: true,
      requireHrLeaveApproval: true,
      requireAdminLeaveApproval: false,
    };
    expect(getNextApprovalStatus('PENDING', 'MANAGER', true, policy)).toBe('MANAGER_APPROVED');
  });
});
