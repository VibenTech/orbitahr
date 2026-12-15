import { describe, it, expect, mock } from 'bun:test';
import { leaveService } from '../services/leaveService';

/* The two-stage approval machine, the balance guard, ledger-driven reversal and
   the notification wiring — the highest-blast-radius code in the Leave module.
   Prisma is mocked; `2026-07-20` is a Monday, `2026-07-24` a Friday. */

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const EMPLOYEE = {
  id: 'emp-1',
  managerId: 'mgr-1',
  startDate: d('2020-01-01'),
  employmentType: 'FULL_TIME',
  departmentId: 'dept-1',
};

const LEAVE_TYPE = { id: 'lt-1', name: 'Annual Leave', isActive: true, isPaid: true, color: 'blue', code: 'annual' };

function leaveRow(overrides: Record<string, any> = {}) {
  return {
    id: 'lr-1',
    workspaceId: 'ws-1',
    employeeId: 'emp-1',
    leaveTypeId: 'lt-1',
    startDate: d('2026-07-20'),
    endDate: d('2026-07-21'),
    days: 2,
    halfDay: false,
    reason: 'Vacation',
    documentUrl: null,
    status: 'PENDING_MANAGER',
    appliedDate: d('2026-07-01'),
    createdAt: d('2026-07-01'),
    updatedAt: d('2026-07-01'),
    deletedAt: null,
    employee: { ...EMPLOYEE, firstName: 'John', lastName: 'Doe', email: 'john@acme.test', userId: 'user-1' },
    leaveType: LEAVE_TYPE,
    ...overrides,
  };
}

/**
 * `policy` drives resolveLeavePolicy; `balance` drives ensureBalance;
 * `consumedLedger` simulates a prior CONSUMPTION entry for reversal tests.
 */
function makeDb(opts: {
  policy?: Record<string, any> | null;
  balance?: Record<string, any> | null;
  request?: Record<string, any>;
  consumedLedger?: Record<string, any> | null;
  reversalLedger?: Record<string, any> | null;
  overlapping?: any[];
  concurrent?: any[];
} = {}) {
  const {
    policy = { id: 'pol-1', workspaceId: 'ws-1', leaveTypeId: 'lt-1', accrualBasis: 'MONTHLY', accrualRate: 2,
      maxBalance: null, appliesToAll: true, employmentTypes: [], departmentIds: [], minTenureMonths: 0,
      waitingPeriodMonths: 0, requiresApproval: true, advanceNoticeDays: null, documentRequiredAfterDays: null,
      maxDaysPerRequest: null, maxConcurrentOnLeave: null, isActive: true },
    balance = { id: 'bal-1', allocated: 20, used: 0, carryOver: 0, remaining: 20 },
    request = leaveRow(),
    consumedLedger = null,
    reversalLedger = null,
    overlapping = [],
    concurrent = [],
  } = opts;

  const updated: Record<string, any> = { ...request };

  const db = {
    workspace: { findUnique: mock(async () => ({ timezone: null })) },
    attendancePolicy: { findFirst: mock(async () => ({ workingDays: 'mon,tue,wed,thu,fri' })) },
    tenantConfig: { findFirst: mock(async () => ({ workingDays: 'mon,tue,wed,thu,fri' })) },
    holiday: { findMany: mock(async () => []) },
    leavePolicy: { findMany: mock(async () => (policy ? [policy] : [])) },
    leaveType: { findFirst: mock(async () => LEAVE_TYPE), findFirstOrThrow: mock(async () => LEAVE_TYPE) },
    employee: {
      findFirst: mock(async ({ where }: any) => (where.id === 'mgr-1' ? { userId: 'mgr-user-1' } : EMPLOYEE)),
      findFirstOrThrow: mock(async () => EMPLOYEE),
    },
    leaveRequest: {
      // findMany serves both the overlap probe and the concurrency probe.
      findMany: mock(async ({ where }: any) => (where?.employeeId?.not ? concurrent : overlapping)),
      // findFirst serves both the overlap probe (which filters on `status`) and
      // the plain fetch-the-request-by-id used by update/cancel/delete.
      findFirst: mock(async ({ where }: any) =>
        where?.status ? (overlapping.length > 0 ? overlapping[0] : null) : { ...request, ...updated },
      ),
      findFirstOrThrow: mock(async () => ({ ...request, ...updated })),
      create: mock(async ({ data }: any) => ({ ...leaveRow(), ...data, id: 'lr-new' })),
      update: mock(async ({ data }: any) => {
        Object.assign(updated, data);
        return { ...request, ...updated };
      }),
      updateMany: mock(async () => ({ count: 1 })),
      count: mock(async () => 1),
    },
    leaveBalance: {
      findUnique: mock(async () => balance),
      create: mock(async ({ data }: any) => ({ id: 'bal-new', ...data })),
      update: mock(async () => ({ ...balance })),
      updateMany: mock(async () => ({ count: 1 })),
      upsert: mock(async ({ create }: any) => ({ id: 'bal-new', ...create })),
    },
    leaveLedgerEntry: {
      create: mock(async ({ data }: any) => data),
      findFirst: mock(async ({ where }: any) =>
        where.entryType === 'CONSUMPTION' ? consumedLedger : reversalLedger,
      ),
    },
    notification: { create: mock(async ({ data }: any) => data) },
    pushSubscription: { findMany: mock(async () => []) },
    $transaction: mock(async (ops: any) => (Array.isArray(ops) ? Promise.all(ops) : ops(db))),
  } as any;
  return db;
}

