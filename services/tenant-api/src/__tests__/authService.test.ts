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
      session: {
        findUnique: mock(async () => null),
        delete: mock(async () => ({})),
        deleteMany: mock(async () => ({})),
        create: mock(async () => ({})),
        update: mock(async () => ({})),
      },
    } as unknown as PrismaClient;

    await expect(auth.rotateRefreshToken('deadbeef'.repeat(8), db, 'acme')).rejects.toThrow('Invalid refresh token');
  });

  it('rotateRefreshToken throws when token is expired and deletes the family', async () => {
    const raw = 'aa'.repeat(48);
    const tokenHash = hashToken(raw);
    const deleteManyMock = mock(async () => ({ count: 1 }));
    const db = {
      session: {
        findUnique: mock(async () => ({
          token: tokenHash,
          userId: 'u1',
          familyId: 'fam-1',
          expiresAt: new Date(Date.now() - 60_000),
          rotatedAt: null,
        })),
        deleteMany: deleteManyMock,
        create: mock(async () => ({})),
        update: mock(async () => ({})),
      },
    } as unknown as PrismaClient;

    await expect(auth.rotateRefreshToken(raw, db, 'acme')).rejects.toThrow('Refresh token expired');
    expect(deleteManyMock).toHaveBeenCalled();
  });

  it('revokeRefreshToken deletes stored session family', async () => {
    const raw = 'bb'.repeat(48);
    const tokenHash = hashToken(raw);
    const deleteMany = mock(async () => ({ count: 1 }));
    const db = {
      session: {
        findUnique: mock(async () => ({ token: tokenHash, familyId: 'fam-1' })),
        deleteMany,
      },
    } as unknown as PrismaClient;

    await auth.revokeRefreshToken(raw, db);
    expect(deleteMany).toHaveBeenCalled();
  });

  it('createRefreshToken rotates storage for the user', async () => {
    const deleteMany = mock(async () => ({ count: 0 }));
    const create = mock(async () => ({}));
    const db = {
      session: { deleteMany, create },
    } as unknown as PrismaClient;

    const raw = await auth.createRefreshToken('user-1', db);
    expect(raw.length).toBeGreaterThan(40);
    expect(deleteMany).toHaveBeenCalled();
    expect(create).toHaveBeenCalled();
  });

  it('rotateRefreshToken returns new tokens when refresh is valid', async () => {
    const raw = 'cc'.repeat(48);
    const tokenHash = hashToken(raw);
    const deleteMany = mock(async () => ({ count: 0 }));
    const create = mock(async () => ({}));
    const update = mock(async () => ({}));

    const db = {
      session: {
        findUnique: mock(async () => ({
          token: tokenHash,
          userId: 'u1',
          familyId: 'fam-1',
          rotatedAt: null,
          expiresAt: new Date(Date.now() + 86_400_000),
        })),
        deleteMany,
        create,
        update,
      },
      user: {
        findUnique: mock(async () => ({
          id: 'u1',
          email: 'a@b.com',
          status: 'ACTIVE',
          deletedAt: null,
          name: 'Test User',
          memberships: [
            {
              isDefault: true,
              workspace: { id: 'ws-1', name: 'Main Workspace', slug: 'main' },
            },
          ],
        })),
      },
      employee: {
        findFirst: mock(async () => ({
          id: 'emp-1',
          firstName: 'Test',
          lastName: 'User',
          departmentId: null,
          positionId: null,
          avatarUrl: null,
          deletedAt: null,
        })),
      },
      effectivePermissionCache: {
        findFirst: mock(async () => null),
        findUnique: mock(async () => null),
        upsert: mock(async () => ({})),
      },
      roleAssignment: {
        findMany: mock(async () => [
          {
            roleId: 'r-1',
            role: {
              id: 'r-1',
              name: 'Employee',
              permissions: [{ module: 'dashboard', action: 'VIEW', effect: 'ALLOW', scope: 'OWN', fieldMode: 'ALL', fieldList: [] }],
            },
          },
        ]),
      },
      role: {
        findMany: mock(async () => []),
      },
      positionPermission: {
        findMany: mock(async () => []),
      },
    } as unknown as PrismaClient;

    const out = await auth.rotateRefreshToken(raw, db, 'main');
    expect(out.token.split('.').length).toBe(3);
    expect(out.rawRefreshToken.length).toBeGreaterThan(40);
  });
});
