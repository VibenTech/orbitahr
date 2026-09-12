import { describe, expect, it, mock } from 'bun:test';
import type { PrismaClient, Prisma } from '@prisma/tenant-client';
import { salaryRevisionService } from '../services/salaryRevisionService';

function fixture(sameDay = true, later = false) {
  const existing = { id: 'revision-current', salary: 120000 };
  const output = (data: Record<string, unknown>) => ({ ...data, id: 'revision-current', employee: { firstName: 'Ada', lastName: 'Lovelace' }, currency: null, createdAt: new Date(), reason: null, notes: null });
  const tx = {
    salaryRevision: {
      findFirst: mock(async ({ where }: { where: { effectiveDate: { gte?: Date; lt?: Date } } }) => {
        if (where.effectiveDate.gte && where.effectiveDate.lt) return sameDay ? existing : null;
        if (where.effectiveDate.gte) return later ? { id: 'later' } : null;
        return { salary: 100000 };
      }),
      update: mock(async ({ data }: { data: Record<string, unknown> }) => output(data)),
      create: mock(async ({ data }: { data: Record<string, unknown> }) => output(data)),
    },
    employeeCompensation: {
      findFirst: mock(async () => ({ id: 'comp', effectiveFrom: new Date(sameDay ? '2026-06-01' : '2026-01-01'), structureId: 'structure', payFrequency: 'MONTHLY', currencyId: 'usd', overrides: [] })),
      update: mock(async () => ({})),
      create: mock(async () => ({})),
    },
  };
  const db = {
    employee: { findFirst: mock(async () => ({ id: 'employee' })) },
    $transaction: mock(async (fn: (client: Prisma.TransactionClient) => Promise<unknown>, _options?: { isolationLevel: string }) => fn(tx as unknown as Prisma.TransactionClient)),
  };
  return { db: db as unknown as PrismaClient, tx, transaction: db.$transaction };
}

const input = { employeeId: 'employee', salary: 1500, effectiveDate: '2026-06-01T18:30:00Z' };

describe('salary correction audit consistency', () => {
  it('updates the same-day revision and measures the raise against its predecessor', async () => {
    const { db, tx, transaction } = fixture();
    const row = await salaryRevisionService.create(input, 'workspace', db);
    expect(row.id).toBe('revision-current');
    expect(row.changePercent).toBe(50); // 1000 -> 1500, not the overwritten 1200 -> 1500
    expect(row.effectiveDate).toBe('2026-06-01T00:00:00.000Z');
    expect(tx.salaryRevision.create).not.toHaveBeenCalled();
    expect(tx.salaryRevision.update).toHaveBeenCalledTimes(1);
    expect(tx.employeeCompensation.update).toHaveBeenCalledTimes(1);
    expect(tx.employeeCompensation.create).not.toHaveBeenCalled();
    expect(transaction.mock.calls[0]?.[1]).toEqual({ isolationLevel: 'Serializable' });
  });

  it('creates a new audit entry for a later effective day', async () => {
    const { db, tx } = fixture(false);
    await salaryRevisionService.create(input, 'workspace', db);
    expect(tx.salaryRevision.create).toHaveBeenCalledTimes(1);
    expect(tx.salaryRevision.update).not.toHaveBeenCalled();
  });

  it('rejects backdating before later revisions without changing compensation', async () => {
    const { db, tx } = fixture(true, true);
    await expect(salaryRevisionService.create(input, 'workspace', db)).rejects.toThrow('latest salary revision');
    expect(tx.employeeCompensation.update).not.toHaveBeenCalled();
  });

  it('rejects non-finite salaries before querying the database', async () => {
    for (const salary of [NaN, Infinity, -Infinity]) {
      const { db } = fixture();
      await expect(salaryRevisionService.create({ ...input, salary }, 'workspace', db)).rejects.toThrow('greater than zero');
      expect(db.employee.findFirst).not.toHaveBeenCalled();
    }
  });
});
