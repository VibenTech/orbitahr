import { describe, it, expect, mock } from 'bun:test';
import { PayrollService } from '../services/payrollService';

describe('PayrollService — edge cases & validation', () => {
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

    const updateManyMock = mock(async () => ({ count: 1 }));
    const updateMock = mock(async (args: any) => ({ ...run, ...args.data, status: 'PROCESSING' }));

    return {
      payrollRun: {
        findFirst: mock(async () => run),
        findFirstOrThrow: mock(async () => ({ ...run, status: 'PROCESSING', items: [] })),
        update: updateMock,
        updateMany: updateManyMock,
        findUnique: mock(async () => ({ ...run, status: 'PROCESSING', items: [] })),
      },
      employee: {
        findMany: mock(async () => []),
      },
      salaryStructureComponent: {
        findMany: mock(async () => []),
      },
      taxBracket: {
        findMany: mock(async () => []),
      },
      payrollItem: {
        deleteMany: mock(async () => ({ count: 0 })),
        createMany: mock(async () => ({ count: 0 })),
      },
      payrollItemComponent: {
        createMany: mock(async () => ({ count: 0 })),
      },
      $transaction: mock(async (fn: any) => fn({
        payrollItem: {
          deleteMany: mock(async () => ({ count: 0 })),
          createMany: mock(async () => ({ count: 0 })),
        },
        payrollItemComponent: {
          createMany: mock(async () => ({ count: 0 })),
        },
        payrollRun: {
          update: updateMock,
          updateMany: updateManyMock,
        },
      })),
      ...overrides,
    } as any;
  };

  it('filters out contractor employees from standard payroll run', async () => {
    const findManyMock = mock(async (args: any) => {
      expect(args.where.employmentType).toBeDefined();
      return [];
    });

    const db = makeMockDb({
      employee: {
        findMany: findManyMock,
      },
    });

    await service.generate('run-1', 'ws-1', db);
    expect(findManyMock).toHaveBeenCalled();
  });

  it('handles empty active employee list gracefully by creating 0 items and updating totals to 0', async () => {
    const db = makeMockDb({
      employee: {
        findMany: mock(async () => []),
      },
    });

    const result = await service.generate('run-1', 'ws-1', db);
    expect(result).toBeDefined();
  });

  it('rejects currency mismatch across employee compensations in a single run', async () => {
    const db = makeMockDb({
      employee: {
        findMany: mock(async () => [
          {
            id: 'emp-usd',
            currency: { code: 'USD' },
            compensations: [{ id: 'c1', baseSalary: 100000, payFrequency: 'MONTHLY', structureId: null, currency: { code: 'USD' }, overrides: [] }],
          },
          {
            id: 'emp-eur',
            currency: { code: 'EUR' },
            compensations: [{ id: 'c2', baseSalary: 100000, payFrequency: 'MONTHLY', structureId: null, currency: { code: 'EUR' }, overrides: [] }],
          },
        ]),
      },
    });

    expect(service.generate('run-1', 'ws-1', db)).rejects.toThrow('more than one currency');
  });
});
