import { describe, it, expect, mock } from 'bun:test';
import { hasPermission } from '../utils/hasPermission';
import { UserRole } from '../types';

describe('hasPermission helper', () => {
  it('allows ADMIN role and isSuperAdmin to bypass all checks', () => {
    const adminUser = { role: 'ADMIN', permissions: [], userId: 'adm-1' };
    const superAdminUser = { role: 'EMPLOYEE', isSuperAdmin: true, permissions: [], userId: 'emp-super' };

    expect(hasPermission(adminUser, 'any:permission')).toBe(true);
    expect(hasPermission(superAdminUser, 'any:permission')).toBe(true);
  });

  it('correctly falls back to legacy roles when permissions array is absent', () => {
    const hrUser = { role: 'HR', userId: 'hr-1' };
    const managerUser = { role: 'MANAGER', userId: 'mgr-1' };
    const employeeUser = { role: 'EMPLOYEE', userId: 'emp-1' };

    // HR legacy checks
    expect(hasPermission(hrUser, 'offboarding:process')).toBe(true);
    expect(hasPermission(hrUser, 'jobs:create')).toBe(true);
    expect(hasPermission(hrUser, 'roles:manage')).toBe(false);
    expect(hasPermission(hrUser, 'settings:edit')).toBe(false);

    // Manager legacy checks
    expect(hasPermission(managerUser, 'leave:approve_team')).toBe(true);
    expect(hasPermission(managerUser, 'projects:create')).toBe(true);
    expect(hasPermission(managerUser, 'offboarding:process')).toBe(false);

    // Employee legacy checks
    expect(hasPermission(employeeUser, 'leave:view_own')).toBe(true);
    expect(hasPermission(employeeUser, 'leave:view_team')).toBe(false);
  });

  it('respects compatibility mapping for coarse-to-granular dual-grants', () => {
    const hrUser = { role: 'EMPLOYEE', permissions: ['employees:manage'], userId: 'user-1' };
    expect(hasPermission(hrUser, 'employees:view')).toBe(true);
    expect(hasPermission(hrUser, 'employees:create')).toBe(true);
    expect(hasPermission(hrUser, 'employees:delete')).toBe(true);
    expect(hasPermission(hrUser, 'payroll:view_all')).toBe(false);

    const payrollUser = { role: 'EMPLOYEE', permissions: ['payroll:manage'], userId: 'user-2' };
    expect(hasPermission(payrollUser, 'payroll:process')).toBe(true);
    expect(hasPermission(payrollUser, 'payroll:mark_paid')).toBe(true);
    expect(hasPermission(payrollUser, 'employees:view')).toBe(false);
  });
});
