import { describe, it, expect } from 'bun:test';
import { hasPermission } from '../utils/hasPermission';

describe('hasPermission helper', () => {
  it('allows isSuperAdmin to bypass all checks', () => {
    const superAdminUser = { role: 'EMPLOYEE', isSuperAdmin: true, permissions: [], userId: 'emp-super' };

    expect(hasPermission(superAdminUser, 'any:permission')).toBe(true);
  });

  it('checks exact permission matching', () => {
    const user = { role: 'EMPLOYEE', permissions: ['employees:view', 'payroll:process'], userId: 'user-1' };
    expect(hasPermission(user, 'employees:view')).toBe(true);
    expect(hasPermission(user, 'payroll:process')).toBe(true);
    expect(hasPermission(user, 'employees:create')).toBe(false);
  });
});
