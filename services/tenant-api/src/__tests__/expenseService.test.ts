import { describe, it, expect, mock } from 'bun:test';
import { expenseService } from '../services/expenseService';

function makeDb(overrides: Record<string, any> = {}) {
  const base = {
    expenseClaim: {
      findMany: mock(async () => [{ id: 'c1', userId: 'u1', items: [] }]),
      count: mock(async () => 1),
      findUnique: mock(async () => ({
        id: 'c1',
        userId: 'u1',
        status: 'DRAFT',
        items: [],
      })),
      create: mock(async ({ data }: any) => ({ id: 'new', ...data, items: [] })),
      update: mock(async ({ data }: any) => ({ id: 'c1', ...data })),
      delete: mock(async () => ({})),
    },
    expenseItem: {
      create: mock(async ({ data }: any) => ({ id: 'i1', ...data })),
      findMany: mock(async () => [{ amount: 10 }, { amount: 20 }]),
      delete: mock(async () => ({})),
    },
    expensePolicy: {
      findMany: mock(async () => []),
    },
  };
  return { ...base, ...overrides } as any;
}

describe('ExpenseService', () => {
  it('listClaims scopes to userId for non-manager roles', async () => {
    const db = makeDb();
    await expenseService.listClaims(db, { userId: 'u-emp', role: 'EMPLOYEE', page: 1 });
    expect(db.expenseClaim.findMany).toHaveBeenCalled();
    const call = (db.expenseClaim.findMany as any).mock.calls[0][0];
    expect(call.where.userId).toBe('u-emp');
  });

  it('listClaims does not set userId filter for ADMIN', async () => {
    const db = makeDb();
    await expenseService.listClaims(db, { userId: 'u-admin', role: 'ADMIN', page: 1 });
    const call = (db.expenseClaim.findMany as any).mock.calls[0][0];
    expect(call.where.userId).toBeUndefined();
  });

  it('addItemToDraft rejects non-draft claims', async () => {
    const db = makeDb({
      expenseClaim: {
        findUnique: mock(async () => ({
          id: 'c1',
          userId: 'u1',
          status: 'SUBMITTED',
        })),
      },
    });
    const r = await expenseService.addItemToDraft(db, {
      claimId: 'c1',
      ownerUserId: 'u1',
      description: 'x',
      amount: 1,
      category: 'travel',
      date: new Date(),
    });
    expect(r).toEqual({ error: 'not_draft' });
  });

  it('submitClaim requires at least one item', async () => {
    const db = makeDb({
      expenseClaim: {
        findUnique: mock(async () => ({
          id: 'c1',
          userId: 'u1',
          status: 'DRAFT',
          items: [],
        })),
      },
    });
    const r = await expenseService.submitClaim(db, 'c1', 'u1');
    expect(r).toEqual({ error: 'no_items' });
  });
});
