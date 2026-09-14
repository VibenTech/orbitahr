import { describe, it, expect, mock } from 'bun:test';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import { authenticateToken, requirePermission } from '../middleware/auth';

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

describe('authenticateToken — permissions loading', () => {
  it('loads permissions from role assignments', async () => {
    const uid = 'user-123';
    const wid = 'ws-1';
    const token = jwt.sign(
      { userId: uid, email: 'user@example.com', tenantSlug: 'acme', workspaceId: wid },
      config.jwtSecret,
    );

    const req = {
      headers: { authorization: `Bearer ${token}`, 'x-tenant-slug': 'acme' },
      db: {
        user: {
          findUnique: mock(async () => ({
            id: uid,
            email: 'user@example.com',
            status: 'ACTIVE',
            deletedAt: null,
            memberships: [{ id: 'mem-1' }],
            employees: [{ id: 'emp-1', departmentId: 'dept-1', deletedAt: null }],
          })),
        },
        effectivePermissionCache: {
          findFirst: mock(async () => ({
            permissions: {
              permissions: ['employees:view'],
              detailedPermissions: [{ module: 'employees', action: 'view', scope: 'all', fields: { mode: 'all', list: [] } }],
              isSuperAdmin: false,
              primaryRoleId: 'role-1',
              primaryRoleName: 'HR',
            },
            expiresAt: new Date(Date.now() + 60000),
          })),
          findUnique: mock(async () => ({
            permissions: {
              permissions: ['employees:view'],
              detailedPermissions: [{ module: 'employees', action: 'view', scope: 'all', fields: { mode: 'all', list: [] } }],
              isSuperAdmin: false,
              primaryRoleId: 'role-1',
              primaryRoleName: 'HR',
            },
            expiresAt: new Date(Date.now() + 60000),
          })),
          upsert: mock(async () => ({})),
        },
        roleAssignment: {
          findMany: mock(async () => []),
        },
        role: {
          findMany: mock(async () => []),
        },
        employee: {
          findFirst: mock(async () => null),
        },
        positionPermission: {
          findMany: mock(async () => []),
        },
      },
    } as any;

    const res = makeRes();
    const next = mock(() => {});

    await authenticateToken(req, res as any, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user).toBeDefined();
    expect(req.userPermissions).toContain('employees:view');
  });
});

describe('requirePermission — super-admin bypass', () => {
  it('allows access if user has isSuperAdmin flag set to true', async () => {
    const next = mock(() => {});
    const res = makeRes();
    const req = {
      user: {
        userId: 'admin-1',
        isSuperAdmin: true,
        permissions: [],
      }
    } as any;

    requirePermission('some:restricted_permission')(req, res as any, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('denies access if user lacks granular permission', () => {
    const next = mock(() => {});
    const res = makeRes();
    const req = {
      user: {
        userId: 'employee-2',
        isSuperAdmin: false,
        permissions: ['employees:view'],
      }
    } as any;

    requirePermission('payroll:view_all')(req, res as any, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });
});
