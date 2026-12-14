import { describe, expect, it } from 'bun:test';
import { systemRoleRows } from '../src/systemRoles';

const roles = new Map(systemRoleRows().map((role) => [role.name, role]));

describe('default roles for new tenants', () => {
  it('includes every documented role', () => {
    expect([...roles.keys()]).toEqual(['Super Admin', 'HR Manager', 'People Manager', 'Employee']);
  });

  it('gives organization-wide access to Super Admin only', () => {
    for (const role of roles.values()) {
      const hasAll = role.permissions.some((p) => p.scope === 'ALL');
      expect(hasAll).toBe(role.name === 'Super Admin');
    }
  });

  it('keeps Employee access to payroll and employee records to their own', () => {
    const grants = roles.get('Employee')!.permissions.filter((p) => ['payroll', 'employee'].includes(p.module));
    expect(grants.map((p) => `${p.module}:${p.action}:${p.scope}`).sort()).toEqual(['employee:VIEW:OWN', 'payroll:VIEW:OWN']);
  });

  it('has no duplicate module and action within a role', () => {
    for (const role of roles.values()) {
      const keys = role.permissions.map((p) => `${p.module}:${p.action}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});
