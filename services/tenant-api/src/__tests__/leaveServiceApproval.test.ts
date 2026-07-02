// TST-005 — LeaveService approval/rejection/cancellation integration tests
import { describe, it, expect, mock } from 'bun:test';
import { LeaveService } from '../services/leaveService';

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeLeaveRequest(overrides: Record<string, any> = {}) {
  return {
    id: 'lr-1',
    userId: 'emp-1',
    leaveTypeId: 'lt-1',
    status: 'PENDING',
    startDate: new Date('2025-06-01'),
    endDate: new Date('2025-06-03'),
    isHalfDay: false,
    daysRequested: 3,
    reason: 'Vacation',
    user: {
      id: 'emp-1',
      firstName: 'Alice',
      lastName: 'Smith',
      email: 'alice@example.com',
      role: 'EMPLOYEE',
      managerId: 'mgr-1',
    },
    leaveType: { id: 'lt-1', name: 'Annual Leave' },
    managerApprover: null,
    hrApprover: null,
    adminApprover: null,
    ...overrides,
  };
}

function makeBalance(overrides: Record<string, any> = {}) {
  return {
    id: 'bal-1',
    userId: 'emp-1',
    leaveTypeId: 'lt-1',
    year: new Date().getFullYear(),
    totalDays: 20,
    usedDays: 5,
    remainingDays: 15,
    ...overrides,
  };
}

function makeApprovalPolicy() {
  return {
    requiresManagerApproval: false,
    requiresHrApproval: false,
  };
}

function makeDb(overrides: Record<string, any> = {}) {
  const base: Record<string, any> = {
    leaveRequest: {
      findFirst: mock(async () => makeLeaveRequest()),
      findUnique: mock(async () => makeLeaveRequest()),
      update: mock(async ({ data }: any) => ({ ...makeLeaveRequest(), ...data })),
      updateMany: mock(async () => ({ count: 1 })),
      findMany: mock(async () => [makeLeaveRequest()]),
      count: mock(async () => 1),
    },
    employeeLeaveBalance: {
      findUnique: mock(async () => makeBalance()),
      update: mock(async ({ data }: any) => ({ ...makeBalance(), ...data })),
      updateMany: mock(async () => ({ count: 1 })),
      createMany: mock(async () => ({ count: 0 })),
    },
    leaveType: {
      findFirst: mock(async () => ({ id: 'lt-1', name: 'Annual Leave', maxDaysPerYear: 20 })),
      findMany: mock(async () => []),
    },
    publicHoliday: {
      findMany: mock(async () => []),
    },
    leaveApprovalPolicy: {
      findFirst: mock(async () => makeApprovalPolicy()),
    },
    leaveApprovalDelegation: {
      findFirst: mock(async () => null), // no active delegation by default
    },
    user: {
      findFirst: mock(async () => makeLeaveRequest().user),
      findUnique: mock(async () => makeLeaveRequest().user),
    },
    attendanceRules: {
      findFirst: mock(async () => null), // null → default approval policy (no manager/HR required)
    },
    notification: {
      create: mock(async (d: any) => d),
    },
  };

  base.$transaction = mock(async (fn: (tx: unknown) => Promise<unknown>) => fn(base));

  return { ...base, ...overrides } as any;
}

const service = new LeaveService();

// ── updateLeaveRequest — success while PENDING ─────────────────────────────────

describe('LeaveService.updateLeaveRequest — success', () => {
  it('returns success when update is applied to a PENDING request', async () => {
    const db = makeDb({
      leaveRequest: {
        ...makeDb().leaveRequest,
        // The existing-leave lookup queries by id; the overlap check uses
        // `id: { not }` and must return null so there's no false conflict.
        findFirst: mock(async (args: any) =>
          args?.where?.id?.not ? null : makeLeaveRequest({ status: 'PENDING' }),
        ),
        update: mock(async ({ data }: any) => ({ ...makeLeaveRequest(), ...data })),
      },
    });
    const result = await service.updateLeaveRequest(
      'lr-1',
      { reason: 'Updated reason' },
      'emp-1',
      db,
    );
    expect(result.success).toBe(true);
  });
});

