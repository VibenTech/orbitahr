import { describe, it, expect } from 'bun:test';
import { toDbScope, fromPermissionRow, validatePermissionInput } from '../services/rbacShared';

/* RBAC scope-drift fix: `department` is a first-class, enforced scope.
 * Before the fix, the admin round-trip could not WRITE it (SCOPE_TO_DB had
 * only own/team/all) and folded DEPARTMENT -> 'team' on READ, so the 11
 * department enforcement branches in the services were unreachable. */

describe('department scope round-trip', () => {
  it('writes department -> DEPARTMENT enum', () => {
    expect(toDbScope('department')).toBe('DEPARTMENT');
  });

  it('reads a DEPARTMENT row back as department (no longer folded to team)', () => {
    const p = fromPermissionRow({
      module: 'leave', action: 'VIEW', scope: 'DEPARTMENT', fieldMode: 'ALL', fieldList: [],
    });
    expect(p.scope).toBe('department');
  });

  it('is lossless: DEPARTMENT -> department -> DEPARTMENT', () => {
    const read = fromPermissionRow({
      module: 'employee', action: 'EDIT', scope: 'DEPARTMENT', fieldMode: 'ALL', fieldList: [],
    });
    expect(toDbScope(read.scope)).toBe('DEPARTMENT');
  });

  it('validation accepts a department-scoped permission', () => {
    expect(() =>
      validatePermissionInput({
        module: 'leave', action: 'view', scope: 'department', fields: { mode: 'all', list: [] },
      }),
    ).not.toThrow();
  });

  it('WORKSPACE / ORGANIZATION still fold to all (no distinct enforcement here)', () => {
    expect(fromPermissionRow({ module: 'leave', action: 'VIEW', scope: 'WORKSPACE', fieldMode: 'ALL', fieldList: [] }).scope).toBe('all');
    expect(fromPermissionRow({ module: 'leave', action: 'VIEW', scope: 'ORGANIZATION', fieldMode: 'ALL', fieldList: [] }).scope).toBe('all');
  });
});
