import { describe, it, expect, mock } from 'bun:test';
import { Prisma } from '@prisma/tenant-client';
import { PayrollService } from '../services/payrollService';

function makeDb(overrides: Record<string, any> = {}) {
  const db: Record<string, any> = {
    user: {
      findFirst: mock(async () => ({ id: 'user-1', role: 'EMPLOYEE', isActive: true })),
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

  db.$transaction = mock(async (fn: (tx: unknown) => Promise<unknown>) => fn(db));

  return db as any;
}

const service = new PayrollService();

describe('PayrollService.createPayroll — net salary calculation', () => {
  it('net = baseSalary when no other components', async () => {
    const db = makeDb();
    await service.createPayroll({ userId: 'user-1', month: 1, year: 2024, baseSalary: 50000 }, db);
    const created = db.payroll.create.mock.calls[0][0];
    expect(Number(created.data.netSalary)).toBe(50000);
  });

  it('net = baseSalary + allowances - deductions', async () => {
    const db = makeDb();
    await service.createPayroll(
      { userId: 'user-1', month: 1, year: 2024, baseSalary: 50000, allowances: 5000, deductions: 3000 },
      db,
    );
    const created = db.payroll.create.mock.calls[0][0];
    expect(Number(created.data.netSalary)).toBe(52000);
  });

  it('net includes overtime and bonus', async () => {
    const db = makeDb();
    await service.createPayroll(
      { userId: 'user-1', month: 1, year: 2024, baseSalary: 50000, overtime: 2000, bonus: 1000 },
      db,
    );
    const created = db.payroll.create.mock.calls[0][0];
    expect(Number(created.data.netSalary)).toBe(53000);
  });

  it('net = baseSalary + allowances + overtime + bonus - deductions (all components)', async () => {
    const db = makeDb();
    await service.createPayroll(
      { userId: 'user-1', month: 1, year: 2024, baseSalary: 50000, allowances: 5000, overtime: 2000, bonus: 1000, deductions: 3000 },
      db,
    );
    const created = db.payroll.create.mock.calls[0][0];
    expect(Number(created.data.netSalary)).toBe(55000);
  });

  it('saves status as PENDING', async () => {
    const db = makeDb();
    await service.createPayroll({ userId: 'user-1', month: 1, year: 2024, baseSalary: 40000 }, db);
    const created = db.payroll.create.mock.calls[0][0];
    expect(created.data.status).toBe('PENDING');
  });
});

describe('PayrollService.createPayroll — guard clauses', () => {
  it('returns failure when user does not exist', async () => {
    const db = makeDb({ user: { findFirst: mock(async () => null) } });
    const result = await service.createPayroll(
      { userId: 'unknown', month: 1, year: 2024, baseSalary: 50000 },
      db,
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/not found/i);
  });

  it('returns failure when payroll already exists for the same period', async () => {
    const db = makeDb({
      payroll: {
        ...makeDb().payroll,
        findUnique: mock(async () => ({ id: 'existing-payroll' })),
      },
    });
    const result = await service.createPayroll(
      { userId: 'user-1', month: 1, year: 2024, baseSalary: 50000 },
      db,
    );
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/already exists/i);
  });
});

describe('PayrollService.getPayrolls — pagination shape', () => {
  it('returns pagination object on success', async () => {
    const db = makeDb({
      payroll: {
        ...makeDb().payroll,
        findMany: mock(async () => [{ id: 'p1', userId: 'user-1', month: 1, year: 2024, netSalary: 50000 }]),
        count: mock(async () => 1),
      },
    });
    const result = await service.getPayrolls({}, 1, 10, db);
    expect(result.success).toBe(true);
    expect((result as any).pagination).toBeDefined();
    expect((result as any).pagination.total).toBe(1);
    expect((result as any).pagination.page).toBe(1);
    expect((result as any).pagination.limit).toBe(10);
    expect((result as any).pagination.totalPages).toBe(1);
  });
});

describe('PayrollService.generatePayrollsForCompany', () => {
  it('returns failure when no eligible employees', async () => {
    const db = makeDb({
      user: {
        ...makeDb().user,
        count: mock(async () => 0),
        findMany: mock(async () => []),
      },
    });
    const result = await service.generatePayrollsForCompany(db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/No employees found to generate payrolls/i);
  });

  it('creates payroll rows for employees missing a row for the period', async () => {
    const employee = {
      id: 'e1',
      firstName: 'A',
      lastName: 'B',
      email: 'a@b.com',
      basicSalary: new Prisma.Decimal(5000),
      salaryAllowances: [],
      position: null,
      department: null,
    };
    const createMany = mock(async () => ({ count: 1 }));
    let findManyCallCount = 0;
    const db = makeDb({
      user: {
        ...makeDb().user,
        count: mock(async () => 1),
        findMany: mock(async () => {
          findManyCallCount++;
          if (findManyCallCount === 1) {
            return [employee];
          }
          return [];
        }),
      },
      payroll: {
        ...makeDb().payroll,
        findMany: mock(async ({ where }: any) => {
          const userIdIn = where?.userId?.in ?? [];
          if (Array.isArray(userIdIn) && userIdIn.includes('e1')) {
            return [
              {
                id: 'p-new',
                userId: 'e1',
                month: where.month,
                year: where.year,
                baseSalary: new Prisma.Decimal(5000),
                allowances: new Prisma.Decimal(0),
                deductions: new Prisma.Decimal(0),
                netSalary: new Prisma.Decimal(5000),
              },
            ];
          }
          return [];
        }),
        createMany,
      },
    });
    const result = await service.generatePayrollsForCompany(db);
    expect(result.success).toBe(true);
    expect(createMany).toHaveBeenCalled();
    expect((result as any).data.generated).toBe(1);
  });
});

describe('PayrollService.processPayrollsForCompany', () => {
  it('returns failure when no pending payrolls for the payroll period', async () => {
    const db = makeDb({
      payroll: {
        ...makeDb().payroll,
        updateMany: mock(async () => ({ count: 0 })),
      },
    });
    const result = await service.processPayrollsForCompany(db);
    expect(result.success).toBe(false);
    expect(result.message).toMatch(/No pending payrolls/i);
  });

  it('completes when payrolls transition with no recipients to email', async () => {
    const db = makeDb({
      payroll: {
        ...makeDb().payroll,
        updateMany: mock(async () => ({ count: 1 })),
        findMany: mock(async () => []),
      },
    });
    const result = await service.processPayrollsForCompany(db);
    expect(result.success).toBe(true);
    expect((result as any).data.processed).toBe(0);
    expect((result as any).data.emailsSent).toBe(0);
  });
});
