import { describe, it, expect, mock } from 'bun:test';
import { calculateDaysRequested } from '../services/leaveComputation';
import {
  canApproveAtLevel,
  fetchLeaveApprovalPolicy,
  getNextApprovalStatus,
} from '../services/leaveApprovalFlow';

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
