// TST-009 — OffboardingService integration tests
import { describe, it, expect, mock } from 'bun:test';
import { OffboardingService } from '../services/offboardingService';

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeDb(overrides: Record<string, any> = {}) {
  const base = {
    offboardingProcess: {
      findUnique: mock(async () => null),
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
      findUnique: mock(async () => null),
      update: mock(async ({ data }: any) => ({ id: 'task-1', completedAt: data.completedAt })),
    },
    exitInterview: {
      findUnique: mock(async () => null),
      create: mock(async ({ data }: any) => ({ id: 'exit-1', ...data })),
      update: mock(async ({ data }: any) => ({ id: 'exit-1', ...data })),
    },
    notification: {
      create: mock(async (d: any) => d),
    },
  };
  return { ...base, ...overrides } as any;
}

const service = new OffboardingService();

// ── initiate — happy path ──────────────────────────────────────────────────────

describe('OffboardingService.initiate — happy path', () => {
  it('creates offboarding process and returns success', async () => {
    const db = makeDb();
    const result = await service.initiate(
      {
        userId: 'user-1',
        initiatedById: 'hr-1',
        reason: 'Resignation',
        lastWorkingDate: new Date('2024-03-31'),
      },
      db,
    );
    expect(result.success).toBe(true);
    expect(result.message).toMatch(/initiated/i);
    expect(db.offboardingProcess.create).toHaveBeenCalledTimes(1);
  });

  it('persists reason and lastWorkingDate correctly', async () => {
    const db = makeDb();
    const lastWorkingDate = new Date('2024-04-30');
    await service.initiate(
      { userId: 'user-1', initiatedById: 'hr-1', reason: 'Contract end', lastWorkingDate },
      db,
    );
    const createCall = db.offboardingProcess.create.mock.calls[0][0];
    expect(createCall.data.reason).toBe('Contract end');
    expect(createCall.data.lastWorkingDate).toEqual(lastWorkingDate);
  });

  it('persists optional notes when provided', async () => {
    const db = makeDb();
    await service.initiate(
      {
        userId: 'user-1',
        initiatedById: 'hr-1',
        reason: 'Resignation',
        lastWorkingDate: new Date('2024-03-31'),
        notes: 'Amicable departure',
      },
      db,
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
        findUnique: mock(async () => ({ id: 'offb-existing', userId: 'user-1' })),
      },
    });
    const result = await service.initiate(
      {
        userId: 'user-1',
        initiatedById: 'hr-1',
        reason: 'Resignation',
        lastWorkingDate: new Date('2024-03-31'),
      },
      db,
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
          findUnique: mock(async () => processRow),
        },
      });
      const result = await service.submitExitInterview(
        'proc-1',
        { responses: { q1: 'Good' }, rating },
        db,
        { userId: 'user-1', role: 'EMPLOYEE' as any },
      );
      expect(result.success).toBe(true);
    }
  });

  it('rejects rating 0 (below valid range)', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findUnique: mock(async () => processRow),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'Poor' }, rating: 0 },
      db,
      { userId: 'user-1', role: 'EMPLOYEE' as any },
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/1 to 5/i);
  });

  it('rejects rating 6 (above valid range)', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findUnique: mock(async () => processRow),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'Great' }, rating: 6 },
      db,
      { userId: 'user-1', role: 'EMPLOYEE' as any },
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/1 to 5/i);
  });

  it('rejects non-integer decimal rating', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findUnique: mock(async () => processRow),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'OK' }, rating: 2.5 },
      db,
      { userId: 'user-1', role: 'EMPLOYEE' as any },
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/1 to 5/i);
  });

  it('accepts an omitted rating (no rating provided)', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findUnique: mock(async () => processRow),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'No rating given' } },
      db,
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
        findUnique: mock(async () => ({ userId: 'user-1' })),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'Great company' }, rating: 4 },
      db,
      { userId: 'user-1', role: 'EMPLOYEE' as any },
    );
    expect(result.success).toBe(true);
  });

  it('allows HR to submit exit interview for any employee', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findUnique: mock(async () => ({ userId: 'user-1' })),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'Conducted by HR' }, rating: 3 },
      db,
      { userId: 'hr-user', role: 'HR' as any },
    );
    expect(result.success).toBe(true);
  });

  it('denies an unrelated employee from submitting another employee exit interview', async () => {
    const db = makeDb({
      offboardingProcess: {
        ...makeDb().offboardingProcess,
        findUnique: mock(async () => ({ userId: 'user-1' })),
      },
    });
    const result = await service.submitExitInterview(
      'proc-1',
      { responses: { q1: 'Sneaky' } },
      db,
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
      { userId: 'user-1', role: 'HR' as any },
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
      process: {
        userId: 'user-99',
        employee: { managerId: 'mgr-99' },
      },
    };
    const db = makeDb({
      offboardingTask: {
        findUnique: mock(async () => taskRow),
        update: mock(async ({ data }: any) => ({ id: 'task-1', completedAt: data.completedAt ?? new Date() })),
      },
    });
    const result = await service.completeTask('task-1', db, { userId: 'hr-user', role: 'HR' as any });
    expect(result.success).toBe(true);
    expect(db.offboardingTask.update).toHaveBeenCalledTimes(1);
  });

  it('returns failure when task does not exist', async () => {
    const db = makeDb({
      offboardingTask: {
        findUnique: mock(async () => null),
        update: mock(async (d: any) => d),
      },
    });
    const result = await service.completeTask('ghost-task', db, { userId: 'hr-user', role: 'HR' as any });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });

  it('denies an unrelated actor from completing a task', async () => {
    const taskRow = {
      id: 'task-1',
      processId: 'proc-1',
      completedAt: null,
      assignedToId: null,
      process: {
        userId: 'user-1',
        employee: { managerId: 'mgr-1' },
      },
    };
    const db = makeDb({
      offboardingTask: {
        findUnique: mock(async () => taskRow),
        update: mock(async (d: any) => d),
      },
    });
    const result = await service.completeTask('task-1', db, { userId: 'random-user', role: 'EMPLOYEE' as any });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/access denied/i);
    expect(db.offboardingTask.update).not.toHaveBeenCalled();
  });
});
