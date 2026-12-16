// TST-009 — OffboardingService integration tests
import { describe, it, expect, mock } from 'bun:test';
import { OffboardingService } from '../services/offboardingService';

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeDb(overrides: Record<string, any> = {}) {
  const mockEmployee = { id: "user-1", firstName: "Test", lastName: "User", status: "ACTIVE", workspaceId: "ws-1" };
  
  const base = {
    employee: {
      findUnique: mock(async () => mockEmployee),
      update: mock(async ({ data }: any) => ({ ...mockEmployee, ...data })),
      count: mock(async () => 0),
    },
    $executeRaw: mock(async () => 0),
    user: {
      count: mock(async () => 1),
      findFirst: mock(async () => null),
      update: mock(async ({ data }: any) => data),
    },
    session: {
      deleteMany: mock(async () => ({ count: 0 })),
    },
    offboardingProcess: {
      findUnique: mock(async () => null),
      findFirst: mock(async () => null),
      findMany: mock(async () => []),
      create: mock(async ({ data }: any) => ({
        id: 'offb-proc-1',
        userId: data.userId,
        initiatedById: data.initiatedById,
        reason: data.reason,
        lastWorkingDate: data.lastWorkingDate,
        tasks: Array.from({ length: 13 }, (_, i) => ({ id: `task-${i}`, completedAt: null })),
        exitInterview: null,
      })),
      update: mock(async ({ data }: any) => ({ id: 'offb-proc-1', ...data })),
    },
    offboardingTask: {
      findFirst: mock(async () => null),
      update: mock(async ({ data }: any) => ({ id: 'task-1', completedAt: data.completedAt })),
    },
    exitInterview: {
      findUnique: mock(async () => null),
      findFirst: mock(async () => null),
      create: mock(async ({ data }: any) => ({ id: 'exit-1', ...data })),
      update: mock(async ({ data }: any) => ({ id: 'exit-1', ...data })),
    },
    notification: {
      create: mock(async (d: any) => d),
    },
  };

  const dbObj = { ...base, ...overrides } as any;
  if (!dbObj.$transaction) {
    dbObj.$transaction = mock(async (cb: any) => cb(dbObj));
  }
  return dbObj;
}

const service = new OffboardingService();

// ── initiate — happy path ──────────────────────────────────────────────────────

describe('OffboardingService.initiate — happy path', () => {
  it('creates offboarding process and returns success', async () => {
    const db = makeDb();
    const result = await service.initiate(
      {
        userId: 'user-1',
        initiatedById: 'hr-1', maxUsers: 10,
        reason: 'RESIGNATION' as any,
        lastWorkingDate: new Date('2024-03-31'),
      },
      db,
      "ws-1",
    );
    expect(result.success).toBe(true);
    expect(result.message).toMatch(/initiated/i);
    expect(db.offboardingProcess.create).toHaveBeenCalledTimes(1);
  });

  it('persists reason and lastWorkingDate correctly', async () => {
    const db = makeDb();
    const lastWorkingDate = new Date('2024-04-30');
    await service.initiate(
      { userId: 'user-1', initiatedById: 'hr-1', maxUsers: 10, reason: 'CONTRACT_END' as any, lastWorkingDate },
      db,
      "ws-1",
    );
    const createCall = db.offboardingProcess.create.mock.calls[0][0];
    expect(createCall.data.reason).toBe('CONTRACT_END');
    expect(createCall.data.lastWorkingDate).toEqual(lastWorkingDate);
  });

  it('persists optional notes when provided', async () => {
    const db = makeDb();
    await service.initiate(
      {
        userId: 'user-1',
        initiatedById: 'hr-1', maxUsers: 10,
        reason: 'RESIGNATION' as any,
        lastWorkingDate: new Date('2024-03-31'),
        notes: 'Amicable departure',
      },
      db,
      "ws-1",
    );
    const createCall = db.offboardingProcess.create.mock.calls[0][0];
    expect(createCall.data.notes).toBe('Amicable departure');
  });
});

// ── initiate — duplicate prevention ───────────────────────────────────────────

