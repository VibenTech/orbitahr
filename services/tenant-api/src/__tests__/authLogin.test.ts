// TST-001 — AuthService login flow integration tests
import { describe, it, expect, mock } from 'bun:test';
import bcrypt from 'bcryptjs';
import { AuthService } from '../services/authService';

// Pre-compute test hash at cost 4 (valid bcrypt, fast for tests)
const TEST_PASSWORD = 'TestPass123!';
const TEST_HASH = await bcrypt.hash(TEST_PASSWORD, 4);

const TENANT_SLUG = 'test-tenant';

function makeUser(overrides: Record<string, any> = {}) {
  return {
    id: 'user-1',
    email: 'user@example.com',
    passwordHash: TEST_HASH,
    name: 'Alice Smith',
    status: 'ACTIVE',
    deletedAt: null,
    avatarUrl: null,
    memberships: [
      {
        isDefault: true,
        workspace: { id: 'ws-1', name: 'Main Workspace', slug: TENANT_SLUG },
      },
    ],
    ...overrides,
  };
}

function makeDb(overrides: Record<string, any> = {}) {
  const base = {
    user: {
      findUnique: mock(async () => makeUser()),
      findFirst: mock(async () => null),
      update: mock(async () => ({})),
    },
    employee: {
      findFirst: mock(async () => ({
        id: 'emp-1',
        firstName: 'Alice',
        lastName: 'Smith',
        departmentId: null,
        positionId: null,
        avatarUrl: null,
        deletedAt: null,
      })),
    },
    session: {
      deleteMany: mock(async () => ({ count: 0 })),
      create: mock(async ({ data }: any) => ({ id: 'sess-1', ...data })),
      findUnique: mock(async () => null),
      delete: mock(async () => ({})),
      update: mock(async () => ({})),
    },
    effectivePermissionCache: {
      findFirst: mock(async () => null),
      findUnique: mock(async () => null),
      upsert: mock(async () => ({})),
    },
    workspace: { count: mock(async () => 1) },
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
  };
  return { ...base, ...overrides } as any;
}

const service = new AuthService();

// ── login — valid credentials ──────────────────────────────────────────────────

describe('AuthService.login — valid credentials', () => {
  it('returns authResponse with user data and token', async () => {
    const db = makeDb();
    const result = await service.login({ email: 'user@example.com', password: TEST_PASSWORD }, db, TENANT_SLUG);

    expect(result.authResponse).toBeDefined();
    expect(result.authResponse.token).toBeDefined();
    expect(typeof result.authResponse.token).toBe('string');
    expect(result.authResponse.user.email).toBe('user@example.com');
    expect((result.authResponse.user as any).passwordHash).toBeUndefined();
  });

  it('returns a rawRefreshToken', async () => {
    const db = makeDb();
    const result = await service.login({ email: 'user@example.com', password: TEST_PASSWORD }, db, TENANT_SLUG);
    expect(result.rawRefreshToken).toBeDefined();
    expect(typeof result.rawRefreshToken).toBe('string');
    expect(result.rawRefreshToken.length).toBeGreaterThan(0);
  });

  it('stores a session in the DB', async () => {
    const db = makeDb();
    await service.login({ email: 'user@example.com', password: TEST_PASSWORD }, db, TENANT_SLUG);
    expect(db.session.create.mock.calls.length).toBe(1);
  });

  it('JWT payload contains tenantSlug', async () => {
    const db = makeDb();
    const result = await service.login({ email: 'user@example.com', password: TEST_PASSWORD }, db, TENANT_SLUG);
    const parts = result.authResponse.token.split('.');
    const raw = parts[1] ?? '';
    const payload = JSON.parse(Buffer.from(raw, 'base64url').toString()) as Record<string, unknown>;
    expect(payload.tenantSlug).toBe(TENANT_SLUG);
  });
});

// ── login — invalid password ───────────────────────────────────────────────────

describe('AuthService.login — invalid password', () => {
  it('throws "Invalid email or password" on wrong password', async () => {
    const db = makeDb();
    await expect(
      service.login({ email: 'user@example.com', password: 'WrongPass!' }, db, TENANT_SLUG),
    ).rejects.toThrow('Invalid email or password');
  });

  it('does NOT create a session on failure', async () => {
    const db = makeDb();
    try {
      await service.login({ email: 'user@example.com', password: 'WrongPass!' }, db, TENANT_SLUG);
    } catch {}
    expect(db.session.create.mock.calls.length).toBe(0);
  });
});

// ── login — non-existent user ──────────────────────────────────────────────────

describe('AuthService.login — non-existent user', () => {
  it('throws "Invalid email or password" when email not found', async () => {
    const db = makeDb({ user: { findUnique: mock(async () => null) } });
    await expect(
      service.login({ email: 'nouser@example.com', password: TEST_PASSWORD }, db, TENANT_SLUG),
    ).rejects.toThrow('Invalid email or password');
  });
});

// ── login — deactivated user ───────────────────────────────────────────────────

describe('AuthService.login — deactivated user', () => {
  it('throws "Invalid email or password" for inactive account', async () => {
    const db = makeDb({
      user: {
        findUnique: mock(async () => makeUser({ status: 'SUSPENDED' })),
      },
    });
    await expect(
      service.login({ email: 'user@example.com', password: TEST_PASSWORD }, db, TENANT_SLUG),
    ).rejects.toThrow('Invalid email or password');
  });
});

// ── rotateRefreshToken ─────────────────────────────────────────────────────────

describe('AuthService.rotateRefreshToken', () => {
  it('throws "Invalid refresh token" when token not in DB', async () => {
    const db = makeDb({
      session: {
        findUnique: mock(async () => null),
        deleteMany: mock(async () => ({})),
      },
    });
    await expect(
      service.rotateRefreshToken('nonexistent-raw-token', db, TENANT_SLUG),
    ).rejects.toThrow('Invalid refresh token');
  });

  it('throws "Refresh token expired" and deletes the token family', async () => {
    const deleteManyMock = mock(async () => ({ count: 1 }));
    const db = makeDb({
      session: {
        findUnique: mock(async () => ({
          token: 'expired-hash',
          userId: 'user-1',
          familyId: 'fam-1',
          rotatedAt: null,
          expiresAt: new Date(Date.now() - 1000),
        })),
        deleteMany: deleteManyMock,
      },
    });
    await expect(
      service.rotateRefreshToken('expired-raw-token', db, TENANT_SLUG),
    ).rejects.toThrow('Refresh token expired');
    expect(deleteManyMock).toHaveBeenCalled();
  });
});

// ── revokeRefreshToken ─────────────────────────────────────────────────────────

describe('AuthService.revokeRefreshToken', () => {
  it('logout deletes the session from the DB', async () => {
    const deleteManyMock = mock(async () => ({ count: 1 }));
    const db = makeDb({
      session: {
        findUnique: mock(async () => ({ token: 'hash', familyId: 'fam-1' })),
        deleteMany: deleteManyMock,
      },
    });
    await service.revokeRefreshToken('raw-token-to-revoke', db);
    expect(deleteManyMock).toHaveBeenCalled();
  });
});
