import {
  bodyParagraph,
  emailBody,
  emailDetailCard,
  emailMutedNote,
  emailPill,
  emailPrimaryButton,
  emailTitle,
  escapeHtml,
  safeEmailHref,
} from './helpers';
import { transactionalDocument } from './layout';

export function renderPayslipReadyEmail(
  firstName: string,
  month: number,
  year: number,
  netSalary: string,
  payslipUrl?: string,
): { subject: string; html: string } {
  const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });
  const safeName = escapeHtml(firstName);
  const safePeriod = escapeHtml(`${monthName} ${year}`);
  const href = payslipUrl ? safeEmailHref(payslipUrl) : null;

  const inner = `
${emailPill('Payroll', 'indigo')}
${emailTitle('Your payslip is ready')}
${emailBody(`
  ${bodyParagraph(`Hi ${safeName},`)}
  ${bodyParagraph(`Your payslip for <strong>${safePeriod}</strong> has been processed.`)}
  ${emailDetailCard([{ label: 'Net pay', value: netSalary }])}
  ${href ? emailPrimaryButton(href, 'Download payslip') : ''}
  ${emailMutedNote(href ? `If the button doesn't work, contact HR for a copy.` : `Your payslip may have been attached separately — contact HR if you need help.`)}
`)}
`;

  return {
    subject: `Your payslip for ${monthName} ${year} is ready`,
    html: transactionalDocument(inner),
  };
}