describe('LeaveService.create — policy enforcement at submission (C-1)', () => {
  it('starts at PENDING_MANAGER when the employee has a reporting manager', async () => {
    const db = makeDb();
    const row = await leaveService.create(
      { leaveTypeId: 'lt-1', startDate: '2026-07-20', endDate: '2026-07-21' },
      'emp-1',
      'ws-1',
      db,
    );
    expect(row.status).toBe('pending_manager');
    expect(db.leaveBalance.updateMany).not.toHaveBeenCalled();
  });

  it('notifies the reporting manager that a request is waiting on them (C-3)', async () => {
    const db = makeDb();
    await leaveService.create({ leaveTypeId: 'lt-1', startDate: '2026-07-20', endDate: '2026-07-21' }, 'emp-1', 'ws-1', db);
    expect(db.notification.create).toHaveBeenCalled();
    const arg = db.notification.create.mock.calls[0][0].data;
    expect(arg.userId).toBe('mgr-user-1');
    expect(arg.category).toBe('leave');
  });

  it('counts only working days — Fri→Mon costs 2 days, not 4 (H-1)', async () => {
    const db = makeDb();
    const row = await leaveService.create(
      { leaveTypeId: 'lt-1', startDate: '2026-07-17', endDate: '2026-07-20' },
      'emp-1',
      'ws-1',
      db,
    );
    expect(row.days).toBe(2);
  });

  it('auto-approves and deducts immediately when the policy says approval is not required (C-1)', async () => {
    const db = makeDb({
      policy: {
        id: 'pol-1', workspaceId: 'ws-1', leaveTypeId: 'lt-1', accrualBasis: 'MONTHLY', accrualRate: 2,
        maxBalance: null, appliesToAll: true, employmentTypes: [], departmentIds: [], minTenureMonths: 0,
        waitingPeriodMonths: 0, requiresApproval: false, advanceNoticeDays: null, documentRequiredAfterDays: null,
        maxDaysPerRequest: null, maxConcurrentOnLeave: null, isActive: true,
      },
    });
    const row = await leaveService.create(
      { leaveTypeId: 'lt-1', startDate: '2026-07-20', endDate: '2026-07-21' },
      'emp-1',
      'ws-1',
      db,
    );
    expect(row.status).toBe('approved');
    expect(db.leaveBalance.updateMany).toHaveBeenCalled();
    expect(db.leaveLedgerEntry.create).toHaveBeenCalled();
  });

  it('rejects a request that exceeds the policy cap per request', async () => {
    const db = makeDb({
      policy: {
        id: 'pol-1', workspaceId: 'ws-1', leaveTypeId: 'lt-1', accrualBasis: 'MONTHLY', accrualRate: 2,
        maxBalance: null, appliesToAll: true, employmentTypes: [], departmentIds: [], minTenureMonths: 0,
        waitingPeriodMonths: 0, requiresApproval: true, advanceNoticeDays: null, documentRequiredAfterDays: null,
        maxDaysPerRequest: 1, maxConcurrentOnLeave: null, isActive: true,
      },
    });
    await expect(
      leaveService.create({ leaveTypeId: 'lt-1', startDate: '2026-07-20', endDate: '2026-07-21' }, 'emp-1', 'ws-1', db),
    ).rejects.toThrow(/at most 1 day\(s\) per request/i);
    expect(db.leaveRequest.create).not.toHaveBeenCalled();
  });

  it('rejects a request overlapping one the employee already has (M-1)', async () => {
    const db = makeDb({ overlapping: [{ startDate: d('2026-07-20'), endDate: d('2026-07-24') }] });
    await expect(
      leaveService.create({ leaveTypeId: 'lt-1', startDate: '2026-07-21', endDate: '2026-07-22' }, 'emp-1', 'ws-1', db),
    ).rejects.toThrow(/already have leave booked/i);
  });

  it('rejects an end date before the start date', async () => {
    await expect(
      leaveService.create({ leaveTypeId: 'lt-1', startDate: '2026-07-24', endDate: '2026-07-20' }, 'emp-1', 'ws-1', makeDb()),
    ).rejects.toThrow(/on or after start date/i);
  });
});

