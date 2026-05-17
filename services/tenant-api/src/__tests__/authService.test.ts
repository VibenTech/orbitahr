import { describe, it, expect, mock } from 'bun:test';
import crypto from 'crypto';
import { AuthService } from '../services/authService';
import type { PrismaClient } from '@prisma/tenant-client';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

describe('AuthService — refresh token flows', () => {
  const auth = new AuthService();

  it('rotateRefreshToken throws when token is unknown', async () => {
    const db = {
      refreshToken: {
        findUnique: mock(async () => null),
        delete: mock(async () => ({})),
        deleteMany: mock(async () => ({})),
        create: mock(async () => ({})),
      },
    } as unknown as PrismaClient;

    await expect(auth.rotateRefreshToken('deadbeef'.repeat(8), db, 'acme')).rejects.toThrow('Invalid refresh token');
  });

  it('rotateRefreshToken throws when token is expired and deletes the row', async () => {
    const raw = 'aa'.repeat(48);
    const tokenHash = hashToken(raw);
    const deleteMock = mock(async () => ({}));
    const db = {
      refreshToken: {
        findUnique: mock(async () => ({
          tokenHash,
          userId: 'u1',
          expiresAt: new Date(Date.now() - 60_000),
        })),
        delete: deleteMock,
        deleteMany: mock(async () => ({})),
        create: mock(async () => ({})),
      },
    } as unknown as PrismaClient;

    await expect(auth.rotateRefreshToken(raw, db, 'acme')).rejects.toThrow('Refresh token expired');
    expect(deleteMock).toHaveBeenCalled();
  });

  it('revokeRefreshToken deletes stored hash', async () => {
    const raw = 'bb'.repeat(48);
    const deleteMany = mock(async () => ({ count: 1 }));
    const db = {
      refreshToken: { deleteMany },
    } as unknown as PrismaClient;

    await auth.revokeRefreshToken(raw, db);
    expect(deleteMany.mock.calls.length).toBe(1);
  });

  it('createRefreshToken rotates storage for the user', async () => {
    const deleteMany = mock(async () => ({}));
    const create = mock(async () => ({}));
    const db = {
      refreshToken: { deleteMany, create },
    } as unknown as PrismaClient;

    const raw = await auth.createRefreshToken('user-1', db);
    expect(raw.length).toBeGreaterThan(40);
    expect(deleteMany).toHaveBeenCalled();
    expect(create).toHaveBeenCalled();
  });

  it('rotateRefreshToken returns new tokens when refresh is valid', async () => {
    const raw = 'cc'.repeat(48);
    const tokenHash = hashToken(raw);
    const deleteMany = mock(async () => ({}));
    const create = mock(async () => ({}));
    const db = {
      refreshToken: {
        findUnique: mock(async () => ({
          tokenHash,
          userId: 'u1',
          expiresAt: new Date(Date.now() + 86_400_000),
        })),
        delete: mock(async () => ({})),
        deleteMany,
        create,
      },
      user: {
        findUnique: mock(async () => ({
          id: 'u1',
          email: 'a@b.com',
          role: 'EMPLOYEE',
          roleId: 'r1',
          isActive: true,
          position: null,
          roleRef: { id: 'r1', permissions: [] },
        })),
      },
    } as unknown as PrismaClient;

    const out = await auth.rotateRefreshToken(raw, db, 'acme');
    expect(out.token.split('.').length).toBe(3);
    expect(out.rawRefreshToken.length).toBeGreaterThan(40);
  });
});
