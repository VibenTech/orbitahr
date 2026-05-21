// TST-002 — Leave approval stage helpers / policy wiring
import { describe, it, expect, mock } from 'bun:test';
import type { LeaveApprovalPolicy } from '../services/leaveApprovalFlow';
import {
  fetchLeaveApprovalPolicy,
  getApprovalStages,
  getNextRequiredApproverRole,
  canApproveAtLevel,
  canRejectAtLevel,
  getNextApprovalStatus,
} from '../services/leaveApprovalFlow';

const fullChain: LeaveApprovalPolicy = {
  requireManagerLeaveApproval: true,
  requireHrLeaveApproval: true,
  requireAdminLeaveApproval: true,
};

const managerOnly: LeaveApprovalPolicy = {
  requireManagerLeaveApproval: true,
  requireHrLeaveApproval: false,
  requireAdminLeaveApproval: false,
};

describe('leaveApprovalFlow.getApprovalStages', () => {
  it('includes MANAGER only when employee has manager and flag is true', () => {
    expect(getApprovalStages(true, fullChain)).toEqual(['MANAGER', 'HR', 'ADMIN']);
    expect(getApprovalStages(false, fullChain)).toEqual(['HR', 'ADMIN']);
  });

  it('omits stages when respective flags are false', () => {
    expect(getApprovalStages(true, managerOnly)).toEqual(['MANAGER']);
    const hrAdmin: LeaveApprovalPolicy = {
      requireManagerLeaveApproval: false,
      requireHrLeaveApproval: true,
      requireAdminLeaveApproval: true,
    };
    expect(getApprovalStages(true, hrAdmin)).toEqual(['HR', 'ADMIN']);
  });
});

describe('leaveApprovalFlow.getNextRequiredApproverRole', () => {
  it('from PENDING returns first stage', () => {
    expect(getNextRequiredApproverRole('PENDING', true, fullChain)).toBe('MANAGER');
    expect(getNextRequiredApproverRole('PENDING', false, fullChain)).toBe('HR');
  });

  it('returns null for terminal or non-approval workflow statuses', () => {
    expect(getNextRequiredApproverRole('APPROVED', true, fullChain)).toBe(null);
    expect(getNextRequiredApproverRole('REJECTED', true, fullChain)).toBe(null);
    expect(getNextRequiredApproverRole('CANCELLED', true, fullChain)).toBe(null);
  });

  it('after MANAGER_APPROVED returns HR when HR is required', () => {
    expect(getNextRequiredApproverRole('MANAGER_APPROVED', true, fullChain)).toBe('HR');
  });

  it('after MANAGER_APPROVED skips to ADMIN when HR not in chain', () => {
    const mThenAdmin: LeaveApprovalPolicy = {
      requireManagerLeaveApproval: true,
      requireHrLeaveApproval: false,
      requireAdminLeaveApproval: true,
    };
    expect(getNextRequiredApproverRole('MANAGER_APPROVED', true, mThenAdmin)).toBe('ADMIN');
  });

  it('after HR_APPROVED returns ADMIN when required', () => {
    expect(getNextRequiredApproverRole('HR_APPROVED', true, fullChain)).toBe('ADMIN');
  });

  it('after HR_APPROVED returns null when admin not required', () => {
    const noAdmin: LeaveApprovalPolicy = {
      requireManagerLeaveApproval: true,
      requireHrLeaveApproval: true,
      requireAdminLeaveApproval: false,
    };
    expect(getNextRequiredApproverRole('HR_APPROVED', true, noAdmin)).toBe(null);
  });
});

describe('leaveApprovalFlow.canApproveAtLevel', () => {
  it('allows only the next role in sequence', () => {
    expect(canApproveAtLevel('PENDING', 'MANAGER', true, fullChain)).toBe(true);
    expect(canApproveAtLevel('PENDING', 'HR', true, fullChain)).toBe(false);
  });

  it('allows HR to approve when manager stage is skipped (no manager)', () => {
    expect(canApproveAtLevel('PENDING', 'HR', false, fullChain)).toBe(true);
    expect(canApproveAtLevel('PENDING', 'MANAGER', false, fullChain)).toBe(false);
  });

  it('when stages empty allows only ADMIN approve', () => {
    const noStages: LeaveApprovalPolicy = {
      requireManagerLeaveApproval: false,
      requireHrLeaveApproval: false,
      requireAdminLeaveApproval: false,
    };
    expect(canApproveAtLevel('PENDING', 'ADMIN', false, noStages)).toBe(true);
    expect(canApproveAtLevel('PENDING', 'HR', false, noStages)).toBe(false);
  });
});

describe('leaveApprovalFlow.canRejectAtLevel', () => {
  it('mirrors approve: only current-stage role can reject', () => {
    expect(canRejectAtLevel('PENDING', 'MANAGER', true, fullChain)).toBe(true);
    expect(canRejectAtLevel('PENDING', 'HR', true, fullChain)).toBe(false);
  });
});

describe('leaveApprovalFlow.getNextApprovalStatus', () => {
  it('advances MANAGER→MANAGER_APPROVED when not final', () => {
    expect(getNextApprovalStatus('PENDING', 'MANAGER', true, fullChain)).toBe('MANAGER_APPROVED');
  });

  it('advances MANAGER_APPROVED→HR_APPROVED after manager stage', () => {
    expect(getNextApprovalStatus('MANAGER_APPROVED', 'HR', true, fullChain)).toBe('HR_APPROVED');
  });

  it('when approver is final stage returns APPROVED', () => {
    const oneStep: LeaveApprovalPolicy = {
      requireManagerLeaveApproval: true,
      requireHrLeaveApproval: false,
      requireAdminLeaveApproval: false,
    };
    expect(getNextApprovalStatus('PENDING', 'MANAGER', true, oneStep)).toBe('APPROVED');
  });

  it('when no stages returns APPROVED for any approve path', () => {
    const noStages: LeaveApprovalPolicy = {
      requireManagerLeaveApproval: false,
      requireHrLeaveApproval: false,
      requireAdminLeaveApproval: false,
    };
    expect(getNextApprovalStatus('PENDING', 'ADMIN', false, noStages)).toBe('APPROVED');
  });

  it('returns currentStatus when approverRole not in stages', () => {
    expect(getNextApprovalStatus('PENDING', 'EMPLOYEE', true, fullChain)).toBe('PENDING');
  });
});

describe('leaveApprovalFlow.fetchLeaveApprovalPolicy', () => {
  it('reads flags from attendanceRules with defaults true/true/false', async () => {
    const db = {
      attendanceRules: {
        findFirst: mock(async () => ({
          requireManagerLeaveApproval: false,
          requireHrLeaveApproval: false,
          requireAdminLeaveApproval: true,
        })),
      },
    } as any;
    await expect(fetchLeaveApprovalPolicy(db)).resolves.toEqual({
      requireManagerLeaveApproval: false,
      requireHrLeaveApproval: false,
      requireAdminLeaveApproval: true,
    });
  });

  it('defaults when no attendanceRules row exists', async () => {
    const db = {
      attendanceRules: { findFirst: mock(async () => null) },
    } as any;
    await expect(fetchLeaveApprovalPolicy(db)).resolves.toEqual({
      requireManagerLeaveApproval: true,
      requireHrLeaveApproval: true,
      requireAdminLeaveApproval: false,
    });
  });
});
