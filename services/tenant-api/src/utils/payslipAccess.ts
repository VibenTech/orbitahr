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

/** The fixed PDF layout prints these values; refuse it rather than leak a redacted field. */
export function canDownloadPayslip(rule: FieldRule): boolean {
  return ['grossPay', 'deductionsTotal', 'netPay', 'bankAccount'].every((key) => canSeeField(rule, key));
}
