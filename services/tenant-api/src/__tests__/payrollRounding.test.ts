import { describe, expect, it } from 'bun:test';
import { reconcileComponentAmounts, roundAmountsPreservingTotal } from '../services/payrollService';

describe('roundAmountsPreservingTotal', () => {
  it('assigns residual cents by largest remainder and preserves the rounded total', () => {
    const result = roundAmountsPreservingTotal([33.333, 33.333, 33.333]);

    expect(result).toEqual([34, 33, 33]);
    expect(result.reduce((sum, amount) => sum + amount, 0)).toBe(100);
  });

  it('uses input order as a deterministic tie-break', () => {
    expect(roundAmountsPreservingTotal([10.5, 20.5])).toEqual([11, 20]);
  });

  it('handles negative adjustments without losing the aggregate', () => {
    const result = roundAmountsPreservingTotal([-10.4, -20.4, 5.2]);

    expect(result.reduce((sum, amount) => sum + amount, 0)).toBe(-26);
    expect(result).toEqual([-11, -20, 5]);
  });

  it('rejects invalid monetary values', () => {
    expect(() => roundAmountsPreservingTotal([10, Number.NaN])).toThrow(/non-finite/);
  });
});

describe('reconcileComponentAmounts', () => {
  it('reconciles earnings and deductions independently', () => {
    const lines = [
      { type: 'EARNING' as const, rawAmount: 33.333 },
      { type: 'DEDUCTION' as const, rawAmount: 10.5 },
      { type: 'EARNING' as const, rawAmount: 33.333 },
      { type: 'DEDUCTION' as const, rawAmount: 20.5 },
      { type: 'EARNING' as const, rawAmount: 33.333 },
    ];

    const result = reconcileComponentAmounts(lines);

    expect(result).toEqual([34, 11, 33, 20, 33]);
    expect(result[0]! + result[2]! + result[4]!).toBe(100);
    expect(result[1]! + result[3]!).toBe(31);
  });
});
