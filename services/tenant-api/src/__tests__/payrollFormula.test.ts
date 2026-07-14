import { describe, it, expect } from 'bun:test';
import { evaluateFormula, assertValidFormula, FormulaError } from '../utils/formula';

/* Formulas are tenant-authored config (PayrollComponent.formula). They are
   parsed and walked, never handed to the JS runtime — these tests exist mainly
   to keep it that way. If someone ever "simplifies" formula.ts to use eval or
   new Function, the rejection block below is what should stop them. */

const scope = { base: 5000, gross: 6200, periods: 12, basic: 3000, hra: 1200 };

describe('evaluateFormula — arithmetic', () => {
  const cases: [string, number][] = [
    ['base * 0.1', 500],
    ['basic + hra', 4200],
    ['base * 0.05 + 200', 450],
    ['(base + hra) / 2', 3100],
    ['base * (1 + 0.1)', 5500],
    ['gross - basic', 3200],
    ['-base + 6000', 1000],
    ['base / periods', 5000 / 12],
  ];

  for (const [expr, want] of cases) {
    it(`${expr} = ${want}`, () => {
      expect(evaluateFormula(expr, scope)).toBeCloseTo(want, 9);
    });
  }

  it('honours operator precedence (* binds tighter than +)', () => {
    expect(evaluateFormula('100 + 2 * 10', scope)).toBe(120);
  });

  it('honours parentheses over precedence', () => {
    expect(evaluateFormula('(100 + 2) * 10', scope)).toBe(1020);
  });
});

describe('evaluateFormula — functions', () => {
  it('min/max cap a value', () => {
    expect(evaluateFormula('min(base * 0.1, 400)', scope)).toBe(400);
    expect(evaluateFormula('max(basic * 0.02, 100)', scope)).toBe(100);
  });

  it('rounds, floors, ceils and abs', () => {
    expect(evaluateFormula('round(base / 3)', scope)).toBe(1667);
    expect(evaluateFormula('floor(base / 300)', scope)).toBe(16);
    expect(evaluateFormula('ceil(base / 300)', scope)).toBe(17);
    expect(evaluateFormula('abs(0 - base)', scope)).toBe(5000);
  });

  it('rejects a wrong-arity call', () => {
    expect(() => evaluateFormula('round(1, 2)', scope)).toThrow(FormulaError);
  });
});

describe('evaluateFormula — rejects anything that could reach the runtime', () => {
  // Each of these must throw a typed FormulaError, never evaluate.
  const hostile = [
    'process.exit(1)',
    'require("fs")',
    'constructor.constructor("return 1")()',
    'global',
    'globalThis',
    'this',
    'base; process',
    'base.toString()',
    // Prototype-chain reads: a bare scope[name] lookup would resolve these to
    // real JS objects instead of rejecting them as unknown names.
    '__proto__',
    'constructor',
    'toString',
    'valueOf',
    'hasOwnProperty',
  ];

  for (const expr of hostile) {
    it(`rejects ${JSON.stringify(expr)}`, () => {
      expect(() => evaluateFormula(expr, scope)).toThrow(FormulaError);
    });
  }
});

describe('evaluateFormula — malformed input', () => {
  it('rejects division by zero rather than returning Infinity', () => {
    expect(() => evaluateFormula('base / 0', scope)).toThrow(/Division by zero/);
  });

  it('names the unknown variable so an admin can fix the typo', () => {
    expect(() => evaluateFormula('unknownThing * 2', scope)).toThrow(/Unknown value "unknownThing"/);
  });

  it('rejects an unknown function', () => {
    expect(() => evaluateFormula('nosuchfn(base)', scope)).toThrow(/Unknown function/);
  });

  it('rejects incomplete expressions and unbalanced parens', () => {
    expect(() => evaluateFormula('base +', scope)).toThrow(FormulaError);
    expect(() => evaluateFormula('(base * 2', scope)).toThrow(FormulaError);
  });

  it('rejects an empty formula', () => {
    expect(() => evaluateFormula('', scope)).toThrow(FormulaError);
    expect(() => evaluateFormula('   ', scope)).toThrow(FormulaError);
  });

  it('rejects an absurdly long formula', () => {
    expect(() => evaluateFormula('base +'.repeat(200) + '1', scope)).toThrow(FormulaError);
  });
});

describe('assertValidFormula — config-time validation', () => {
  it('accepts a formula referencing known pay-head codes', () => {
    expect(() => assertValidFormula('min(hra * 0.5, 1000) + base * 0.01', ['base', 'gross', 'periods', 'hra'])).not.toThrow();
  });

  it('rejects a reference to a pay head that does not exist', () => {
    expect(() => assertValidFormula('bonus * 2', ['base', 'gross', 'periods'])).toThrow(/Unknown value "bonus"/);
  });
});
