import { describe, expect, it } from 'bun:test';
import { filterPayslip, canDownloadPayslip, redactPayslipForPdf } from '../utils/payslipAccess';
import type { PayslipData } from '../services/payrollService';

const slip: PayslipData = {
  itemId: 'item', employeeId: 'employee', employeeName: 'Ada', employeeEmail: 'ada@example.test',
  jobTitle: 'Engineer', department: 'Engineering', period: '2026-09', runDate: '2026-09-30',
  runStatus: 'paid', currencyCode: 'USD', currencySymbol: '$', bankAccount: 'private-bank',
  earnings: [{ code: 'basic', name: 'Basic', amount: 1000 }],
  deductions: [{ code: 'tax', name: 'Tax', amount: 100 }],
  employerContributions: [{ code: 'pension', name: 'Pension', amount: 50 }],
  grossPay: 1000, deductionsTotal: 100, netPay: 900,
};

describe('payslip field permissions', () => {
  it('redacts excluded amounts and bank details, including nested line amounts', () => {
    const rule = { mode: 'exclude' as const, list: ['grossPay', 'deductionsTotal', 'netPay', 'bankAccount'] };
    const result = filterPayslip(slip, rule);
    expect(result.itemId).toBe('item');
    expect(result).not.toHaveProperty('grossPay');
    expect(result).not.toHaveProperty('netPay');
    expect(result).not.toHaveProperty('bankAccount');
    for (const section of [result.earnings, result.deductions, result.employerContributions]) {
      expect(section[0]).not.toHaveProperty('amount');
    }
    expect(canDownloadPayslip(rule)).toBe(false);
  });

  it('returns only included financial fields and denies the unredacted PDF', () => {
    const rule = { mode: 'include' as const, list: ['netPay'] };
    const result = filterPayslip(slip, rule);
    expect(result.netPay).toBe(900);
    expect(result).not.toHaveProperty('grossPay');
    expect(result.earnings[0]).not.toHaveProperty('amount');
    expect(canDownloadPayslip(rule)).toBe(false);
  });

  it('allows the PDF without the bank account when only that is hidden', () => {
    const rule = { mode: 'exclude' as const, list: ['bankAccount'] };
    expect(canDownloadPayslip(rule)).toBe(true);
    expect(redactPayslipForPdf(slip, rule)).toEqual({ ...slip, bankAccount: 'Hidden' });
  });

  it('preserves the complete slip and PDF for unrestricted viewers', () => {
    const rule = { mode: 'all' as const, list: [] };
    expect(filterPayslip(slip, rule)).toEqual(slip);
    expect(canDownloadPayslip(rule)).toBe(true);
    expect(redactPayslipForPdf(slip, rule)).toEqual(slip);
  });
});
