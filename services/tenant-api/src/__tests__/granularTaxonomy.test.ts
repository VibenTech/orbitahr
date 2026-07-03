import { describe, it, expect, mock } from 'bun:test';
import jwt from 'jsonwebtoken';
import { config } from '../config/server';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { UserRole } from '../types';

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

describe('authenticateToken — fallback permissions suppression', () => {
  it('suppresses fallback permissions if roleId is present', async () => {
    const uid = 'user-123';
    const token = jwt.sign(
      { userId: uid, email: 'user@example.com', role: 'HR', tenantSlug: 'acme' },
      config.jwtSecret,
    );

    const req = {
      headers: { authorization: `Bearer ${token}`, 'x-tenant-slug': 'acme' },
      db: {
        user: {
          findUnique: mock(async () => ({
            id: uid,
            email: 'user@example.com',
            role: 'HR',
            roleId: 'hr-role-id', // Has roleId, so fallbacks should NOT apply
            departmentId: null,
            isActive: true,
            position: null,
            roleRef: {
              id: 'hr-role-id',
              name: 'HR',
              isSuperAdmin: false,
              permissions: [
                { permission: { key: 'employees:view' } }
              ],
            },
            userPermissions: [],
          })),
        },
      },
    } as any;

    const res = makeRes();
    const next = mock(() => {});

    await authenticateToken(req, res as any, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userPermissions).toBeDefined();
    // Should NOT contain fallback HR permissions (like manage_employees or manage_payroll)
    expect(req.userPermissions).not.toContain('manage_payroll');
    expect(req.userPermissions).toContain('employees:view');
  });

  it('applies fallback permissions if roleId is null/missing', async () => {
    const uid = 'user-fallback';
    const token = jwt.sign(
      { userId: uid, email: 'user@example.com', role: 'HR', tenantSlug: 'acme' },
      config.jwtSecret,
    );

    const req = {
      headers: { authorization: `Bearer ${token}`, 'x-tenant-slug': 'acme' },
      db: {
        user: {
          findUnique: mock(async () => ({
            id: uid,
            email: 'user@example.com',
            role: 'HR',
            roleId: null, // roleId is null, fallbacks MUST apply
            departmentId: null,
            isActive: true,
            position: null,
            roleRef: null,
            userPermissions: [],
          })),
        },
      },
    } as any;

    const res = makeRes();
    const next = mock(() => {});

    await authenticateToken(req, res as any, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userPermissions).toBeDefined();
    // Fallback permissions for HR include manage_payroll and manage_employees
    expect(req.userPermissions).toContain('manage_payroll');
    expect(req.userPermissions).toContain('manage_employees');
  });
});

describe('requirePermission — super-admin bypass & dual-grant compat', () => {
  it('allows access if user has isSuperAdmin flag set to true', async () => {
    const next = mock(() => {});
    const res = makeRes();
    const req = {
      user: {
        userId: 'admin-1',
        role: 'HR', // Non-ADMIN legacy role, but isSuperAdmin is true
        isSuperAdmin: true,
      },
      userPermissions: []
    } as any;

    requirePermission('some:restricted_permission')(req, res as any, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('allows access via compat mapping (coarse permission satisfies granular check)', () => {
    const next = mock(() => {});
    const res = makeRes();
    const req = {
      user: {
        userId: 'employee-1',
        role: 'EMPLOYEE',
        isSuperAdmin: false,
      },
      userPermissions: ['payroll:manage'] // Deprecated coarse permission
    } as any;

    // Checking for granular permission under payroll:manage
    requirePermission('payroll:view_all')(req, res as any, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBe(200);
  });

  it('denies access if user lacks granular permission and compat parent is missing', () => {
    const next = mock(() => {});
    const res = makeRes();
    const req = {
      user: {
        userId: 'employee-2',
        role: 'EMPLOYEE',
        isSuperAdmin: false,
      },
      userPermissions: ['employees:view'] // Has employee view, but no payroll
    } as any;

    requirePermission('payroll:view_all')(req, res as any, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });
});
