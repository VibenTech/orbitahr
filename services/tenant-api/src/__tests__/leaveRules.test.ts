import { describe, it, expect, mock } from 'bun:test';
import {
  assertLeavePolicy,
  assertNoOverlap,
  countLeaveDays,
  isBalanceTracked,
  resolveLeavePolicy,
  type LeaveRuleEmployee,
} from '../services/leaveRules';

/* Fixed calendar anchors (verified weekdays):
   2026-07-17 Fri · 07-18 Sat · 07-19 Sun · 07-20 Mon · 07-24 Fri */

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function makeDb(overrides: Record<string, any> = {}) {
  const base = {
    workspace: { findUnique: mock(async () => ({ timezone: null })) },
    attendancePolicy: { findFirst: mock(async () => ({ workingDays: 'mon,tue,wed,thu,fri' })) },
    tenantConfig: { findFirst: mock(async () => ({ workingDays: 'mon,tue,wed,thu,fri' })) },
    holiday: { findMany: mock(async () => []) },
    leavePolicy: { findMany: mock(async () => []) },
    leaveRequest: { findMany: mock(async () => []), findFirst: mock(async () => null) },
  };
  return { ...base, ...overrides } as any;
}

/** A policy row with every rule off by default — tests switch on one at a time. */
function policy(overrides: Record<string, any> = {}) {
  return {
    id: 'pol-1',
    workspaceId: 'ws-1',
    leaveTypeId: 'lt-1',
    accrualBasis: 'MONTHLY',
    accrualRate: 2,
    maxBalance: null,
    appliesToAll: true,
    employmentTypes: [],
    departmentIds: [],
    minTenureMonths: 0,
    waitingPeriodMonths: 0,
    requiresApproval: true,
    advanceNoticeDays: null,
    documentRequiredAfterDays: null,
    maxDaysPerRequest: null,
    maxConcurrentOnLeave: null,
    isActive: true,
    ...overrides,
  } as any;
}

const employee: LeaveRuleEmployee = {
  id: 'emp-1',
  startDate: d('2020-01-01'), // long-tenured by default
  employmentType: 'FULL_TIME',
  departmentId: 'dept-1',
};

const request = (overrides: Record<string, any> = {}) => ({
  leaveTypeId: 'lt-1',
  leaveTypeName: 'Annual Leave',
  startDate: d('2026-07-20'),
  endDate: d('2026-07-20'),
  days: 1,
  ...overrides,
});

/** N days from today, as a UTC-midnight Date — for notice/tenure rules measured against "now". */
function daysFromNow(n: number): Date {
  const now = new Date();
  const base = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(base + n * 86_400_000);
}

describe('countLeaveDays — working-day and holiday aware (H-1)', () => {
  it('charges a Fri→Mon request as 2 working days, not 4 calendar days', async () => {
    const days = await countLeaveDays(d('2026-07-17'), d('2026-07-20'), false, 'ws-1', makeDb());
    expect(days).toBe(2);
  });

  it('skips a public holiday falling inside the range', async () => {
    const db = makeDb({
      holiday: { findMany: mock(async () => [{ date: d('2026-07-21') }]) },
    });
    // Mon 20th → Wed 22nd is 3 working days, minus the holiday on Tue 21st.
    const days = await countLeaveDays(d('2026-07-20'), d('2026-07-22'), false, 'ws-1', db);
    expect(days).toBe(2);
  });

  it('honours a workspace working week that includes Saturday', async () => {
    const db = makeDb({
      attendancePolicy: { findFirst: mock(async () => ({ workingDays: 'mon,tue,wed,thu,fri,sat' })) },
    });
    const days = await countLeaveDays(d('2026-07-17'), d('2026-07-20'), false, 'ws-1', db);
    expect(days).toBe(3); // Fri + Sat + Mon
  });

  it('falls back to TenantConfig when no attendance policy exists', async () => {
    const db = makeDb({
      attendancePolicy: { findFirst: mock(async () => null) },
      tenantConfig: { findFirst: mock(async () => ({ workingDays: 'mon,tue,wed,thu' })) },
    });
    const days = await countLeaveDays(d('2026-07-17'), d('2026-07-20'), false, 'ws-1', db);
    expect(days).toBe(0.5 + 0.5); // Fri excluded, Mon counts → 1
  });

  it('deducts half a day for a half-day request', async () => {
    const days = await countLeaveDays(d('2026-07-20'), d('2026-07-20'), true, 'ws-1', makeDb());
    expect(days).toBe(0.5);
  });

  it('rejects a range that lands entirely on a weekend', async () => {
    await expect(countLeaveDays(d('2026-07-18'), d('2026-07-19'), false, 'ws-1', makeDb())).rejects.toThrow(
      /no working days/i,
    );
  });
});

describe('resolveLeavePolicy', () => {
  it('prefers the workspace policy over the tenant-wide default', async () => {
    const db = makeDb({
      leavePolicy: {
        findMany: mock(async () => [
          { id: 'tenant', workspaceId: null },
          { id: 'ws', workspaceId: 'ws-1' },
        ]),
      },
    });
    const resolved = await resolveLeavePolicy('lt-1', 'ws-1', db);
    expect(resolved?.id).toBe('ws');
  });

  it('falls back to the tenant-wide default when no workspace policy exists', async () => {
    const db = makeDb({
      leavePolicy: { findMany: mock(async () => [{ id: 'tenant', workspaceId: null }]) },
    });
    const resolved = await resolveLeavePolicy('lt-1', 'ws-1', db);
    expect(resolved?.id).toBe('tenant');
  });
});

