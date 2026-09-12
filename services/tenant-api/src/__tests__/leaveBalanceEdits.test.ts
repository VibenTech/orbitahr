import { describe, expect, it, mock } from 'bun:test';
import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { leaveBalanceService } from '../services/leaveBalanceService';

function fixture(hasLedger = true, conflict = false) {
  const existing = { id: 'balance', employeeId: 'employee', leaveTypeId: 'annual', workspaceId: 'workspace', year: 2026, allocated: 20, used: 5, carryOver: 2, remaining: 17 };
  const row = (data: object) => ({ ...existing, ...data, employee: { firstName: 'Ada', lastName: 'Lovelace', department: { name: 'Engineering' } }, leaveType: { name: 'Annual', color: 'blue' }, createdAt: new Date(), updatedAt: new Date() });
  const tx = {
    leaveBalance: {
      findFirst: mock(async () => existing),
      update: mock(async ({ data }: { data: object }) => row(data)),
      upsert: mock(async ({ update }: { update: object }) => row(update)),
    },
    leaveLedgerEntry: { findFirst: mock(async () => hasLedger ? { id: 'consumption' } : null) },
  };
  let attempts = 0;
  const transaction = mock(async (fn: (client: Prisma.TransactionClient) => Promise<unknown>) => {
    const result = await fn(tx as unknown as Prisma.TransactionClient);
    if (conflict && attempts++ === 0) {
      existing.used = 7; // concurrent approval committed before our retry
      existing.remaining = 15;
      throw Object.assign(new Error('serialization conflict'), { code: 'P2034' });
    }
    return result;
  });
  return { db: { $transaction: transaction } as unknown as PrismaClient, tx, transaction };
}

describe('manual leave balance edits', () => {
  it('preserves consumed days and carryover on a partial upsert', async () => {
    const { db } = fixture();
    const row = await leaveBalanceService.upsert({ employeeId: 'employee', leaveTypeId: 'annual', year: 2026, allocated: 25 }, 'workspace', db);
    expect(row.used).toBe(5);
    expect(row.carryOver).toBe(2);
    expect(row.remaining).toBe(22);
  });

  it('recomputes the balance while preserving ledger consumption on update', async () => {
    const { db } = fixture();
    const row = await leaveBalanceService.update('balance', { allocated: 25 }, 'workspace', db);
    expect(row.remaining).toBe(row.allocated + row.carryOver - row.used);
    expect(row.used).toBe(5);
  });

  it('rejects overwriting used days tracked by a ledger, for both write paths', async () => {
    const { db, tx } = fixture();
    await expect(leaveBalanceService.update('balance', { used: 0 }, 'workspace', db)).rejects.toThrow('ledger entries');
    await expect(leaveBalanceService.upsert({ employeeId: 'employee', leaveTypeId: 'annual', used: 0 }, 'workspace', db)).rejects.toThrow('ledger entries');
    expect(tx.leaveBalance.update).not.toHaveBeenCalled();
    expect(tx.leaveBalance.upsert).not.toHaveBeenCalled();
  });

  it('permits imported used days when there is no ledger', async () => {
    const { db } = fixture(false);
    const row = await leaveBalanceService.update('balance', { used: 3 }, 'workspace', db);
    expect(row.remaining).toBe(19);
  });

  it('retries a concurrent approval using the newly consumed balance', async () => {
    const { db, transaction } = fixture(true, true);
    const row = await leaveBalanceService.update('balance', { allocated: 25 }, 'workspace', db);
    expect(transaction).toHaveBeenCalledTimes(2);
    expect(row.used).toBe(7);
    expect(row.remaining).toBe(20);
  });
});