describe('LeaveService approval — balance guard (C-2)', () => {
  it('refuses to approve past the remaining balance instead of going negative', async () => {
    const db = makeDb({
      request: leaveRow({ status: 'PENDING_HR', days: 10 }),
      balance: { id: 'bal-1', allocated: 5, used: 3, carryOver: 0, remaining: 2 },
    });
    await expect(
      leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'hr-1', 'all', db),
    ).rejects.toThrow(/insufficient leave balance/i);
    expect(db.leaveBalance.updateMany).not.toHaveBeenCalled();
  });

  it('approves and deducts when the balance covers the request', async () => {
    const db = makeDb({ request: leaveRow({ status: 'PENDING_HR', days: 2 }) });
    const row = await leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'hr-1', 'all', db);
    expect(row.status).toBe('approved');
    expect(db.leaveBalance.updateMany).toHaveBeenCalled();
  });

  it('does not balance-gate an ON_REQUEST type, which carries no standing entitlement', async () => {
    const db = makeDb({
      request: leaveRow({ status: 'PENDING_HR', days: 10 }),
      policy: {
        id: 'pol-1', workspaceId: 'ws-1', leaveTypeId: 'lt-1', accrualBasis: 'ON_REQUEST', accrualRate: null,
        maxBalance: null, appliesToAll: true, employmentTypes: [], departmentIds: [], minTenureMonths: 0,
        waitingPeriodMonths: 0, requiresApproval: true, advanceNoticeDays: null, documentRequiredAfterDays: null,
        maxDaysPerRequest: null, maxConcurrentOnLeave: null, isActive: true,
      },
      balance: { id: 'bal-1', allocated: 0, used: 0, carryOver: 0, remaining: 0 },
    });
    const row = await leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'hr-1', 'all', db);
    expect(row.status).toBe('approved');
    expect(db.leaveBalance.updateMany).not.toHaveBeenCalled();
  });

  it('notifies the requester in-app when their leave is approved (C-3)', async () => {
    const db = makeDb({ request: leaveRow({ status: 'PENDING_HR' }) });
    await leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'hr-1', 'all', db);
    const notif = db.notification.create.mock.calls.at(-1)[0].data;
    expect(notif.userId).toBe('user-1');
    expect(notif.title).toMatch(/approved/i);
  });

  it('notifies the requester in-app when their leave is rejected (C-3)', async () => {
    const db = makeDb({ request: leaveRow({ status: 'PENDING_MANAGER' }) });
    await leaveService.update('lr-1', { status: 'rejected' }, 'ws-1', 'mgr-1', 'team', db);
    const notif = db.notification.create.mock.calls.at(-1)[0].data;
    expect(notif.userId).toBe('user-1');
    expect(notif.title).toMatch(/rejected/i);
  });
});

