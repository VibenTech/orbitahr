import { describe, it, expect } from 'bun:test';
import { TaxSchemeService, type TaxBracketRow } from '../services/taxSchemeService';

/* calculateTax is called from the payroll engine with brackets AND income both
   in cents, so everything here is cents. `D(x)` reads as dollars. */

const svc = new TaxSchemeService();
const D = (dollars: number) => dollars * 100;

/** 0–10k @0% · 10k–50k @10% · 50k+ @20% (annual, dollars). */
function ladder(exemptions: { slab1?: number; slab2?: number; slab3?: number } = {}): TaxBracketRow[] {
  return [
    { id: '1', lowerBound: D(0), upperBound: D(10_000), ratePercent: 0, exemption: D(exemptions.slab1 ?? 0) },
    { id: '2', lowerBound: D(10_000), upperBound: D(50_000), ratePercent: 10, exemption: D(exemptions.slab2 ?? 0) },
    { id: '3', lowerBound: D(50_000), upperBound: null, ratePercent: 20, exemption: D(exemptions.slab3 ?? 0) },
  ];
}

describe('calculateTax — progressive slices', () => {
  it('taxes each slab at its own marginal rate', () => {
    // 10k@0 + 40k@10% (4,000) + 50k@20% (10,000) = 14,000
    expect(svc.calculateTax(ladder(), D(100_000))).toBe(D(14_000));
  });

  it('taxes only the portion above the threshold', () => {
    // 10k@0 + 20k@10% = 2,000
    expect(svc.calculateTax(ladder(), D(30_000))).toBe(D(2_000));
  });

  it('charges nothing inside the zero-rated slab', () => {
    expect(svc.calculateTax(ladder(), D(5_000))).toBe(0);
  });

  it('never returns a negative tax', () => {
    expect(svc.calculateTax(ladder({ slab2: 999_999 }), D(30_000))).toBe(0);
  });

  it('does not depend on bracket ordering (each slice is independent)', () => {
    const shuffled = [...ladder()].reverse();
    expect(svc.calculateTax(shuffled, D(100_000))).toBe(D(14_000));
  });

  it('handles an open-ended top slab', () => {
    // 10k@0 + 40k@10% (4,000) + 950k@20% (190,000)
    expect(svc.calculateTax(ladder(), D(1_000_000))).toBe(D(194_000));
  });
});

describe('calculateTax — exemptions', () => {
  /* Regression: the exemption used to be subtracted from EVERY slab the income
     passed through, so a single allowance was discounted once per slab. It
     belongs only to the slab the income actually lands in. */

  it('applies the exemption of the slab the income lands in', () => {
    // Income 30k lands in slab 2: (30k - 10k - 5k) @10% = 1,500
    expect(svc.calculateTax(ladder({ slab2: 5_000 }), D(30_000))).toBe(D(1_500));
  });

  it('does NOT apply the exemption of a slab the income has fully passed', () => {
    // Income 100k blows past slab 2, so slab 2 is consumed at its full width
    // and its exemption must not discount anything. Pre-fix this returned 13,500.
    expect(svc.calculateTax(ladder({ slab2: 5_000 }), D(100_000))).toBe(D(14_000));
  });

  it('applies the exemption of the open-ended top slab', () => {
    // 4,000 + (50k - 5k) @20% = 4,000 + 9,000 = 13,000
    expect(svc.calculateTax(ladder({ slab3: 5_000 }), D(100_000))).toBe(D(13_000));
  });

  it('is a no-op when every exemption is zero (the default)', () => {
    // Guards existing tenant data: TaxBracket.exemption defaults to 0.
    for (const income of [0, D(5_000), D(30_000), D(100_000), D(1_000_000)]) {
      expect(svc.calculateTax(ladder({}), income)).toBe(svc.calculateTax(ladder(), income));
    }
  });
});

describe('calculateTax — edges', () => {
  it('returns 0 for zero income', () => {
    expect(svc.calculateTax(ladder(), 0)).toBe(0);
  });

  it('returns 0 with no brackets configured', () => {
    expect(svc.calculateTax([], D(100_000))).toBe(0);
  });

  it('returns whole cents', () => {
    const odd = svc.calculateTax(ladder(), D(33_333) + 33);
    expect(Number.isInteger(odd)).toBe(true);
  });
});