// ── approveLeaveRequest — manager scope check ──────────────────────────────────

describe('LeaveService.approveLeaveRequest — manager cannot approve non-direct-report', () => {
  it('returns failure when manager is not the employee\'s manager', async () => {
    const db = makeDb({
      leaveRequest: {
        ...makeDb().leaveRequest,
        findFirst: mock(async () =>
          makeLeaveRequest({ user: { ...makeLeaveRequest().user, managerId: 'other-mgr' } }),
        ),
      },
    });
    const result = await service.approveLeaveRequest('lr-1', 'mgr-1', 'MANAGER', {}, undefined, db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/direct report/i);
  });

  it('still fails identically when approverScope is passed but grants no leave:approve_* key (pre-Phase-1 state, today)', async () => {
    const db = makeDb({
      leaveRequest: {
        ...makeDb().leaveRequest,
        findFirst: mock(async () =>
          makeLeaveRequest({ user: { ...makeLeaveRequest().user, managerId: 'other-mgr' } }),
        ),
      },
    });
    const result = await service.approveLeaveRequest(
      'lr-1',
      'mgr-1',
      'MANAGER',
      {},
      { departmentId: 'dept-eng', permissions: ['leave:view_own'] }, // no leave:approve_* — resolveScope throws, caught as not-in-scope
      db,
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/direct report/i);
  });
});

// ── approveLeaveRequest — Phase 0.5 worked example: dynamic scope widens access ─

describe('LeaveService.approveLeaveRequest — dynamic leave:approve_team scope (Phase 0.5 worked example)', () => {
  it('succeeds for a non-direct manager who holds leave:approve_team covering the employee', async () => {
    const db = makeDb({
      leaveRequest: {
        ...makeDb().leaveRequest,
        findFirst: mock(async () =>
          makeLeaveRequest({ user: { ...makeLeaveRequest().user, managerId: 'other-mgr' } }),
        ),
        updateMany: mock(async () => ({ count: 1 })),
      },
      // getManagerScopeUserIds' two findMany calls: direct reports, then department-headship
      user: {
        ...makeDb().user,
        findMany: mock(async (args: any) =>
          args?.where?.department?.managerId === 'lead-1' ? [{ id: 'emp-1' }] : [],
        ),
      },
    });
    const result = await service.approveLeaveRequest(
      'lr-1',
      'lead-1',
      'MANAGER',
      {},
      { departmentId: 'dept-eng', permissions: ['leave:approve_team'] },
      db,
    );
    expect(result.message).not.toMatch(/direct report/i);
    expect(result.success).toBe(true);
  }, 10000);

  it('never grants self-approval via _team scope even though getManagerScopeUserIds includes the approver\'s own id', async () => {
    const db = makeDb({
      leaveRequest: {
        ...makeDb().leaveRequest,
        // The approver is approving their own leave request.
        findFirst: mock(async () =>
          makeLeaveRequest({ id: 'lr-1', user: { ...makeLeaveRequest().user, id: 'lead-1', managerId: 'other-mgr' } }),
        ),
      },
      user: {
        ...makeDb().user,
        findMany: mock(async () => [{ id: 'lead-1' }]), // getManagerScopeUserIds always includes self
      },
    });
    const result = await service.approveLeaveRequest(
      'lr-1',
      'lead-1',
      'MANAGER',
      {},
      { departmentId: 'dept-eng', permissions: ['leave:approve_team', 'leave:approve_all'] },
      db,
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/direct report/i);
  });
});

// ── approveLeaveRequest — valid ADMIN approval ─────────────────────────────────