describe('LeaveService — two-stage approval machine', () => {
  it("a manager's approval clears stage 1 only, moving the request to HR review", async () => {
    const db = makeDb({ request: leaveRow({ status: 'PENDING_MANAGER' }) });
    const row = await leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'mgr-1', 'team', db);
    expect(row.status).toBe('pending_hr');
    expect(db.leaveBalance.updateMany).not.toHaveBeenCalled(); // balance only moves on final approval
  });

  it('HR (all scope) fast-tracks straight from PENDING_MANAGER to APPROVED', async () => {
    const db = makeDb({ request: leaveRow({ status: 'PENDING_MANAGER' }) });
    const row = await leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'hr-1', 'all', db);
    expect(row.status).toBe('approved');
    expect(db.leaveBalance.updateMany).toHaveBeenCalled();
  });

  it('a manager cannot act once the request has reached HR review', async () => {
    const db = makeDb({ request: leaveRow({ status: 'PENDING_HR' }) });
    await expect(
      leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'mgr-1', 'team', db),
    ).rejects.toThrow(/only HR can act on it now/i);
  });

  it('cannot approve a request that is already rejected', async () => {
    const db = makeDb({ request: leaveRow({ status: 'REJECTED' }) });
    await expect(
      leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'hr-1', 'all', db),
    ).rejects.toThrow(/already rejected/i);
  });

  it('a no-op transition re-reads rather than issuing a pointless write (L-5)', async () => {
    const db = makeDb({ request: leaveRow({ status: 'APPROVED' }) });
    const row = await leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'hr-1', 'all', db);
    expect(row.status).toBe('approved');
    expect(db.leaveRequest.update).not.toHaveBeenCalled();
  });
});

describe('LeaveService — ledger-driven balance reversal', () => {
  it('credits the days back when an approved request is cancelled', async () => {
    const db = makeDb({
      request: leaveRow({ status: 'APPROVED' }),
      consumedLedger: { days: -2, year: 2026 },
    });
    await leaveService.cancel('lr-1', false, 'ws-1', db);
    expect(db.leaveBalance.update).toHaveBeenCalled();
    const reversal = db.leaveLedgerEntry.create.mock.calls.at(-1)[0].data;
    expect(reversal.entryType).toBe('REVERSAL');
    expect(reversal.days).toBe(2);
  });

  it('does not double-credit a request that was already reversed', async () => {
    const db = makeDb({
      request: leaveRow({ status: 'APPROVED' }),
      consumedLedger: { days: -2, year: 2026 },
      reversalLedger: { days: 2, year: 2026 },
    });
    await leaveService.cancel('lr-1', false, 'ws-1', db);
    expect(db.leaveBalance.update).not.toHaveBeenCalled();
  });

  it('credits nothing back when the approval never deducted (no consumption entry)', async () => {
    const db = makeDb({ request: leaveRow({ status: 'APPROVED' }), consumedLedger: null });
    await leaveService.cancel('lr-1', false, 'ws-1', db);
    expect(db.leaveBalance.update).not.toHaveBeenCalled();
  });

  it('returns the balance when an approved request is deleted, not just cancelled', async () => {
    const db = makeDb({
      request: leaveRow({ status: 'APPROVED' }),
      consumedLedger: { days: -2, year: 2026 },
    });
    await leaveService.softDelete('lr-1', 'ws-1', db);
    expect(db.leaveBalance.update).toHaveBeenCalled();
  });
});

describe('LeaveService.update — stale day count (M-2)', () => {
  it('recomputes days when the date range is edited', async () => {
    const db = makeDb({ request: leaveRow({ status: 'PENDING_MANAGER' }) });
    // Mon 20th → Fri 24th is 5 working days; the stored count was 2.
    await leaveService.update('lr-1', { startDate: '2026-07-20', endDate: '2026-07-24' }, 'ws-1', 'emp-1', 'own', db);
    const data = db.leaveRequest.update.mock.calls.at(-1)[0].data;
    expect(data.days).toBe(5);
  });

  it('refuses to silently re-date an already-approved request', async () => {
    const db = makeDb({ request: leaveRow({ status: 'APPROVED' }) });
    await expect(
      leaveService.update('lr-1', { startDate: '2026-07-20', endDate: '2026-07-24' }, 'ws-1', 'hr-1', 'all', db),
    ).rejects.toThrow(/cancel this request before changing the dates/i);
  });

  it('leaves days untouched when only the reason is edited', async () => {
    const db = makeDb({ request: leaveRow({ status: 'PENDING_MANAGER' }) });
    await leaveService.update('lr-1', { reason: 'Updated reason' }, 'ws-1', 'emp-1', 'own', db);
    const data = db.leaveRequest.update.mock.calls.at(-1)[0].data;
    expect(data.days).toBeUndefined();
    expect(data.reason).toBe('Updated reason');
  });
});

