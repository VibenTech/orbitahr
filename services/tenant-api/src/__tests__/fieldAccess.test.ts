import { describe, expect, it } from 'bun:test';
import {
  canSeeField,
  disallowedWriteFields,
  expandFieldRule,
  filterFields,
  filterFieldsOne,
  type FieldRule,
} from '../utils/fieldAccess';

describe('fieldAccess — filterFields and filterFieldsOne', () => {
  const sampleObject = {
    id: 'emp_123',
    firstName: 'John',
    lastName: 'Doe',
    salary: 100000,
    ssn: '000-00-0000',
    departmentId: 'dept_1',
  };

  const sampleArray = [
    { id: '1', name: 'Alice', salary: 50000, role: 'Engineer' },
    { id: '2', name: 'Bob', salary: 60000, role: 'Designer' },
  ];

  describe("mode === 'all'", () => {
    const allRule: FieldRule = { mode: 'all', list: [] };

    it('returns the exact same reference for single objects without mutation', () => {
      const res = filterFieldsOne(sampleObject, allRule);
      expect(res).toBe(sampleObject);
    });

    it('returns the exact same array reference for arrays without allocating new array', () => {
      const res = filterFields(sampleArray, allRule);
      expect(res).toBe(sampleArray);
    });
  });

  describe("mode === 'include'", () => {
    const includeRule: FieldRule = {
      mode: 'include',
      list: ['firstName', 'departmentId'],
    };

    it('keeps allowed fields and alwaysKeep keys for a single object', () => {
      const res = filterFieldsOne(sampleObject, includeRule, ['id']);
      expect(res).toEqual({
        id: 'emp_123',
        firstName: 'John',
        departmentId: 'dept_1',
      });
      expect(res).not.toHaveProperty('salary');
      expect(res).not.toHaveProperty('ssn');
    });

    it('filters arrays correctly while preserving alwaysKeep keys across elements', () => {
      const rule: FieldRule = { mode: 'include', list: ['name'] };
      const res = filterFields(sampleArray, rule, ['id']);

      expect(res).toEqual([
        { id: '1', name: 'Alice' },
        { id: '2', name: 'Bob' },
      ]);
    });
  });

  describe("mode === 'exclude'", () => {
    const excludeRule: FieldRule = {
      mode: 'exclude',
      list: ['salary', 'ssn'],
    };

    it('strips excluded fields from a single object', () => {
      const res = filterFieldsOne(sampleObject, excludeRule, ['id']);
      expect(res).toEqual({
        id: 'emp_123',
        firstName: 'John',
        lastName: 'Doe',
        departmentId: 'dept_1',
      });
      expect(res).not.toHaveProperty('salary');
      expect(res).not.toHaveProperty('ssn');
    });

    it('strips excluded fields from arrays', () => {
      const rule: FieldRule = { mode: 'exclude', list: ['salary'] };
      const res = filterFields(sampleArray, rule, ['id']);

      expect(res).toEqual([
        { id: '1', name: 'Alice', role: 'Engineer' },
        { id: '2', name: 'Bob', role: 'Designer' },
      ]);
    });

    it('does not strip excluded fields if they are in alwaysKeep', () => {
      const rule: FieldRule = { mode: 'exclude', list: ['id', 'salary'] };
      const res = filterFieldsOne(sampleObject, rule, ['id']);

      expect(res).toHaveProperty('id');
      expect(res).not.toHaveProperty('salary');
    });
  });

  describe('Edge cases', () => {
    it('handles empty arrays gracefully', () => {
      const rule: FieldRule = { mode: 'include', list: ['name'] };
      const empty: any[] = [];
      expect(filterFields(empty, rule)).toBe(empty);
    });

    it('handles null / undefined data safely', () => {
      const rule: FieldRule = { mode: 'include', list: ['name'] };
      expect(filterFields(null as any, rule)).toBeNull();
      expect(filterFields(undefined as any, rule)).toBeUndefined();
    });
  });
});

describe('canSeeField, expandFieldRule, disallowedWriteFields', () => {
  it('canSeeField checks field visibility correctly', () => {
    const includeRule: FieldRule = { mode: 'include', list: ['name', 'email'] };
    expect(canSeeField(includeRule, 'name')).toBe(true);
    expect(canSeeField(includeRule, 'salary')).toBe(false);

    const excludeRule: FieldRule = { mode: 'exclude', list: ['salary'] };
    expect(canSeeField(excludeRule, 'name')).toBe(true);
    expect(canSeeField(excludeRule, 'salary')).toBe(false);

    const allRule: FieldRule = { mode: 'all', list: [] };
    expect(canSeeField(allRule, 'salary')).toBe(true);
  });

  it('expandFieldRule expands aliases correctly', () => {
    const rule: FieldRule = { mode: 'include', list: ['start_date', 'pay'] };
    const aliasMap = {
      start_date: ['startDate', 'hireDate'],
      pay: ['baseSalary', 'netPay'],
    };

    const expanded = expandFieldRule(rule, aliasMap);
    expect(expanded).toEqual({
      mode: 'include',
      list: ['startDate', 'hireDate', 'baseSalary', 'netPay'],
    });
  });

  it('disallowedWriteFields detects non-permitted write keys', () => {
    const includeRule: FieldRule = { mode: 'include', list: ['name', 'email'] };
    const body = { name: 'Alice', email: 'a@b.com', salary: 100000, roleId: 'role_1' };

    const violations = disallowedWriteFields(body, includeRule, ['roleId']);
    expect(violations).toEqual(['salary']);
  });
});
