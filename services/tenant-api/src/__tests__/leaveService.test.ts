import { describe, it, expect, mock } from 'bun:test';
import { LeaveService } from '../services/leaveService';

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeDb(overrides: Record<string, any> = {}) {
  const base = {
    user: {
      findFirst: mock(async () => ({
        id: 'user-1',
        role: 'EMPLOYEE',
        isActive: true,
        manager: null,
      })),
      findUnique: mock(async () => ({ id: 'user-1', role: 'EMPLOYEE' })),
    },
    leaveRequest: {
      findFirst: mock(async () => null),
      create: mock(async ({ data }: any) => ({ id: 'leave-1', ...data })),
      findMany: mock(async () => []),
      count: mock(async () => 0),
    },
    leaveType: {
      findUnique: mock(async () => ({
        id: 'lt-1',
        name: 'Annual Leave',
        maxDaysPerYear: 20,
        isPaid: true,
        requiresApproval: true,
        isActive: true,
      })),
      findMany: mock(async () => []),
    },
    employeeLeaveBalance: {
      findUnique: mock(async () => ({
        id: 'bal-1',
        userId: 'user-1',
        leaveTypeId: 'lt-1',
        year: new Date().getFullYear(),
        totalDays: 20,
        usedDays: 5,
        remainingDays: 15,
        leaveType: { name: 'Annual Leave' },
      })),
      findFirst: mock(async () => ({
        id: 'bal-1',
        userId: 'user-1',
        leaveTypeId: 'lt-1',
        year: 2024,
        totalDays: 20,
        usedDays: 5,
        remainingDays: 15,
        leaveType: { name: 'Annual Leave' },
      })),
      update: mock(async ({ data }: any) => data),
      upsert: mock(async ({ create }: any) => create),
    },
    attendanceRules: {
      findFirst: mock(async () => ({
        requireManagerLeaveApproval: true,
        requireHrLeaveApproval: true,
        requireAdminLeaveApproval: false,
      })),
    },
    publicHoliday: {
      findMany: mock(async () => []),
    },
  };

  return { ...base, ...overrides } as any;
}

const service = new LeaveService();

// ── Days calculation ────────────────────────────────────────────────────────────

describe('LeaveService — days calculation (via createLeaveRequest)', () => {
  it('counts 1 day for same-day leave', async () => {
    const db = makeDb();
    await service.createLeaveRequest(
      {
        userId: 'user-1',
        leaveTypeId: 'lt-1',
        startDate: new Date('2024-03-01'),
        endDate: new Date('2024-03-01'),
        reason: 'Personal',
      },
      db,
    );
    const created = db.leaveRequest.create.mock.calls[0][0];
    expect(created.data.daysRequested).toBe(1);
  });

  it('counts inclusive range for multi-day leave', async () => {
    const db = makeDb();
    await service.createLeaveRequest(
      {
        userId: 'user-1',
        leaveTypeId: 'lt-1',
        startDate: new Date('2024-03-01'),
        endDate: new Date('2024-03-05'),
        reason: 'Vacation',
      },
      db,
    );
    const created = db.leaveRequest.create.mock.calls[0][0];
    expect(created.data.daysRequested).toBe(5);
  });

  it('counts 0.5 days for half-day leave on a single calendar day', async () => {
    const db = makeDb();
    await service.createLeaveRequest(
      {
        userId: 'user-1',
        leaveTypeId: 'lt-1',
        startDate: new Date('2024-03-01'),
        endDate: new Date('2024-03-01'),
        reason: 'Medical',
        isHalfDay: true,
      },
      db,
    );
    const created = db.leaveRequest.create.mock.calls[0][0];
    expect(created.data.daysRequested).toBe(0.5);
  });

  it('rejects half-day leave spanning multiple calendar days', async () => {
    const db = makeDb();
    const res = await service.createLeaveRequest(
      {
        userId: 'user-1',
        leaveTypeId: 'lt-1',
        startDate: new Date('2024-03-01'),
        endDate: new Date('2024-03-03'),
        reason: 'Medical',
        isHalfDay: true,
      },
      db,
    );
    expect(res.success).toBe(false);
    expect(db.leaveRequest.create).not.toHaveBeenCalled();
  });
});

// ── Leave balance validation ───────────────────────────────────────────────────

describe('LeaveService — leave balance guard', () => {
  it('rejects request when remaining balance is insufficient', async () => {
    const lowBal = {
      id: 'bal-1',
      userId: 'user-1',
      leaveTypeId: 'lt-1',
      year: new Date().getFullYear(),
      totalDays: 5,
      usedDays: 4,
      remainingDays: 1,
      leaveType: { name: 'Annual Leave' },
    };
    const db = makeDb({
      employeeLeaveBalance: {
        findUnique: mock(async () => lowBal),
        findFirst: mock(async () => lowBal),
        update: mock(async (d: any) => d),
        upsert: mock(async (d: any) => d),
      },
    });

    const result = await service.createLeaveRequest(
      {
        userId: 'user-1',
        leaveTypeId: 'lt-1',
        startDate: new Date('2024-03-01'),
        endDate: new Date('2024-03-05'), // 5 days — exceeds 1 remaining
        reason: 'Vacation',
      },
      db,
    );

    expect(result.success).toBe(false);
    expect(result.message).toMatch(/insufficient/i);
  });

  it('allows request when balance is sufficient', async () => {
    const db = makeDb();
    const result = await service.createLeaveRequest(
      {
        userId: 'user-1',
        leaveTypeId: 'lt-1',
        startDate: new Date('2024-03-01'),
        endDate: new Date('2024-03-03'), // 3 days — balance is 15
        reason: 'Holiday',
      },
      db,
    );

    expect(result.success).toBe(true);
  });
});

// ── Overlap detection ─────────────────────────────────────────────────────────

describe('LeaveService — overlap detection', () => {
  it('rejects request when overlapping leave exists', async () => {
    const db = makeDb({
      leaveRequest: {
        findFirst: mock(async () => ({ id: 'existing-leave' })),
        create: mock(async (d: any) => d),
        findMany: mock(async () => []),
        count: mock(async () => 0),
      },
    });

    const result = await service.createLeaveRequest(
      {
        userId: 'user-1',
        leaveTypeId: 'lt-1',
        startDate: new Date('2024-03-01'),
        endDate: new Date('2024-03-03'),
        reason: 'Overlapping',
      },
      db,
    );

    expect(result.success).toBe(false);
    expect(result.message).toMatch(/overlapping/i);
  });
});

// ── Admin leave guard ─────────────────────────────────────────────────────────

describe('LeaveService — admin leave guard', () => {
  it('prevents admins from creating leave requests', async () => {
    const db = makeDb({
      user: {
        findFirst: mock(async () => ({ id: 'admin-1', role: 'ADMIN', manager: null, roleRef: { isSuperAdmin: true } })),
        findUnique: mock(async () => ({ id: 'admin-1', role: 'ADMIN', roleRef: { isSuperAdmin: true } })),
      },
    });

    const result = await service.createLeaveRequest(
      {
        userId: 'admin-1',
        leaveTypeId: 'lt-1',
        startDate: new Date('2024-03-01'),
        endDate: new Date('2024-03-01'),
        reason: 'Test',
      },
      db,
    );

    expect(result.success).toBe(false);
    expect(result.message).toMatch(/admin/i);
  });
});
