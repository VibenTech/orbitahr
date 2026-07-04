// TST-008 — OnboardingService integration tests
import { describe, it, expect, mock } from 'bun:test';
import { OnboardingService } from '../services/onboardingService';

// ── Helpers ────────────────────────────────────────────────────────────────────

function makeDb(overrides: Record<string, any> = {}) {
  const base = {
    onboardingProcess: {
      findUnique: mock(async () => null),
      findMany: mock(async () => []),
      create: mock(async ({ data }: any) => ({
        id: 'proc-1',
        userId: data.userId,
        initiatedById: data.initiatedById,
        startDate: data.startDate,
        status: data.status,
        tasks: Array.from({ length: 13 }, (_, i) => ({ id: `task-${i}`, completedAt: null })),
      })),
      update: mock(async ({ data }: any) => ({ id: 'proc-1', ...data })),
    },
    onboardingTask: {
      findUnique: mock(async () => null),
      update: mock(async ({ data }: any) => ({ id: 'task-1', completedAt: data.completedAt })),
      count: mock(async () => 0),
    },
    user: {
      findFirst: mock(async () => ({ id: 'user-1', role: 'EMPLOYEE', isActive: true })),
      update: mock(async ({ data }: any) => ({ id: 'user-1', ...data })),
    },
    notification: {
      create: mock(async (d: any) => d),
    },
  };
  return { ...base, ...overrides } as any;
}

const service = new OnboardingService();

// ── initiate ───────────────────────────────────────────────────────────────────

describe('OnboardingService.initiate — happy path', () => {
  it('creates onboarding process and returns success', async () => {
    const db = makeDb();
    const result = await service.initiate(
      { userId: 'user-1', initiatedById: 'hr-1', startDate: new Date('2024-01-15') },
      db,
    );
    expect(result.success).toBe(true);
    expect(result.message).toMatch(/initiated/i);
    expect(db.onboardingProcess.create).toHaveBeenCalledTimes(1);
  });

  it('creates process with IN_PROGRESS status', async () => {
    const db = makeDb();
    await service.initiate(
      { userId: 'user-1', initiatedById: 'hr-1', startDate: new Date('2024-01-15') },
      db,
    );
    const createCall = db.onboardingProcess.create.mock.calls[0][0];
    expect(createCall.data.status).toBe('IN_PROGRESS');
  });

  it('sets employee isOnboarded to false after process creation', async () => {
    const db = makeDb();
    await service.initiate(
      { userId: 'user-1', initiatedById: 'hr-1', startDate: new Date('2024-01-15') },
      db,
    );
    const updateCall = db.user.update.mock.calls[0][0];
    expect(updateCall.data.isOnboarded).toBe(false);
  });

  it('passes optional targetDate and notes through to create', async () => {
    const db = makeDb();
    const targetDate = new Date('2024-02-15');
    await service.initiate(
      { userId: 'user-1', initiatedById: 'hr-1', startDate: new Date('2024-01-15'), targetDate, notes: 'Remote hire' },
      db,
    );
    const createCall = db.onboardingProcess.create.mock.calls[0][0];
    expect(createCall.data.targetDate).toEqual(targetDate);
    expect(createCall.data.notes).toBe('Remote hire');
  });
});

// ── initiate — duplicate guard ─────────────────────────────────────────────────

describe('OnboardingService.initiate — duplicate prevention', () => {
  it('returns failure when process already exists for the employee', async () => {
    const db = makeDb({
      onboardingProcess: {
        ...makeDb().onboardingProcess,
        findUnique: mock(async () => ({ id: 'proc-existing', userId: 'user-1' })),
      },
    });
    const result = await service.initiate(
      { userId: 'user-1', initiatedById: 'hr-1', startDate: new Date('2024-01-15') },
      db,
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/already exists/i);
    expect(db.onboardingProcess.create).not.toHaveBeenCalled();
  });
});

// ── toggleTask — mark completed ────────────────────────────────────────────────

