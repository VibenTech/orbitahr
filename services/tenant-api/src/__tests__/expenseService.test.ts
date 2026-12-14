import { describe, it, expect, mock } from 'bun:test';
import { expenseService, type ExpenseViewer } from '../services/expenseService';

function makeMockDb(overrides: Record<string, any> = {}) {
  const dummyExpense = {
    id: 'exp-1',
    workspaceId: 'ws-1',
    employeeId: 'emp-1',
    categoryId: 'cat-1',
    amount: 15000, // $150.00
    currencyId: 'curr-1',
    date: new Date('2026-07-10'),
    merchant: 'Acme Hotel',
    description: 'Travel stay',
    hasReceipt: true,
    receiptUrl: 'https://cdn.example.com/receipt.pdf',
    status: 'PENDING' as const,
    project: 'Project Alpha',
    createdAt: new Date('2026-07-10'),
    updatedAt: new Date('2026-07-10'),
    deletedAt: null,
    employee: { id: 'emp-1', firstName: 'John', lastName: 'Doe', departmentId: 'dept-1', managerId: 'mgr-1' },
    category: { id: 'cat-1', name: 'Travel', code: 'travel' },
    currency: { id: 'curr-1', code: 'USD', symbol: '$' },
  };

  const base = {
    expense: {
      findMany: mock(async () => [dummyExpense]),
      findFirst: mock(async ({ where }: any) => {
        if (where.id === 'non-existent') return null;
        return dummyExpense;
      }),
      create: mock(async ({ data }: any) => ({ ...dummyExpense, ...data, id: 'exp-new' })),
      update: mock(async ({ where, data }: any) => ({ ...dummyExpense, ...data, id: where.id })),
      updateMany: mock(async () => ({ count: 2 })),
      groupBy: mock(async () => []),
      aggregate: mock(async () => ({ _sum: { amount: 15000 }, _count: { _all: 1 } })),
    },
    expenseCategory: {
      findFirst: mock(async () => ({ id: 'cat-1', name: 'Travel', code: 'travel' })),
      findMany: mock(async () => [{ id: 'cat-1', name: 'Travel' }]),
    },
    currency: {
      findFirst: mock(async () => ({ id: 'curr-1', code: 'USD', symbol: '$' })),
    },
    workspace: { findUnique: mock(async () => ({ timezone: 'UTC' })) },
    tenantConfig: { findFirst: mock(async () => null) },
  };
  return { ...base, ...overrides } as any;
}

const allViewer: ExpenseViewer = { employeeId: 'emp-1', departmentId: 'dept-1', scope: 'all' };
const ownViewer: ExpenseViewer = { employeeId: 'emp-1', departmentId: 'dept-1', scope: 'own' };

describe('ExpenseService', () => {
  it('list queries expenses by workspaceId and applies viewer scope', async () => {
    const db = makeMockDb();
    const rows = await expenseService.list({}, ownViewer, 'ws-1', db);
    expect(db.expense.findMany).toHaveBeenCalled();
    const call = (db.expense.findMany as any).mock.calls[0][0];
    expect(call.where.workspaceId).toBe('ws-1');
    // Ownership scope now lives in where.AND (so a caller-supplied ?employeeId=
    // cannot overwrite it — see the C-1 IDOR fix), not directly on where.employeeId.
    expect(call.where.AND?.[0]?.employeeId).toBe('emp-1');
    expect(rows.length).toBe(1);
    expect(rows[0].amount).toBe(150);
  });

  it('create validates category and amount, converting amount to cents', async () => {
    const db = makeMockDb();
    const input = {
      categoryId: 'cat-1',
      amount: 49.99,
      date: '2026-07-12',
      merchant: 'Uber',
      receiptUrl: 'https://cdn.example.com/uber.pdf',
    };
    const row = await expenseService.create(input, 'emp-1', 'ws-1', db);
    expect(db.expenseCategory.findFirst).toHaveBeenCalled();
    expect(db.expense.create).toHaveBeenCalled();
    const createCall = (db.expense.create as any).mock.calls[0][0];
    expect(createCall.data.amount).toBe(4999);
    expect(createCall.data.hasReceipt).toBe(true);
    expect(row.id).toBe('exp-new');
  });

  it('create throws error if amount is invalid or zero', async () => {
    const db = makeMockDb();
    await expect(
      expenseService.create({ categoryId: 'cat-1', amount: 0, date: '2026-07-12' }, 'emp-1', 'ws-1', db),
    ).rejects.toThrow('Amount must be greater than zero');
  });

  it('update rejects direct status mutations', async () => {
    const db = makeMockDb();
    await expect(
      expenseService.update('exp-1', { status: 'APPROVED' }, 'ws-1', db),
    ).rejects.toThrow('Status transitions must use dedicated approval endpoints');
  });

  it('transitionStatus validates workflow transitions', async () => {
    const db = makeMockDb();
    const approved = await expenseService.transitionStatus('exp-1', 'PENDING', 'APPROVED', db);
    expect(approved.status).toBe('approved');

    await expect(
      expenseService.transitionStatus('exp-1', 'PENDING', 'REIMBURSED', db),
    ).rejects.toThrow('Cannot transition expense from PENDING to REIMBURSED');
  });

  it('softDelete updates deletedAt date', async () => {
    const db = makeMockDb();
    await expenseService.softDelete('exp-1', 'ws-1', db);
    expect(db.expense.update).toHaveBeenCalled();
    const call = (db.expense.update as any).mock.calls[0][0];
    expect(call.data.deletedAt).toBeInstanceOf(Date);
  });
});
