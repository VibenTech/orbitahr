import { describe, it, expect } from 'bun:test';
import type { Request } from 'express';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* Field-level enforcement (leave module) — the audit's canonical case:
 * an admin can exclude leave.reason / leave.document in the Role Builder, and
 * the exclusion must actually strip those keys from the API response. */

const LEAVE_READ_MAP: Record<string, readonly string[]> = {
  type: ['type'], start_date: ['startDate'], end_date: ['endDate'], days: ['days'],
  reason: ['reason'], document: ['documentUrl'], status: ['status'],
};
const ALWAYS_KEEP = ['id', 'employeeId', 'employeeName', 'leaveTypeId'] as const;

const SAMPLE = {
  id: 'lr-1', employeeId: 'e-1', employeeName: 'Alice', leaveTypeId: 'lt-1',
  type: 'Annual', startDate: '2026-03-01', endDate: '2026-03-02', days: 2,
  reason: 'SENSITIVE medical reason', documentUrl: 'https://…/note.pdf', status: 'PENDING',
};

function reqWithFieldRule(rule: { mode: string; list: string[] } | null): Request {
  return {
    user: rule
      ? { isSuperAdmin: false, detailedPermissions: [{ module: 'leave', action: 'view', fields: rule }] }
      : { isSuperAdmin: true },
  } as unknown as Request;
}

describe('leave field-level enforcement', () => {
  it('strips reason + document when the role excludes them', () => {
    const rule = expandFieldRule(
      getFieldRule(reqWithFieldRule({ mode: 'exclude', list: ['reason', 'document'] }), 'leave', 'view'),
      LEAVE_READ_MAP,
    );
    const out = filterFields(SAMPLE, rule, ALWAYS_KEEP) as Record<string, unknown>;
    expect(out.reason).toBeUndefined();
    expect(out.documentUrl).toBeUndefined();
    // Non-excluded fields survive.
    expect(out.type).toBe('Annual');
    expect(out.status).toBe('PENDING');
    expect(out.employeeName).toBe('Alice');
  });

  it('include-mode keeps only the allowed fields plus structural keys', () => {
    const rule = expandFieldRule(
      getFieldRule(reqWithFieldRule({ mode: 'include', list: ['status', 'type'] }), 'leave', 'view'),
      LEAVE_READ_MAP,
    );
    const out = filterFields(SAMPLE, rule, ALWAYS_KEEP) as Record<string, unknown>;
    expect(out.status).toBe('PENDING');
    expect(out.type).toBe('Annual');
    expect(out.id).toBe('lr-1'); // always-keep
    expect(out.reason).toBeUndefined();
    expect(out.days).toBeUndefined();
  });

  it('a super-admin (open rule) sees everything', () => {
    const rule = expandFieldRule(getFieldRule(reqWithFieldRule(null), 'leave', 'view'), LEAVE_READ_MAP);
    const out = filterFields(SAMPLE, rule, ALWAYS_KEEP) as Record<string, unknown>;
    expect(out.reason).toBe('SENSITIVE medical reason');
    expect(out.documentUrl).toBeDefined();
  });

  it('filters arrays correctly in exclude mode, preserving structural keys and omitting restricted fields', () => {
    const rule = expandFieldRule(
      getFieldRule(reqWithFieldRule({ mode: 'exclude', list: ['reason', 'document'] }), 'leave', 'view'),
      LEAVE_READ_MAP,
    );
    const list = [SAMPLE, { ...SAMPLE, id: 'lr-2', employeeName: 'Bob' }];
    const out = filterFields(list, rule, ALWAYS_KEEP) as Record<string, unknown>[];
    expect(Array.isArray(out)).toBe(true);
    expect(out.length).toBe(2);
    expect(out[0]?.reason).toBeUndefined();
    expect(out[0]?.documentUrl).toBeUndefined();
    expect(out[0]?.employeeName).toBe('Alice');
    expect(out[1]?.id).toBe('lr-2');
    expect(out[1]?.employeeName).toBe('Bob');
    expect(out[1]?.reason).toBeUndefined();
  });

  it('filters arrays correctly in include mode, preserving structural keys and requested fields', () => {
    const rule = expandFieldRule(
      getFieldRule(reqWithFieldRule({ mode: 'include', list: ['status', 'days'] }), 'leave', 'view'),
      LEAVE_READ_MAP,
    );
    const list = [SAMPLE, { ...SAMPLE, id: 'lr-2', days: 5 }];
    const out = filterFields(list, rule, ALWAYS_KEEP) as Record<string, unknown>[];
    expect(Array.isArray(out)).toBe(true);
    expect(out.length).toBe(2);
    expect(out[0]?.status).toBe('PENDING');
    expect(out[0]?.days).toBe(2);
    expect(out[0]?.id).toBe('lr-1');
    expect(out[0]?.reason).toBeUndefined();
    expect(out[1]?.id).toBe('lr-2');
    expect(out[1]?.days).toBe(5);
    expect(out[1]?.reason).toBeUndefined();
  });

  it('handles empty arrays gracefully', () => {
    const rule = expandFieldRule(
      getFieldRule(reqWithFieldRule({ mode: 'exclude', list: ['reason'] }), 'leave', 'view'),
      LEAVE_READ_MAP,
    );
    const out = filterFields([], rule, ALWAYS_KEEP);
    expect(out).toEqual([]);
  });
});