describe('OnboardingService.toggleTask — mark task completed', () => {
  it('marks an uncompleted task as completed and returns success', async () => {
    const taskRow = {
      id: 'task-1',
      processId: 'proc-1',
      completedAt: null,
      assignedToId: null,
      process: {
        userId: 'user-1',
        employee: { managerId: null },
      },
    };
    const db = makeDb({
      onboardingTask: {
        findUnique: mock(async () => taskRow),
        update: mock(async ({ data }: any) => ({ id: 'task-1', completedAt: data.completedAt })),
        count: mock(async () => 1), // still 1 incomplete — process not auto-completed
      },
    });
    const result = await service.toggleTask('task-1', db, { userId: 'user-1', role: 'EMPLOYEE' as any });
    expect(result.success).toBe(true);
    expect(result.message).toMatch(/completed/i);
  });

  it('denies access when actor is unrelated to the process', async () => {
    const taskRow = {
      id: 'task-1',
      processId: 'proc-1',
      completedAt: null,
      assignedToId: null,
      process: {
        userId: 'user-1',
        employee: { managerId: 'manager-99' },
      },
    };
    const db = makeDb({
      onboardingTask: {
        findUnique: mock(async () => taskRow),
        update: mock(async (d: any) => d),
        count: mock(async () => 0),
      },
    });
    const result = await service.toggleTask('task-1', db, { userId: 'intruder-x', role: 'EMPLOYEE' as any });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/access denied/i);
    expect(db.onboardingTask.update).not.toHaveBeenCalled();
  });

  it('returns failure when task does not exist', async () => {
    const db = makeDb({
      onboardingTask: {
        findUnique: mock(async () => null),
        update: mock(async (d: any) => d),
        count: mock(async () => 0),
      },
    });
    const result = await service.toggleTask('ghost-task', db, { userId: 'user-1', role: 'HR' as any, permissions: ['offboarding:process'] });
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });
});

// ── toggleTask — auto-complete detection ───────────────────────────────────────

describe('OnboardingService.toggleTask — process auto-complete', () => {
  it('auto-completes the process when all tasks are done', async () => {
    const taskRow = {
      id: 'task-last',
      processId: 'proc-1',
      completedAt: null,
      assignedToId: null,
      process: {
        userId: 'user-1',
        employee: { managerId: null },
      },
    };
    const processUpdate = mock(async ({ data }: any) => ({ id: 'proc-1', ...data }));
    const userUpdate = mock(async ({ data }: any) => ({ id: 'user-1', ...data }));
    const db = makeDb({
      onboardingTask: {
        findUnique: mock(async () => taskRow),
        // After toggling, completedAt is set — remaining count returns 0
        update: mock(async ({ data }: any) => ({ id: 'task-last', completedAt: data.completedAt ?? new Date() })),
        count: mock(async () => 0), // 0 remaining → trigger auto-complete
      },
      onboardingProcess: {
        ...makeDb().onboardingProcess,
        update: processUpdate,
      },
      user: {
        ...makeDb().user,
        update: userUpdate,
      },
    });

    const result = await service.toggleTask('task-last', db, { userId: 'user-1', role: 'EMPLOYEE' as any });
    expect(result.success).toBe(true);
    // Process should be marked COMPLETED
    expect(processUpdate).toHaveBeenCalled();
    const processUpdateCall = processUpdate.mock.calls.at(0)?.[0];
    expect(processUpdateCall).toBeDefined();
    expect(processUpdateCall!.data.status).toBe('COMPLETED');
    // Employee should be marked as fully onboarded
    expect(userUpdate).toHaveBeenCalled();
    const userUpdateCall = userUpdate.mock.calls.at(0)?.[0];
    expect(userUpdateCall).toBeDefined();
    expect(userUpdateCall!.data.isOnboarded).toBe(true);
  });

  it('does NOT auto-complete when some tasks remain incomplete', async () => {
    const taskRow = {
      id: 'task-1',
      processId: 'proc-1',
      completedAt: null,
      assignedToId: null,
      process: {
        userId: 'user-1',
        employee: { managerId: null },
      },
    };
    const processUpdate = mock(async (d: any) => d);
    const db = makeDb({
      onboardingTask: {
        findUnique: mock(async () => taskRow),
        update: mock(async ({ data }: any) => ({ id: 'task-1', completedAt: data.completedAt ?? new Date() })),
        count: mock(async () => 5), // 5 still incomplete
      },
      onboardingProcess: {
        ...makeDb().onboardingProcess,
        update: processUpdate,
      },
    });

    await service.toggleTask('task-1', db, { userId: 'user-1', role: 'EMPLOYEE' as any });
    expect(processUpdate).not.toHaveBeenCalled();
  });
});
