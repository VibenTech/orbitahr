import type { PayslipData } from '../services/payrollService';
import { canSeeField, filterFieldsOne, type FieldRule } from './fieldAccess';

const STRUCTURAL_FIELDS = [
  'itemId', 'employeeId', 'employeeName', 'employeeEmail', 'jobTitle', 'department',
  'period', 'runDate', 'runStatus', 'currencyCode', 'currencySymbol',
  'earnings', 'deductions', 'employerContributions',
];

export function filterPayslip(slip: PayslipData, rule: FieldRule) {
  const result = filterFieldsOne(slip, rule, STRUCTURAL_FIELDS);
  const lines = (items: PayslipData['earnings'], amountField: string) =>
    items.map((line) => canSeeField(rule, amountField) ? line : { code: line.code, name: line.name });
  return {
    ...result,
    earnings: lines(slip.earnings, 'grossPay'),
    deductions: lines(slip.deductions, 'deductionsTotal'),
    employerContributions: lines(slip.employerContributions, 'deductionsTotal'),
  };
}

/** The fixed PDF layout is built around these amounts; refuse it rather than leak a
 *  redacted one. A hidden bank account is blanked instead (redactPayslipForPdf). */
export function canDownloadPayslip(rule: FieldRule): boolean {
  return ['grossPay', 'deductionsTotal', 'netPay'].every((key) => canSeeField(rule, key));
}

/** The slip as it may be printed: a bank account the viewer can't see is labelled, not shown. */
export function redactPayslipForPdf(slip: PayslipData, rule: FieldRule): PayslipData {
  return canSeeField(rule, 'bankAccount') ? slip : { ...slip, bankAccount: 'Hidden' };
}
