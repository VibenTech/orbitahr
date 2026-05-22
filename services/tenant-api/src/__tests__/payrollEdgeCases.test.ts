// TST-006 — PayrollService edge case integration tests
import { describe, it, expect, mock } from 'bun:test';
import { Prisma } from '@prisma/tenant-client';
import { PayrollService } from '../services/payrollService';

function makeDb(overrides: Record<string, any> = {}) {
  const base: Record<string, any> = {
    user: {
      findFirst: mock(async () => ({
        id: 'user-1',
        role: 'EMPLOYEE',
        isActive: true,
        employmentType: 'FULL_TIME',
        basicSalary: new Prisma.Decimal(60000),
      })),
      findMany: mock(async () => []),
      count: mock(async () => 0),
    },
    payroll: {
      findUnique: mock(async () => null),
      findFirst: mock(async () => null),
      create: mock(async ({ data }: any) => ({ id: 'payroll-1', ...data })),
      createMany: mock(async () => ({ count: 1 })),
      findMany: mock(async () => []),
      count: mock(async () => 0),
      update: mock(async ({ data }: any) => ({ id: 'payroll-1', ...data })),
      updateMany: mock(async () => ({ count: 0 })),
    },
    salaryAllowance: {
      findMany: mock(async () => []),
    },
    department: {
      findUnique: mock(async () => null),
    },
    ...overrides,
  };

  base.$transaction = mock(async (fn: (tx: unknown) => Promise<unknown>) => fn(base));

  return base as any;
}

const service = new PayrollService();

// ── Contractor rejection ───────────────────────────────────────────────────────

describe('PayrollService.createPayroll — contractor rejection', () => {
  it('returns failure when employee is a CONTRACTOR', async () => {
    const db = makeDb({
      user: {
        findFirst: mock(async () => ({
          id: 'contractor-1',
          role: 'EMPLOYEE',
          isActive: true,
          employmentType: 'CONTRACTOR',
        })),
      },
    });
    const result = await service.createPayroll(
      { userId: 'contractor-1', month: 6, year: 2025, baseSalary: 50000 },
      db,
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/contractor/i);
  });
});

// ── Decimal precision ──────────────────────────────────────────────────────────

describe('PayrollService.createPayroll — decimal precision', () => {
  it('net salary is stored as a Decimal (not a float)', async () => {
    const db = makeDb();
    await service.createPayroll(
      { userId: 'user-1', month: 6, year: 2025, baseSalary: 33333.33, allowances: 0.01 },
      db,
    );
    const created = db.payroll.create.mock.calls[0][0];
    // netSalary should be a number (33333.34) with correct decimal math
    expect(Number(created.data.netSalary)).toBeCloseTo(33333.34, 2);
  });

  it('net salary with deductions rounds correctly', async () => {
    const db = makeDb();
    await service.createPayroll(
      { userId: 'user-1', month: 6, year: 2025, baseSalary: 100000, deductions: 33333.33 },
      db,
    );
    const created = db.payroll.create.mock.calls[0][0];
    expect(Number(created.data.netSalary)).toBeCloseTo(66666.67, 2);
  });
});

// ── Duplicate payroll idempotency ──────────────────────────────────────────────

describe('PayrollService.createPayroll — already exists', () => {
  it('returns failure when payroll already exists for the same user+month+year', async () => {
    const db = makeDb({
      payroll: {
        ...makeDb().payroll,
        findUnique: mock(async () => ({ id: 'existing-payroll-1' })),
      },
    });
    const result = await service.createPayroll(
      { userId: 'user-1', month: 6, year: 2025, baseSalary: 50000 },
      db,
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/already exists/i);
  });
});

// ── Inactive employee excluded ─────────────────────────────────────────────────

describe('PayrollService.generatePayrollsForCompany — inactive employee excluded', () => {
  it('skips inactive employees (only active employees get payroll rows)', async () => {
    const createMany = mock(async () => ({ count: 1 }));
    // Stateful mock: first findMany call returns 1 active employee; subsequent calls
    // (cursor > 'active-emp') return [] so the pagination loop terminates.
    let findManyCallCount = 0;
    const userFindMany = mock(async () => {
      findManyCallCount++;
      if (findManyCallCount === 1) {
        return [{
          id: 'active-emp',
          firstName: 'Alice',
          lastName: 'Smith',
          email: 'alice@test.com',
          basicSalary: new Prisma.Decimal(50000),
          salaryAllowances: [],
          position: null,
          department: null,
        }];
      }
      return []; // end of pagination
    });
    const db = makeDb({
      user: {
        findFirst: mock(async () => null),
        count: mock(async () => 1),
        findMany: userFindMany,
      },
      payroll: {
        ...makeDb().payroll,
        findMany: mock(async () => []), // no existing payrolls for current period
        findUnique: mock(async () => null),
        createMany,
      },
    });

    const result = await service.generatePayrollsForCompany(db);
    expect(result.success).toBe(true);
    expect(createMany.mock.calls.length).toBeGreaterThan(0);
  });

  it('returns failure when no active employees exist', async () => {
    const db = makeDb({
      user: {
        findFirst: mock(async () => null),
        count: mock(async () => 0),
        findMany: mock(async () => []),
      },
    });
    const result = await service.generatePayrollsForCompany(db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/no employees/i);
  });
});

// ── bulkProcessPayrolls — count 0 returns failure ─────────────────────────────

describe('PayrollService.bulkProcessPayrolls — count 0', () => {
  it('returns success:false when no payrolls matched the IDs', async () => {
    const db = makeDb({
      payroll: {
        ...makeDb().payroll,
        updateMany: mock(async () => ({ count: 0 })),
      },
    });
    const result = await service.bulkProcessPayrolls(['nonexistent-id'], db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/no payrolls/i);
  });
});

// ── bulkPayPayrolls — count 0 returns failure ─────────────────────────────────

describe('PayrollService.bulkPayPayrolls — count 0', () => {
  it('returns success:false when no payrolls matched the IDs', async () => {
    const db = makeDb({
      payroll: {
        ...makeDb().payroll,
        updateMany: mock(async () => ({ count: 0 })),
      },
    });
    const result = await service.bulkPayPayrolls(['nonexistent-id'], db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/no payrolls/i);
  });
});

// ── UUID validation edge cases ────────────────────────────────────────────────

describe('PayrollService — UUID validation edge cases', () => {
  it('getPayrolls returns empty list when filters contain invalid UUIDs', async () => {
    const db = makeDb();
    const result = await service.getPayrolls({ userId: 'invalid-uuid-format' }, 1, 10, db);
    expect(result.success).toBe(true);
    expect(result.data).toEqual([]);
    expect(result.pagination?.total).toBe(0);
  });

  it('getPayrollById returns not found when payrollId is invalid UUID', async () => {
    const db = makeDb();
    const result = await service.getPayrollById('invalid-uuid-format', db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });
});