describe('OffboardingService.initiate — duplicate prevention', () => {
  it('returns failure when process already exists for the employee', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => ({ id: 'offb-existing', userId: 'user-1', status: 'IN_PROGRESS' })),
      },
    });
    const result = await service.initiate(
      {
        userId: 'user-1',
        initiatedById: 'hr-1', maxUsers: 10,
        reason: 'RESIGNATION' as any,
        lastWorkingDate: new Date('2024-03-31'),
      },
      db,
      "ws-1",
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/already exists/i);
    expect(db.offboardingProcess.create).not.toHaveBeenCalled();
  });
});

// ── submitExitInterview — rating validation ────────────────────────────────────

describe('OffboardingService.submitExitInterview — rating validation', () => {
  const processRow = { userId: 'user-1' };

  it('accepts valid integer ratings in range 1–5', async () => {
    for (const rating of [1, 3, 5]) {
      const db = makeDb({
        offboardingProcess: {
          ...makeDb().offboardingProcess,
          findFirst: mock(async () => processRow),
        },
      });
      const result = await service.submitExitInterview(
        'proc-1',
        { responses: { q1: 'Good' }, rating },
        db,
        "ws-1",
        { userId: 'user-1', role: 'EMPLOYEE' as any },
      );
      expect(result.success).toBe(true);
    }
  });

  it('rejects rating 0 (below valid range)', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => processRow),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'Poor' }, rating: 0 },
      db,
        "ws-1",
      { userId: 'user-1', role: 'EMPLOYEE' as any },
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/1 to 5/i);
  });

  it('rejects rating 6 (above valid range)', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => processRow),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'Great' }, rating: 6 },
      db,
        "ws-1",
      { userId: 'user-1', role: 'EMPLOYEE' as any },
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/1 to 5/i);
  });

  it('rejects non-integer decimal rating', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => processRow),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'OK' }, rating: 2.5 },
      db,
        "ws-1",
      { userId: 'user-1', role: 'EMPLOYEE' as any },
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/1 to 5/i);
  });

  it('accepts an omitted rating (no rating provided)', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => processRow),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'No rating given' } },
      db,
        "ws-1",
      { userId: 'user-1', role: 'EMPLOYEE' as any },
    );
    expect(result.success).toBe(true);
  });
});

// ── submitExitInterview — access control ───────────────────────────────────────

describe('OffboardingService.submitExitInterview — access control', () => {
  it('allows the leaving employee to submit their own exit interview', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => ({ userId: 'user-1' })),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'Great company' }, rating: 4 },
      db,
        "ws-1",
      { userId: 'user-1', role: 'EMPLOYEE' as any },
    );
    expect(result.success).toBe(true);
  });

  it('allows HR to submit exit interview for any employee', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => ({ userId: 'user-1' })),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'Conducted by HR' }, rating: 3 },
      db,
        "ws-1",
      { userId: 'hr-user', role: 'HR' as any, permissions: ['offboarding:edit'] },
    );
    expect(result.success).toBe(true);
  });

  it('denies an unrelated employee from submitting another employee exit interview', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => ({ userId: 'user-1' })),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'Sneaky' } },
      db,
        "ws-1",
      { userId: 'other-user', role: 'EMPLOYEE' as any },
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/access denied/i);
  });

  it('returns failure when process does not exist', async () => {
    const db = makeDb();
    const result = await service.submitExitInterview(
      'ghost-proc',
      { responses: { q1: 'test' } },
      db,
        "ws-1",
      { userId: 'user-1', role: 'HR' as any, permissions: ['offboarding:edit'] },
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });
});

// ── completeTask ───────────────────────────────────────────────────────────────

