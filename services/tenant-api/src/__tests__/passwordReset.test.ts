import { describe, it, expect } from 'bun:test';
import type { PrismaClient } from '@prisma/tenant-client';
import { AuthService } from '../services/authService';

/* Password-reset flow: createPasswordResetToken must stay silent (return null)
 * for unknown emails — no enumeration — and resetPasswordWithToken must reject
 * invalid / expired / already-used tokens. */

const authService = new AuthService();

function dbWith(overrides: Record<string, any>): PrismaClient {
  return {
    user: { findFirst: async () => null, update: async () => ({}) },
    passwordResetToken: {
      findUnique: async () => null,
      updateMany: async () => ({}),
      create: async () => ({}),
      update: async () => ({}),
    },
    session: { deleteMany: async () => ({}) },
    $transaction: async (ops: unknown[]) => ops,
    ...overrides,
  } as unknown as PrismaClient;
}

describe('createPasswordResetToken', () => {
  it('returns null for an unknown email (no enumeration)', async () => {
    const db = dbWith({ user: { findFirst: async () => null } });
    expect(await authService.createPasswordResetToken('nobody@example.com', db)).toBeNull();
  });

  it('issues a raw token + name when the account exists', async () => {
    const db = dbWith({
      user: { findFirst: async () => ({ id: 'u1', email: 'a@b.com', name: 'Alice Smith' }) },
    });
    const res = await authService.createPasswordResetToken('a@b.com', db);
    expect(res).not.toBeNull();
    expect(res!.firstName).toBe('Alice');
    expect(res!.rawToken.length).toBeGreaterThan(20);
  });
});

describe('resetPasswordWithToken', () => {
  const reject = (record: any) =>
    authService.resetPasswordWithToken('rawtok', 'newpassword123', dbWith({
      passwordResetToken: { findUnique: async () => record, update: async () => ({}) },
    }));

  it('rejects an unknown token', async () => {
    await expect(reject(null)).rejects.toThrow(/invalid or has expired/i);
  });

  it('rejects an already-used token', async () => {
    await expect(
      reject({ id: 't1', userId: 'u1', usedAt: new Date(), expiresAt: new Date(Date.now() + 60_000) }),
    ).rejects.toThrow(/invalid or has expired/i);
  });

  it('rejects an expired token', async () => {
    await expect(
      reject({ id: 't1', userId: 'u1', usedAt: null, expiresAt: new Date(Date.now() - 60_000) }),
    ).rejects.toThrow(/invalid or has expired/i);
  });

  it('accepts a valid, unused, unexpired token', async () => {
    await expect(
      reject({ id: 't1', userId: 'u1', usedAt: null, expiresAt: new Date(Date.now() + 60_000) }),
    ).resolves.toBeUndefined();
  });
});
