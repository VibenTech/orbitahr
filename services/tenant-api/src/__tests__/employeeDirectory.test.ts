import { describe, expect, it } from 'bun:test';
import { isWithinEmployeeScope, toDirectoryRow } from '../services/employeeService';

const record = { id: 'e1', managerId: 'm1', departmentId: 'd1' };

describe('employee record scope', () => {
  it('covers own record, direct reports, department and everyone', () => {
    const check = (scope: 'own' | 'team' | 'department' | 'all', employeeId: string | null, departmentId: string | null = null) =>
      isWithinEmployeeScope(record, { scope, employeeId, departmentId });
    expect(check('own', 'e1')).toBe(true);
    expect(check('own', 'm1')).toBe(false);
    expect(check('team', 'm1')).toBe(true);
    expect(check('team', 'other')).toBe(false);
    expect(check('department', 'other', 'd1')).toBe(true);
    expect(check('department', 'other', 'd2')).toBe(false);
    expect(check('all', null)).toBe(true);
  });

  it('never matches missing ids against each other', () => {
    const orphan = { id: 'e2', managerId: null, departmentId: null };
    expect(isWithinEmployeeScope(orphan, { scope: 'team', employeeId: null, departmentId: null })).toBe(false);
    expect(isWithinEmployeeScope(orphan, { scope: 'department', employeeId: null, departmentId: null })).toBe(false);
  });
});

describe('directory row', () => {
  it('keeps identity fields and drops private ones', () => {
    const row = toDirectoryRow({ id: 'e1', name: 'A B', email: 'a@example.test', salary: 1, phone: '1', address: 'x', bankName: 'b' });
    expect(row).toEqual({ id: 'e1', name: 'A B', email: 'a@example.test' });
  });
});
