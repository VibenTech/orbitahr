// @ts-expect-error Bun supplies its test APIs at runtime; the app targets Next.js.
import { describe, expect, it } from 'bun:test';
import { parseLeadCsv } from '../lib/marketing';
describe('marketing CSV imports', () => {
  it('supports quoted commas, escaped quotes, newlines and CRLF', () => {
    const rows = parseLeadCsv('email,name,company,consentSource\r\na@example.test,"A, B","Example ""Company""","Event\nopt-in"\r\n');
    expect(rows).toEqual([{ email: 'a@example.test', name: 'A, B', company: 'Example "Company"', consentSource: 'Event\nopt-in' }]);
  });
  it('requires an email column and rejects unfinished quotes', () => {
    expect(() => parseLeadCsv('name\nTest')).toThrow('email column');
    expect(() => parseLeadCsv('email,name\na@example.test,"unfinished')).toThrow('unclosed quote');
  });
  it('handles a BOM and rejects oversized imports', () => {
    expect(parseLeadCsv('\uFEFFemail\na@example.test')[0]?.email).toBe('a@example.test');
    expect(() => parseLeadCsv('email\n' + Array.from({ length: 501 }, (_, i) => `contact${i}@example.test`).join('\n'))).toThrow('500');
  });
});