describe('LeaveService.idsInScope — the guard behind delete/bulk (C-5)', () => {
  it('restricts an own-scope viewer to their own rows', async () => {
    const db = makeDb();
    await leaveService.idsInScope(['lr-1', 'lr-2'], { employeeId: 'emp-1', departmentId: 'dept-1', scope: 'own' }, 'ws-1', db);
    const where = db.leaveRequest.findMany.mock.calls.at(-1)[0].where;
    expect(where.employeeId).toBe('emp-1');
  });

  it('restricts a team-scope viewer to their own and their reports rows', async () => {
    const db = makeDb();
    await leaveService.idsInScope(['lr-1'], { employeeId: 'mgr-1', departmentId: 'dept-1', scope: 'team' }, 'ws-1', db);
    const where = db.leaveRequest.findMany.mock.calls.at(-1)[0].where;
    expect(where.employee.OR).toEqual([{ id: 'mgr-1' }, { managerId: 'mgr-1' }]);
  });

  it('does not narrow at all for an all-scope viewer', async () => {
    const db = makeDb();
    await leaveService.idsInScope(['lr-1'], { employeeId: 'hr-1', departmentId: null, scope: 'all' }, 'ws-1', db);
    const where = db.leaveRequest.findMany.mock.calls.at(-1)[0].where;
    expect(where.employeeId).toBeUndefined();
    expect(where.employee).toBeUndefined();
  });
});


describe('LeaveService — atomic transitions', () => {
  it('does not debit twice after a competing approval commits', async () => {
    const db = makeDb({ request: leaveRow({ status: 'PENDING_HR' }) });
    let attempts = 0;
    db.$transaction = mock(async (work: any, options: any) => {
      expect(options.isolationLevel).toBe('Serializable');
      if (attempts++ === 0) {
        db.leaveRequest.findFirst = mock(async () => leaveRow({ status: 'APPROVED' }));
        db.leaveRequest.findFirstOrThrow = mock(async () => leaveRow({ status: 'APPROVED' }));
        throw Object.assign(new Error('conflict'), { code: 'P2034' });
      }
      return work(db);
    });
    const row = await leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'hr-1', 'all', db);
    expect(row.status).toBe('approved');
    expect(db.leaveBalance.updateMany).not.toHaveBeenCalled();
    expect(db.leaveLedgerEntry.create).not.toHaveBeenCalled();
  });

  it('refuses a debit when the conditional balance update loses a race', async () => {
    const db = makeDb({ request: leaveRow({ status: 'PENDING_HR' }) });
    db.leaveBalance.updateMany = mock(async () => ({ count: 0 }));
    await expect(leaveService.update('lr-1', { status: 'approved' }, 'ws-1', 'hr-1', 'all', db)).rejects.toThrow(/insufficient leave balance/i);
    expect(db.leaveLedgerEntry.create).not.toHaveBeenCalled();
    expect(db.leaveRequest.update).not.toHaveBeenCalled();
  });

  it('does not credit an already cancelled request again', async () => {
    const db = makeDb({ request: leaveRow({ status: 'CANCELLED' }), consumedLedger: { days: -2, year: 2026 } });
    await leaveService.cancel('lr-1', false, 'ws-1', db);
    expect(db.leaveBalance.update).not.toHaveBeenCalled();
    expect(db.leaveLedgerEntry.create).not.toHaveBeenCalled();
  });

  it('archives an approved request as cancelled so restoring cannot reuse its refunded approval', async () => {
    const db = makeDb({ request: leaveRow({ status: 'APPROVED' }), consumedLedger: { days: -2, year: 2026 } });
    await leaveService.softDelete('lr-1', 'ws-1', db);
    expect(db.leaveRequest.update.mock.calls.at(-1)[0].data.status).toBe('CANCELLED');
    expect(db.leaveBalance.update).toHaveBeenCalledTimes(1);
  });
});
