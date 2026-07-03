import { describe, it, expect, mock } from 'bun:test';
import { GuardrailService } from '../services/guardrailService';
import { PermissionGroupService } from '../services/permissionGroupService';
import { UserPermissionService } from '../services/userPermissionService';

describe('GuardrailService — Privilege Escalation Prevention', () => {
  it('allows delegation of permissions that the actor possesses', async () => {
    const actor = {
      userId: 'actor-1',
      role: 'HR',
      isSuperAdmin: false,
      permissions: ['employees:view', 'employees:create'],
    };

    const mockDb = {
      permission: {
        findMany: mock(async () => [
          { key: 'employees:view' },
          { key: 'employees:create' },
        ]),
      },
    } as any;

    const result = await GuardrailService.checkPrivilegeEscalation(
      actor,
      ['perm-id-1', 'perm-id-2'],
      [],
      mockDb
    );

    expect(result.allowed).toBe(true);
  });

  it('rejects delegation of permissions that the actor does not possess', async () => {
    const actor = {
      userId: 'actor-1',
      role: 'HR',
      isSuperAdmin: false,
      permissions: ['employees:view'], // Lacks employees:create
    };

    const mockDb = {
      permission: {
        findMany: mock(async () => [
          { key: 'employees:view' },
          { key: 'employees:create' }, // Requested
        ]),
      },
    } as any;

    const result = await GuardrailService.checkPrivilegeEscalation(
      actor,
      ['perm-id-1', 'perm-id-2'],
      [],
      mockDb
    );

    expect(result.allowed).toBe(false);
    expect(result.message).toContain('Privilege escalation');
  });

  it('bypasses check if actor is an ADMIN or isSuperAdmin', async () => {
    const actor = {
      userId: 'actor-admin',
      role: 'ADMIN',
      isSuperAdmin: true,
      permissions: [], // Empty, but has admin bypass
    };

    const result = await GuardrailService.checkPrivilegeEscalation(
      actor,
      ['perm-1', 'perm-2'],
      [],
      {} as any
    );

    expect(result.allowed).toBe(true);
  });
});

describe('GuardrailService — System Role Protections', () => {
  it('blocks updates on system roles', async () => {
    const mockDb = {
      role: {
        findUnique: mock(async () => ({ isSystem: true, isSuperAdmin: false })),
      },
    } as any;

    const result = await GuardrailService.checkRoleMutation('system-role-id', 'UPDATE', { label: 'New Label' }, mockDb);
    expect(result.allowed).toBe(false);
    expect(result.message).toContain('System roles cannot be modified');
  });

  it('blocks deletions on system roles', async () => {
    const mockDb = {
      role: {
        findUnique: mock(async () => ({ isSystem: true, isSuperAdmin: false })),
      },
    } as any;

    const result = await GuardrailService.checkRoleMutation('system-role-id', 'DELETE', null, mockDb);
    expect(result.allowed).toBe(false);
    expect(result.message).toContain('System roles cannot be modified');
  });
});

describe('GuardrailService — Last active super-admin protections', () => {
  it('allows deactivating/demoting a super-admin user if other active super-admins exist', async () => {
    const mockDb = {
      user: {
        findUnique: mock(async () => ({
          isActive: true,
          role: 'ADMIN',
          roleRef: null,
        })),
        count: mock(async () => 2), // 2 active super admins exist
      },
    } as any;

    const result = await GuardrailService.checkUserDeactivationOrRoleChange('user-1', false, undefined, mockDb);
    expect(result.allowed).toBe(true);
  });

  it('blocks deactivating/demoting a super-admin user if they are the only active super-admin left', async () => {
    const mockDb = {
      user: {
        findUnique: mock(async () => ({
          isActive: true,
          role: 'ADMIN',
          roleRef: null,
        })),
        count: mock(async () => 1), // Only 1 active super admin exists
      },
    } as any;

    const result = await GuardrailService.checkUserDeactivationOrRoleChange('user-1', false, undefined, mockDb);
    expect(result.allowed).toBe(false);
    expect(result.message).toContain('Cannot deactivate or demote the last active super-admin user');
  });
});

describe('UserPermissionService — Expiry checks and lazy cleanup', () => {
  it('lazily cleans up expired overrides when listing them', async () => {
    const mockDb = {
      userPermission: {
        deleteMany: mock(async () => {}),
        findMany: mock(async () => []),
      },
    } as any;

    const service = new UserPermissionService();
    await service.getUserOverrides('user-1', mockDb);

    expect(mockDb.userPermission.deleteMany).toHaveBeenCalledTimes(1);
    expect(mockDb.userPermission.findMany).toHaveBeenCalledTimes(1);
  });
});
