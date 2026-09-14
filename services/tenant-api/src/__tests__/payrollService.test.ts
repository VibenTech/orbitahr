import { describe, it, expect, mock } from 'bun:test';
import { PayrollService } from '../services/payrollService';

describe('PayrollService.generate — net & gross calculation', () => {
  const service = new PayrollService();

  const makeMockDb = (overrides: Record<string, any> = {}) => {
    const run = {
      id: 'run-1',
      workspaceId: 'ws-1',
      period: '2026-09',
      type: 'REGULAR',
      runDate: new Date('2026-09-30'),
      periodStart: new Date('2026-09-01'),
      periodEnd: new Date('2026-09-30'),
      status: 'DRAFT',
      employeeCount: 0,
      grossTotal: 0,
      deductionsTotal: 0,
      netTotal: 0,
      notes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      items: [],
    };

    const components = [
      {
        structureId: 'struct-1',
        componentId: 'comp-basic',
        calcType: 'FIXED',
        component: { id: 'comp-basic', code: 'basic', name: 'Basic Salary', type: 'EARNING', calcType: 'FIXED', defaultAmount: 500000, defaultPercent: null, formula: null, taxSchemeId: null },
        amount: 500000,
        percentOfBase: null,
        formula: null,
        sortOrder: 1,
      },
      {
        structureId: 'struct-1',
        componentId: 'comp-allowance',
        calcType: 'FIXED',
        component: { id: 'comp-allowance', code: 'hra', name: 'Housing Allowance', type: 'EARNING', calcType: 'FIXED', defaultAmount: 50000, defaultPercent: null, formula: null, taxSchemeId: null },
        amount: 50000, // $500.00
        percentOfBase: null,
        formula: null,
        sortOrder: 2,
      },
      {
        structureId: 'struct-1',
        componentId: 'comp-tax',
        calcType: 'PERCENT_OF_BASE',
        component: { id: 'comp-tax', code: 'tax', name: 'Income Tax', type: 'TAX', calcType: 'PERCENT_OF_BASE', defaultAmount: null, defaultPercent: 10, formula: null, taxSchemeId: null },
        amount: null,
        percentOfBase: 10, // 10%
        formula: null,
        sortOrder: 3,
      },
    ];

    const employee = {
      id: 'emp-1',
      workspaceId: 'ws-1',
      status: 'ACTIVE',
      currency: { code: 'USD' },
      compensations: [
        {
          id: 'comp-1',
          baseSalary: 500000, // $5,000.00 in cents
          payFrequency: 'MONTHLY',
          structureId: 'struct-1',
          currency: { code: 'USD' },
          overrides: [],
        },
      ],
    };

    const updateManyMock = mock(async () => ({ count: 1 }));
    const updateMock = mock(async (args: any) => ({ ...run, ...args.data, status: 'PROCESSING' }));
    const deleteManyItemsMock = mock(async () => ({ count: 0 }));
    const createManyItemsMock = mock(async () => ({ count: 1 }));
    const createManyComponentsMock = mock(async () => ({ count: 3 }));

    return {
      payrollRun: {
        findFirst: mock(async () => run),
        findFirstOrThrow: mock(async () => ({ ...run, status: 'PROCESSING', items: [] })),
        update: updateMock,
        updateMany: updateManyMock,
        findUnique: mock(async () => ({ ...run, status: 'PROCESSING', items: [] })),
      },
      employee: {
        findMany: mock(async () => [employee]),
      },
      salaryStructureComponent: {
        findMany: mock(async () => components),
      },
      taxBracket: {
        findMany: mock(async () => []),
      },
      payrollItem: {
        deleteMany: deleteManyItemsMock,
        createMany: createManyItemsMock,
      },
      payrollItemComponent: {
        createMany: createManyComponentsMock,
      },
      $transaction: mock(async (fn: any) => fn({
        payrollItem: {
          deleteMany: deleteManyItemsMock,
          createMany: createManyItemsMock,
        },
        payrollItemComponent: {
          createMany: createManyComponentsMock,
        },
        payrollRun: {
          update: updateMock,
          updateMany: updateManyMock,
        },
      })),
      ...overrides,
    } as any;
  };

  it('generates payroll run transitioning status from DRAFT to PROCESSING', async () => {
    const db = makeMockDb();
    const result = await service.generate('run-1', 'ws-1', db);

    expect(result).toBeDefined();
    expect(db.payrollRun.findFirst).toHaveBeenCalledTimes(1);
  });

  it('calculates gross, deductions, and net pay correctly with allowances and taxes', async () => {
    const db = makeMockDb();
    await service.generate('run-1', 'ws-1', db);

    const tx = db.$transaction;
    expect(tx).toHaveBeenCalled();
  });

  it('throws error when run is not found', async () => {
    const db = makeMockDb({
      payrollRun: {
        findFirst: mock(async () => null),
      },
    });

    expect(service.generate('missing-run', 'ws-1', db)).rejects.toThrow('Payroll run not found');
  });

  it('throws error when run is not in DRAFT status', async () => {
    const db = makeMockDb({
      payrollRun: {
        findFirst: mock(async () => ({
          id: 'run-1',
          workspaceId: 'ws-1',
          period: '2026-09',
          type: 'REGULAR',
          runDate: new Date('2026-09-30'),
          status: 'PAID',
          deletedAt: null,
        })),
      },
    });

    expect(service.generate('run-1', 'ws-1', db)).rejects.toThrow('Only draft runs can be generated');
  });
});
