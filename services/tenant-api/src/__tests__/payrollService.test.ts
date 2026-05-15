import { describe, it, expect, mock } from 'bun:test';
import { PayrollService } from '../services/payrollService';

function makeDb(overrides: Record<string, any> = {}) {
  return {
    user: {
      findFirst: mock(async () => ({ id: 'user-1', role: 'EMPLOYEE', isActive: true })),
      findMany: mock(async () => []),
    },
    payroll: {
      findUnique: mock(async () => null),
      findFirst: mock(async () => null),
      create: mock(async ({ data }: any) => ({ id: 'payroll-1', ...data })),
      findMany: mock(async () => []),
      count: mock(async () => 0),
      update: mock(async ({ data }: any) => ({ id: 'payroll-1', ...data })),
    },
    salaryAllowance: {
      findMany: mock(async () => []),
    },
    department: {
      findUnique: mock(async () => null),
    },
    ...overrides,
  } as any;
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
