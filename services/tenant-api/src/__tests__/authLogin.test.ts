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
    password: TEST_HASH,
    firstName: 'Alice',
    lastName: 'Smith',
    role: 'EMPLOYEE',
    roleId: 'role-1',
    departmentId: 'dept-1',
    positionId: null,
    avatar: null,
    avatarUrl: null,
    isActive: true,
    isOnboarded: true,
    position: null,
    roleRef: { id: 'role-1', permissions: [] },
    ...overrides,
  };
}

function makeDb(overrides: Record<string, any> = {}) {
  const base = {
    user: {
      findUnique: mock(async () => makeUser()),
      findFirst: mock(async () => null),
    },
    refreshToken: {
      deleteMany: mock(async () => ({ count: 0 })),
      create: mock(async ({ data }: any) => ({ id: 'rt-1', ...data })),
      findUnique: mock(async () => null),
      delete: mock(async () => ({})),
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
    expect((result.authResponse.user as any).password).toBeUndefined();
  });

  it('returns a rawRefreshToken', async () => {
    const db = makeDb();
    const result = await service.login({ email: 'user@example.com', password: TEST_PASSWORD }, db, TENANT_SLUG);
    expect(result.rawRefreshToken).toBeDefined();
    expect(typeof result.rawRefreshToken).toBe('string');
    expect(result.rawRefreshToken.length).toBeGreaterThan(0);
  });

  it('stores a refresh token in the DB', async () => {
    const db = makeDb();
    await service.login({ email: 'user@example.com', password: TEST_PASSWORD }, db, TENANT_SLUG);
    expect(db.refreshToken.create.mock.calls.length).toBe(1);
  });

  it('JWT payload contains tenantSlug', async () => {
    const db = makeDb();
    const result = await service.login({ email: 'user@example.com', password: TEST_PASSWORD }, db, TENANT_SLUG);
    // Decode without verification to inspect payload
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

  it('does NOT create a refresh token on failure', async () => {
    const db = makeDb();
    try {
      await service.login({ email: 'user@example.com', password: 'WrongPass!' }, db, TENANT_SLUG);
    } catch {}
    expect(db.refreshToken.create.mock.calls.length).toBe(0);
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
      user: { findUnique: mock(async () => makeUser({ isActive: false })) },
    });
    await expect(
      service.login({ email: 'user@example.com', password: TEST_PASSWORD }, db, TENANT_SLUG),
    ).rejects.toThrow('Invalid email or password');
  });
});

// ── rotateRefreshToken — invalid token ────────────────────────────────────────

describe('AuthService.rotateRefreshToken — invalid token', () => {
  it('throws "Invalid refresh token" when token not in DB', async () => {
    const db = makeDb({
      refreshToken: {
        findUnique: mock(async () => null),
        deleteMany: mock(async () => ({ count: 0 })),
        create: mock(async ({ data }: any) => ({ id: 'rt-1', ...data })),
        delete: mock(async () => ({})),
      },
    });
    await expect(
      service.rotateRefreshToken('nonexistent-raw-token', db, TENANT_SLUG),
    ).rejects.toThrow('Invalid refresh token');
  });
});

// ── rotateRefreshToken — expired token ────────────────────────────────────────

describe('AuthService.rotateRefreshToken — expired token', () => {
  it('throws "Refresh token expired" and deletes the token', async () => {
    const deleteMock = mock(async () => ({}));
    const db = makeDb({
      refreshToken: {
        findUnique: mock(async () => ({
          tokenHash: 'some-hash',
          userId: 'user-1',
          expiresAt: new Date(Date.now() - 1000), // expired 1 second ago
        })),
        deleteMany: mock(async () => ({ count: 0 })),
        create: mock(async ({ data }: any) => ({ id: 'rt-1', ...data })),
        delete: deleteMock,
      },
    });
    await expect(
      service.rotateRefreshToken('expired-raw-token', db, TENANT_SLUG),
    ).rejects.toThrow('Refresh token expired');
    // Token should have been deleted
    expect(deleteMock.mock.calls.length).toBe(1);
  });
});

// ── revokeRefreshToken — logout ────────────────────────────────────────────────

describe('AuthService.revokeRefreshToken — logout', () => {
  it('deletes the refresh token hash from the DB', async () => {
    const deleteManyMock = mock(async () => ({ count: 1 }));
    const db = makeDb({
      refreshToken: {
        findUnique: mock(async () => null),
        deleteMany: deleteManyMock,
        create: mock(async ({ data }: any) => ({ id: 'rt-1', ...data })),
        delete: mock(async () => ({})),
      },
    });
    await service.revokeRefreshToken('some-raw-token', db);
    expect(deleteManyMock.mock.calls.length).toBe(1);
  });
});