describe('OffboardingService.completeTask', () => {
  it('allows HR to complete a task', async () => {
    const taskRow = {
      id: 'task-1',
      processId: 'proc-1',
      completedAt: null,
      assignedToId: null,
      category: 'HR',
      process: {
        userId: 'user-99',
        employee: { managerId: 'mgr-99' },
      },
    };
    const db = makeDb({
      offboardingTask: {
        findFirst: mock(async () => taskRow),
        update: mock(async ({ data }: any) => ({ id: 'task-1', completedAt: data.completedAt ?? new Date() })),
      },
    });
    const result = await service.completeTask('task-1', db, "ws-1", { userId: 'hr-user', role: 'HR' as any, permissions: ['offboarding:edit'] });
    expect(result.success).toBe(true);
    expect(db.offboardingTask.update).toHaveBeenCalledTimes(1);
  });

  it('returns failure when task does not exist', async () => {
    const db = makeDb({
      offboardingTask: {
        findFirst: mock(async () => null),
        update: mock(async (d: any) => d),
      },
    });
    const result = await service.completeTask('ghost-task', db, "ws-1", { userId: 'hr-user', role: 'HR' as any, permissions: ['offboarding:edit'] });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });

  it('denies an unrelated actor from completing a task', async () => {
    const taskRow = {
      id: 'task-1',
      processId: 'proc-1',
      completedAt: null,
      assignedToId: null,
      category: 'HR',
      process: {
        userId: 'user-1',
        employee: { managerId: 'mgr-1' },
      },
    };
    const db = makeDb({
      offboardingTask: {
        findFirst: mock(async () => taskRow),
        update: mock(async (d: any) => d),
      },
    });
    const result = await service.completeTask('task-1', db, "ws-1", { userId: 'random-user', role: 'EMPLOYEE' as any });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/access denied/i);
    expect(db.offboardingTask.update).not.toHaveBeenCalled();
  });
});

// ── getFinalSettlement ─────────────────────────────────────────────────────────

describe('OffboardingService.getFinalSettlement', () => {
  it('calculates prorated final salary correctly (15 days of a 30-day month = 50%)', async () => {
    const db = makeDb({
      employeeCompensation: { findFirst: mock(async () => ({ baseSalary: 6_000_00, payFrequency: 'MONTHLY' })) },
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => ({
          id: 'proc-1',
          lastWorkingDate: new Date('2025-06-15'), // day 15 of a 30-day month
          employee: { id: 'emp-1', firstName: 'Alice', lastName: 'Smith', salary: null },
        })),
      },
    });
    const result = await service.getFinalSettlement('proc-1', db, "ws-1");
    expect(result.success).toBe(true);
    expect(result.data.daysWorked).toBe(15);
    expect(result.data.daysInMonth).toBe(30);
    expect(result.data.finalSalary).toBe(3000);
  });

  it('calculates full month settlement when last day is end of month', async () => {
    const db = makeDb({
      employeeCompensation: { findFirst: mock(async () => ({ baseSalary: 3_000_00, payFrequency: 'BIWEEKLY' })) },
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => ({
          id: 'proc-2',
          lastWorkingDate: new Date('2025-07-31'),
          employee: { id: 'emp-2', firstName: 'Bob', lastName: 'Jones', salary: null },
        })),
      },
    });
    const result = await service.getFinalSettlement('proc-2', db, "ws-1");
    expect(result.success).toBe(true);
    expect(result.data.daysWorked).toBe(31);
    expect(result.data.daysInMonth).toBe(31);
    expect(result.data.finalSalary).toBe(6500);
  });

  it('falls back to the annual salary on the employee record', async () => {
    const db = makeDb({
      employeeCompensation: { findFirst: mock(async () => null) },
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => ({
          id: 'proc-4',
          lastWorkingDate: new Date('2025-06-15'),
          employee: { id: 'emp-4', firstName: 'Dana', lastName: 'Lee', salary: 36_000_00 },
        })),
      },
    });
    const result = await service.getFinalSettlement('proc-4', db, "ws-1");
    expect(result.data.finalSalary).toBe(1500);
  });

  it('returns failure when process does not exist', async () => {
    const db = makeDb({
      employeeCompensation: { findFirst: mock(async () => null) },
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => null),
      },
    });
    const result = await service.getFinalSettlement('nonexistent', db, "ws-1");
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });

  it('returns failure when employee has no base salary', async () => {
    const db = makeDb({
      employeeCompensation: { findFirst: mock(async () => null) },
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findFirst: mock(async () => ({
          id: 'proc-3',
          lastWorkingDate: new Date('2025-06-15'),
          employee: { id: 'emp-3', firstName: 'Charlie', lastName: 'Brown', salary: null },
        })),
      },
    });
    const result = await service.getFinalSettlement('proc-3', db, "ws-1");
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/no base salary/i);
  });
});