describe('LeaveService.approveLeaveRequest — ADMIN bypass', () => {
  it('ADMIN is not blocked by manager scope check and can approve when policy allows', async () => {
    const updatedLeave = { ...makeLeaveRequest({ status: 'APPROVED' }) };
    const db = makeDb({
      // Policy: only ADMIN approval required (no manager/HR stages)
      attendanceRules: {
        findFirst: mock(async () => ({
          requireManagerLeaveApproval: false,
          requireHrLeaveApproval: false,
          requireAdminLeaveApproval: true,
        })),
      },
      leaveRequest: {
        ...makeDb().leaveRequest,
        // Leave belongs to employee with no manager — ADMIN approves directly
        findFirst: mock(async () => makeLeaveRequest({ user: { ...makeLeaveRequest().user, managerId: null } })),
        findUnique: mock(async () => updatedLeave),
        updateMany: mock(async () => ({ count: 1 })),
      },
    });
    const result = await service.approveLeaveRequest('lr-1', 'admin-1', 'ADMIN', {}, undefined, db);
    // ADMIN should not be blocked by "direct reports only" restriction
    expect(result.message).not.toMatch(/direct report/i);
    expect(result.success).toBe(true);
  }, 10000); // email timeout is 5s; allow extra headroom
});

// ── rejectLeaveRequest — manager scope check ──────────────────────────────────

describe('LeaveService.rejectLeaveRequest — manager cannot reject non-direct-report', () => {
  it('returns failure when manager tries to reject someone else\'s leave', async () => {
    const db = makeDb({
      leaveRequest: {
        ...makeDb().leaveRequest,
        findFirst: mock(async () =>
          makeLeaveRequest({ user: { ...makeLeaveRequest().user, managerId: 'other-mgr' } }),
        ),
      },
    });
    const result = await service.rejectLeaveRequest('lr-1', 'mgr-1', 'MANAGER', 'Not approved', db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/direct report/i);
  });
});

// ── rejectLeaveRequest — leave not found ──────────────────────────────────────

describe('LeaveService.rejectLeaveRequest — not found', () => {
  it('returns failure when leave request does not exist', async () => {
    const db = makeDb({
      leaveRequest: {
        ...makeDb().leaveRequest,
        findFirst: mock(async () => null),
      },
    });
    const result = await service.rejectLeaveRequest('nonexistent', 'hr-1', 'HR', 'Not approved', db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });
});

// ── cancelLeaveRequest — not found ────────────────────────────────────────────

describe('LeaveService.cancelLeaveRequest — not found', () => {
  it('returns failure when leave request does not exist', async () => {
    const db = makeDb({
      leaveRequest: {
        ...makeDb().leaveRequest,
        findFirst: mock(async () => null),
      },
    });
    const result = await service.cancelLeaveRequest('nonexistent', 'emp-1', db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });
});

// ── cancelLeaveRequest — employee can cancel own pending request ───────────────

describe('LeaveService.cancelLeaveRequest — own pending request', () => {
  it('returns success when employee cancels their own PENDING request', async () => {
    const db = makeDb({
      leaveRequest: {
        ...makeDb().leaveRequest,
        findFirst: mock(async () => makeLeaveRequest({ status: 'PENDING', userId: 'emp-1' })),
        update: mock(async ({ data }: any) => ({ ...makeLeaveRequest(), ...data })),
      },
    });
    const result = await service.cancelLeaveRequest('lr-1', 'emp-1', db);
    expect(result.success).toBe(true);
  });
});

// ── approveLeaveRequest — already approved cannot be re-approved ───────────────

describe('LeaveService.approveLeaveRequest — already approved request', () => {
  it('returns failure when leave request is already APPROVED', async () => {
    const db = makeDb({
      leaveRequest: {
        ...makeDb().leaveRequest,
        findFirst: mock(async () => makeLeaveRequest({ status: 'APPROVED' })),
      },
    });
    const result = await service.approveLeaveRequest('lr-1', 'admin-1', 'ADMIN', {}, undefined, db);
    // Should fail because policy says no one can approve an APPROVED request
    expect(result.success).toBe(false);
  });
});