describe('isBalanceTracked', () => {
  it('treats ON_REQUEST (unpaid, case-by-case) as carrying no standing balance', () => {
    expect(isBalanceTracked(policy({ accrualBasis: 'ON_REQUEST' }))).toBe(false);
  });

  it('treats an unconfigured leave type as carrying no standing balance', () => {
    expect(isBalanceTracked(null)).toBe(false);
  });

  it('treats accruing types as balance-tracked', () => {
    expect(isBalanceTracked(policy({ accrualBasis: 'MONTHLY' }))).toBe(true);
    expect(isBalanceTracked(policy({ accrualBasis: 'UPFRONT' }))).toBe(true);
  });
});

describe('assertLeavePolicy — the rules the UI advertises (C-1)', () => {
  it('allows anything when no policy is configured', async () => {
    await expect(assertLeavePolicy(null, employee, request(), 'ws-1', makeDb())).resolves.toBeUndefined();
  });

  it('enforces waitingPeriodMonths against tenure at the leave start date', async () => {
    const newHire = { ...employee, startDate: daysFromNow(-30) };
    await expect(
      assertLeavePolicy(policy({ waitingPeriodMonths: 6 }), newHire, request({ startDate: daysFromNow(7) }), 'ws-1', makeDb()),
    ).rejects.toThrow(/after 6 month/i);
  });

  it('allows a request once the waiting period has elapsed', async () => {
    await expect(
      assertLeavePolicy(policy({ waitingPeriodMonths: 6 }), employee, request(), 'ws-1', makeDb()),
    ).resolves.toBeUndefined();
  });

  it('enforces advanceNoticeDays', async () => {
    await expect(
      assertLeavePolicy(policy({ advanceNoticeDays: 7 }), employee, request({ startDate: daysFromNow(2) }), 'ws-1', makeDb()),
    ).rejects.toThrow(/at least 7 day\(s\) in advance/i);
  });

  it('enforces maxDaysPerRequest', async () => {
    await expect(
      assertLeavePolicy(policy({ maxDaysPerRequest: 5 }), employee, request({ days: 300 }), 'ws-1', makeDb()),
    ).rejects.toThrow(/at most 5 day\(s\) per request/i);
  });

  it('enforces the employment-type audience when appliesToAll is off', async () => {
    const intern = { ...employee, employmentType: 'INTERN' as const };
    await expect(
      assertLeavePolicy(
        policy({ appliesToAll: false, employmentTypes: ['FULL_TIME'] }),
        intern,
        request(),
        'ws-1',
        makeDb(),
      ),
    ).rejects.toThrow(/not available to intern employees/i);
  });

  it('enforces the department audience when appliesToAll is off', async () => {
    await expect(
      assertLeavePolicy(
        policy({ appliesToAll: false, departmentIds: ['dept-other'] }),
        employee,
        request(),
        'ws-1',
        makeDb(),
      ),
    ).rejects.toThrow(/not available to your department/i);
  });

  it('requires a supporting document past documentRequiredAfterDays', async () => {
    await expect(
      assertLeavePolicy(policy({ documentRequiredAfterDays: 3 }), employee, request({ days: 4 }), 'ws-1', makeDb()),
    ).rejects.toThrow(/requires a supporting document/i);
  });

  it('accepts a long request once the supporting document is attached', async () => {
    await expect(
      assertLeavePolicy(
        policy({ documentRequiredAfterDays: 3 }),
        employee,
        request({ days: 4, documentUrl: 'https://cdn.example.com/note.pdf' }),
        'ws-1',
        makeDb(),
      ),
    ).resolves.toBeUndefined();
  });

  it('enforces maxConcurrentOnLeave against others already booked over the range', async () => {
    const db = makeDb({
      leaveRequest: {
        findMany: mock(async () => [{ employeeId: 'emp-2' }, { employeeId: 'emp-3' }]),
        findFirst: mock(async () => null),
      },
    });
    await expect(
      assertLeavePolicy(policy({ maxConcurrentOnLeave: 2 }), employee, request(), 'ws-1', db),
    ).rejects.toThrow(/capped at 2 employee/i);
  });

  it('allows the request when the concurrency cap still has room', async () => {
    const db = makeDb({
      leaveRequest: { findMany: mock(async () => [{ employeeId: 'emp-2' }]), findFirst: mock(async () => null) },
    });
    await expect(
      assertLeavePolicy(policy({ maxConcurrentOnLeave: 2 }), employee, request(), 'ws-1', db),
    ).resolves.toBeUndefined();
  });
});

describe('assertNoOverlap — double-booking (M-1)', () => {
  it('rejects a request overlapping leave the employee already has booked', async () => {
    const db = makeDb({
      leaveRequest: {
        findMany: mock(async () => []),
        findFirst: mock(async () => ({ startDate: d('2026-07-20'), endDate: d('2026-07-24') })),
      },
    });
    await expect(assertNoOverlap('emp-1', d('2026-07-22'), d('2026-07-23'), 'ws-1', db)).rejects.toThrow(
      /already have leave booked/i,
    );
  });

  it('allows a non-overlapping request', async () => {
    await expect(assertNoOverlap('emp-1', d('2026-07-20'), d('2026-07-24'), 'ws-1', makeDb())).resolves.toBeUndefined();
  });
});
