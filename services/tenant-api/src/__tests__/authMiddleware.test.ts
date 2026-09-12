// TST-004 — Auth middleware: tenant slug vs JWT (SEC-001 regression)
import { describe, it, expect, mock } from 'bun:test';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import { authenticateToken } from '../middleware/auth';

function makeRes() {
  const res: Record<string, unknown> = {
    statusCode: 200,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      res.body = payload;
      return res;
    },
    body: undefined as unknown,
  };
  return res as {
    statusCode: number;
    status: (c: number) => typeof res;
    json: (p: unknown) => typeof res;
    body?: unknown;
  };
}

describe('authenticateToken — tenant slug isolation', () => {
  it('returns 403 when X-Tenant-Slug does not match JWT tenantSlug', async () => {
    const token = jwt.sign(
      {
        userId: '550e8400-e29b-41d4-a716-446655440000',
        email: 'a@example.com',
        role: 'EMPLOYEE',
        tenantSlug: 'acme',
        workspaceId: 'workspace-acme',
      },
      config.jwtSecret,
    );

    const req = {
      headers: {
        authorization: `Bearer ${token}`,
        'x-tenant-slug': 'evil-tenant',
      },
      db: {
        user: { findUnique: mock(async () => ({ id: 'x', email: 'a@example.com', role: 'EMPLOYEE', roleId: null, departmentId: null, isActive: true, position: null, roleRef: null })) },
      },
    } as unknown as Parameters<typeof authenticateToken>[0];

    const res = makeRes();
    const next = mock(() => {});

    await authenticateToken(req, res as unknown as Parameters<typeof authenticateToken>[1], next);

    expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 403 when X-Tenant-Slug is whitespace-only (treated as missing)', async () => {
    const token = jwt.sign(
      {
        userId: '550e8400-e29b-41d4-a716-446655440000',
        email: 'a@example.com',
        role: 'EMPLOYEE',
        tenantSlug: 'acme',
        workspaceId: 'workspace-acme',
      },
      config.jwtSecret,
    );

    const req = {
      headers: {
        authorization: `Bearer ${token}`,
        'x-tenant-slug': '   ',
      },
      db: {
        user: { findUnique: mock(async () => null) },
      },
    } as unknown as Parameters<typeof authenticateToken>[0];

    const res = makeRes();
    const next = mock(() => {});

    await authenticateToken(req, res as unknown as Parameters<typeof authenticateToken>[1], next);

    expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 403 when X-Tenant-Slug header is missing (JWT requires match)', async () => {
    const token = jwt.sign(
      {
        userId: '550e8400-e29b-41d4-a716-446655440000',
        email: 'a@example.com',
        role: 'EMPLOYEE',
        tenantSlug: 'acme',
        workspaceId: 'workspace-acme',
      },
      config.jwtSecret,
    );

    const req = {
      headers: { authorization: `Bearer ${token}` },
      db: {
        user: { findUnique: mock(async () => ({ id: 'x', email: 'a@example.com', role: 'EMPLOYEE', roleId: null, departmentId: null, isActive: true, position: null, roleRef: null })) },
      },
    } as unknown as Parameters<typeof authenticateToken>[0];

    const res = makeRes();
    const next = mock(() => {});

    await authenticateToken(req, res as unknown as Parameters<typeof authenticateToken>[1], next);

    expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns 401 when JWT payload omits tenantSlug (invalid workspace token)', async () => {
    const token = jwt.sign(
      {
        userId: '550e8400-e29b-41d4-a716-446655440000',
        email: 'a@example.com',
        role: 'EMPLOYEE',
      },
      config.jwtSecret,
    );

    const req = {
      headers: { authorization: `Bearer ${token}`, 'x-tenant-slug': 'acme' },
      db: {
        user: { findUnique: mock(async () => null) },
      },
    } as unknown as Parameters<typeof authenticateToken>[0];

    const res = makeRes();
    const next = mock(() => {});

    await authenticateToken(req, res as unknown as Parameters<typeof authenticateToken>[1], next);

    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('calls next when slug matches and user is active', async () => {
    const uid = '550e8400-e29b-41d4-a716-446655440000';
    const token = jwt.sign(
      { userId: uid, email: 'a@example.com', role: 'EMPLOYEE', tenantSlug: 'acme', workspaceId: 'workspace-acme' },
      config.jwtSecret,
    );

    const req = {
      headers: { authorization: `Bearer ${token}`, 'x-tenant-slug': 'acme' },
      db: {
        user: {
          findUnique: mock(async () => ({
            id: uid,
            email: 'a@example.com',
            status: 'ACTIVE',
            deletedAt: null,
            memberships: [{ id: 'membership-acme' }],
            employees: [{ id: 'employee-acme', departmentId: null, deletedAt: null }],
          })),
        },
        effectivePermissionCache: {
          findFirst: mock(async () => ({
            expiresAt: new Date(Date.now() + 60_000),
            permissions: {
              permissions: [],
              detailedPermissions: [],
              isSuperAdmin: false,
              primaryRole: null,
            },
          })),
        },
      },
    } as unknown as Parameters<typeof authenticateToken>[0];

    const res = makeRes();
    const next = mock(() => {});

    await authenticateToken(req, res as unknown as Parameters<typeof authenticateToken>[1], next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBe(200);
  });

  it('rejects a valid tenant token after its workspace membership is revoked', async () => {
    const uid = '550e8400-e29b-41d4-a716-446655440000';
    const token = jwt.sign(
      { userId: uid, email: 'a@example.com', role: 'EMPLOYEE', tenantSlug: 'acme', workspaceId: 'workspace-b' },
      config.jwtSecret,
    );
    const req = {
      headers: { authorization: `Bearer ${token}`, 'x-tenant-slug': 'acme' },
      db: {
        user: { findUnique: mock(async () => ({
          id: uid,
          email: 'a@example.com',
          status: 'ACTIVE',
          deletedAt: null,
          memberships: [],
          employees: [],
        })) },
      },
    } as unknown as Parameters<typeof authenticateToken>[0];
    const res = makeRes();
    const next = mock(() => {});

    await authenticateToken(req, res as unknown as Parameters<typeof authenticateToken>[1], next);

    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ success: false, message: 'Workspace access revoked' });
    expect(next).not.toHaveBeenCalled();
  });
});
