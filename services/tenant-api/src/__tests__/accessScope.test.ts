import { describe, it, expect, mock } from 'bun:test';
import type { PrismaClient } from '@prisma/tenant-client';
import {
  resolveScope,
  scopeToUserFilter,
  isUserInScope,
  isOtherUserInScope,
  type ScopeSubject,
  type AccessScope,
} from '../utils/accessScope';

// Mirrors the org tree described in task 0.4: 1 admin, 1 dept manager,
// 2 direct reports, 1 other-dept user. getManagerScopeUserIds runs two
// findMany calls (direct reports, department-headship) — this stub
// dispatches on the where-clause shape rather than call order.
function makeOrgTreeDb(managerId: string): PrismaClient {
  const directReports = [{ id: 'report-1' }, { id: 'report-2' }];
  const departmentHeadshipMembers = [{ id: 'report-1' }, { id: 'dept-member-3' }];

  const findMany = mock(async (args: { where: Record<string, unknown> }) => {
    if (args.where.managerId === managerId) return directReports;
    if (
      typeof args.where.department === 'object' &&
      args.where.department !== null &&
      (args.where.department as Record<string, unknown>).managerId === managerId
    ) {
      return departmentHeadshipMembers;
    }
    return [];
  });

  return { user: { findMany } } as unknown as PrismaClient;
}

function subject(overrides: Partial<ScopeSubject> = {}): ScopeSubject {
  return {
    userId: 'mgr-1',
    departmentId: 'dept-eng',
    permissions: [],
    ...overrides,
  };
}

describe('resolveScope', () => {
  it('resolves _all when the _all key is held, regardless of other keys', async () => {
    const db = makeOrgTreeDb('mgr-1');
    const user = subject({ permissions: ['leave:approve_all', 'leave:approve_own'] });

    const scope = await resolveScope(user, 'leave', 'approve', db);

    expect(scope).toEqual({ kind: 'all' });
  });

  it('resolves _department over _team and _own when both are held', async () => {
    const db = makeOrgTreeDb('mgr-1');
    const user = subject({
      permissions: ['leave:approve_department', 'leave:approve_team', 'leave:approve_own'],
    });

    const scope = await resolveScope(user, 'leave', 'approve', db);

    expect(scope).toEqual({ kind: 'department', departmentId: 'dept-eng' });
  });

  it('resolves _department to a null-departmentId scope for an unassigned holder', async () => {
    const db = makeOrgTreeDb('mgr-1');
    const user = subject({ departmentId: null, permissions: ['leave:approve_department'] });

    const scope = await resolveScope(user, 'leave', 'approve', db);

    expect(scope).toEqual({ kind: 'department', departmentId: null });
  });

  it('resolves _team as the union of the manager, their direct reports, and department-headship members', async () => {
    const db = makeOrgTreeDb('mgr-1');
    const user = subject({ permissions: ['leave:approve_team'] });

    const scope = await resolveScope(user, 'leave', 'approve', db);

    expect(scope.kind).toBe('team');
    if (scope.kind === 'team') {
      // getManagerScopeUserIds includes the acting manager's own id by
      // design (attendanceAccess.ts) so "my team" views also show their own row.
      expect(new Set(scope.userIds)).toEqual(
        new Set(['mgr-1', 'report-1', 'report-2', 'dept-member-3']),
      );
    }
  });

  it('resolves _own to the acting user only', async () => {
    const db = makeOrgTreeDb('mgr-1');
    const user = subject({ userId: 'emp-4', departmentId: 'dept-other', permissions: ['leave:approve_own'] });

    const scope = await resolveScope(user, 'leave', 'approve', db);

    expect(scope).toEqual({ kind: 'own', userId: 'emp-4' });
  });

  it('throws when none of the four suffixed keys is held', async () => {
    const db = makeOrgTreeDb('mgr-1');
    const user = subject({ permissions: ['leave:view_own'] });

    await expect(resolveScope(user, 'leave', 'approve', db)).rejects.toThrow(
      'No leave:approve scope permission held',
    );
  });
});

describe('scopeToUserFilter', () => {
  it('maps _all to an unfiltered where clause', () => {
    expect(scopeToUserFilter({ kind: 'all' })).toEqual({});
  });

  it('maps _department to a departmentId filter', () => {
    expect(scopeToUserFilter({ kind: 'department', departmentId: 'dept-eng' })).toEqual({
      departmentId: 'dept-eng',
    });
  });

  it('maps a null-departmentId _department scope to a deny-all filter', () => {
    expect(scopeToUserFilter({ kind: 'department', departmentId: null })).toEqual({
      id: { in: ['__none__'] },
    });
  });

  it('maps _team to an id-in filter, deny-all when empty', () => {
    expect(scopeToUserFilter({ kind: 'team', userIds: ['a', 'b'] })).toEqual({
      id: { in: ['a', 'b'] },
    });
    expect(scopeToUserFilter({ kind: 'team', userIds: [] })).toEqual({
      id: { in: ['__none__'] },
    });
  });

  it('maps _own to a single-id filter', () => {
    expect(scopeToUserFilter({ kind: 'own', userId: 'emp-4' })).toEqual({ id: 'emp-4' });
  });
});

describe('isUserInScope', () => {
  it('_all always matches', () => {
    expect(isUserInScope({ kind: 'all' }, 'anyone', 'any-dept')).toBe(true);
  });

  it('_department matches same department only, and never matches a null departmentId', () => {
    const scope: AccessScope = { kind: 'department', departmentId: 'dept-eng' };
    expect(isUserInScope(scope, 'u1', 'dept-eng')).toBe(true);
    expect(isUserInScope(scope, 'u1', 'dept-sales')).toBe(false);
    expect(isUserInScope({ kind: 'department', departmentId: null }, 'u1', null)).toBe(false);
  });

  it('_team matches only ids in the resolved population', () => {
    const scope = { kind: 'team' as const, userIds: ['a', 'b'] };
    expect(isUserInScope(scope, 'a', null)).toBe(true);
    expect(isUserInScope(scope, 'z', null)).toBe(false);
  });

  it('_own matches only the exact user id', () => {
    const scope = { kind: 'own' as const, userId: 'emp-4' };
    expect(isUserInScope(scope, 'emp-4', null)).toBe(true);
    expect(isUserInScope(scope, 'emp-5', null)).toBe(false);
  });
});

describe('isOtherUserInScope', () => {
  it('excludes the acting user even when _team scope self-includes them', () => {
    // getManagerScopeUserIds always seeds the acting manager's own id into
    // _team — correct for view scopes, wrong for a write/approval gate.
    const scope = { kind: 'team' as const, userIds: ['mgr-1', 'report-1'] };
    expect(isOtherUserInScope(scope, 'mgr-1', 'mgr-1', null)).toBe(false);
    expect(isOtherUserInScope(scope, 'mgr-1', 'report-1', null)).toBe(true);
  });

  it('excludes the acting user under _all scope too', () => {
    expect(isOtherUserInScope({ kind: 'all' }, 'admin-1', 'admin-1', null)).toBe(false);
    expect(isOtherUserInScope({ kind: 'all' }, 'admin-1', 'someone-else', null)).toBe(true);
  });

  it('matches isUserInScope for a genuinely different target', () => {
    const scope: AccessScope = { kind: 'department', departmentId: 'dept-eng' };
    expect(isOtherUserInScope(scope, 'mgr-1', 'u1', 'dept-eng')).toBe(true);
  });
});
