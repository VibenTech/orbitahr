/* ────────────────────────────────────────────────────────────────────
   Payroll formula evaluator.

   Formulas are tenant-authored configuration (PayrollComponent.formula),
   so they are parsed and walked, never handed to the JS runtime.
   `eval` / `new Function` / vm would turn a Settings text field into
   remote code execution against the API process — this module exists
   precisely so that never happens.

   Grammar (precedence low → high):
     expr    := term (('+' | '-') term)*
     term    := factor (('*' | '/') factor)*
     factor  := '-'? primary
     primary := number | identifier | call | '(' expr ')'
     call    := identifier '(' expr (',' expr)* ')'

   Variables and literals are MAJOR currency units (dollars), which is
   what an admin writing `base * 0.1 + 500` expects. The caller converts
   the result to cents.
──────────────────────────────────────────────────────────────────── */

const MAX_EXPRESSION_LENGTH = 500;
const MAX_TOKENS = 200;

type TokenType = 'number' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma';
interface Token {
  type: TokenType;
  value: string;
}

const FUNCTIONS: Record<string, { arity: number | 'variadic'; apply: (args: number[]) => number }> = {
  min: { arity: 'variadic', apply: (a) => Math.min(...a) },
  max: { arity: 'variadic', apply: (a) => Math.max(...a) },
  abs: { arity: 1, apply: (a) => Math.abs(a[0] as number) },
  round: { arity: 1, apply: (a) => Math.round(a[0] as number) },
  floor: { arity: 1, apply: (a) => Math.floor(a[0] as number) },
  ceil: { arity: 1, apply: (a) => Math.ceil(a[0] as number) },
};

export class FormulaError extends Error {}

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i] as string;

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++;
      continue;
    }

    if (ch >= '0' && ch <= '9') {
      let num = '';
      let seenDot = false;
      while (i < src.length) {
        const c = src[i] as string;
        if (c >= '0' && c <= '9') {
          num += c;
        } else if (c === '.' && !seenDot) {
          seenDot = true;
          num += c;
        } else {
          break;
        }
        i++;
      }
      tokens.push({ type: 'number', value: num });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < src.length && /[a-zA-Z0-9_]/.test(src[i] as string)) {
        ident += src[i];
        i++;
      }
      tokens.push({ type: 'ident', value: ident });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') { tokens.push({ type: 'lparen', value: ch }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'rparen', value: ch }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'comma', value: ch }); i++; continue; }

    throw new FormulaError(`Unexpected character "${ch}" in formula`);
  }

  if (tokens.length > MAX_TOKENS) throw new FormulaError('Formula is too complex');
  return tokens;
}

class Parser {
  private pos = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly scope: Record<string, number>,
  ) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private next(): Token | undefined {
    return this.tokens[this.pos++];
  }

  parse(): number {
    const value = this.expr();
    if (this.pos < this.tokens.length) {
      throw new FormulaError(`Unexpected "${this.peek()?.value}" in formula`);
    }
    return value;
  }

  private expr(): number {
    let left = this.term();
    for (;;) {
      const t = this.peek();
      if (t?.type === 'op' && (t.value === '+' || t.value === '-')) {
        this.next();
        const right = this.term();
        left = t.value === '+' ? left + right : left - right;
      } else {
        return left;
      }
    }
  }

  private term(): number {
    let left = this.factor();
    for (;;) {
      const t = this.peek();
      if (t?.type === 'op' && (t.value === '*' || t.value === '/')) {
        this.next();
        const right = this.factor();
        if (t.value === '/') {
          if (right === 0) throw new FormulaError('Division by zero in formula');
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        return left;
      }
    }
  }

  private factor(): number {
    const t = this.peek();
    if (t?.type === 'op' && t.value === '-') {
      this.next();
      return -this.factor();
    }
    if (t?.type === 'op' && t.value === '+') {
      this.next();
      return this.factor();
    }
    return this.primary();
  }

  private primary(): number {
    const t = this.next();
    if (!t) throw new FormulaError('Formula ended unexpectedly');

    if (t.type === 'number') {
      const n = Number(t.value);
      if (!Number.isFinite(n)) throw new FormulaError(`Invalid number "${t.value}" in formula`);
      return n;
    }

    if (t.type === 'lparen') {
      const value = this.expr();
      const close = this.next();
      if (close?.type !== 'rparen') throw new FormulaError('Missing ")" in formula');
      return value;
    }

    if (t.type === 'ident') {
      const name = t.value;

      // Function call?
      if (this.peek()?.type === 'lparen') {
        this.next(); // consume '('
        const fn = FUNCTIONS[name.toLowerCase()];
        if (!fn) throw new FormulaError(`Unknown function "${name}" in formula`);
        const args: number[] = [];
        if (this.peek()?.type !== 'rparen') {
          args.push(this.expr());
          while (this.peek()?.type === 'comma') {
            this.next();
            args.push(this.expr());
          }
        }
        const close = this.next();
        if (close?.type !== 'rparen') throw new FormulaError(`Missing ")" after ${name}(`);
        if (args.length === 0) throw new FormulaError(`${name}() needs at least one argument`);
        if (fn.arity !== 'variadic' && args.length !== fn.arity) {
          throw new FormulaError(`${name}() takes ${fn.arity} argument(s), got ${args.length}`);
        }
        return fn.apply(args);
      }

      // Variable. hasOwnProperty, not `scope[name]`: a bare property read walks
      // the prototype chain, so `constructor`, `toString` and `__proto__` would
      // resolve to real JS objects instead of being rejected as unknown names.
      if (!Object.prototype.hasOwnProperty.call(this.scope, name)) {
        const known = Object.keys(this.scope).sort().join(', ');
        throw new FormulaError(`Unknown value "${name}" in formula. Available: ${known || 'none'}`);
      }
      const value = this.scope[name];
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new FormulaError(`Value "${name}" is not a number`);
      }
      return value;
    }

    throw new FormulaError(`Unexpected "${t.value}" in formula`);
  }
}

/**
 * Evaluate `expr` against `scope`. Both the variables and the result are major
 * currency units. Throws `FormulaError` with an admin-readable message on any
 * malformed input — callers decide whether that fails the payroll run or the
 * component's validation.
 */
export function evaluateFormula(expr: string, scope: Record<string, number>): number {
  if (!expr?.trim()) throw new FormulaError('Formula is empty');
  if (expr.length > MAX_EXPRESSION_LENGTH) throw new FormulaError('Formula is too long');

  const result = new Parser(tokenize(expr), scope).parse();

  if (!Number.isFinite(result)) throw new FormulaError('Formula did not produce a finite number');
  return result;
}

/** Validate a formula at configuration time against the names it may use, so a
 *  broken expression is rejected when it is saved rather than at payroll run. */
export function assertValidFormula(expr: string, availableNames: string[]): void {
  const probeScope: Record<string, number> = {};
  for (const name of availableNames) probeScope[name] = 1;
  evaluateFormula(expr, probeScope);
}
