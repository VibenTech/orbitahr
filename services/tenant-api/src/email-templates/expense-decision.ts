import { bodyParagraph, emailBody, emailDetailCard, emailTitle, escapeHtml } from './helpers';
import { transactionalDocument } from './layout';

export function renderExpenseDecisionEmail(firstName: string, decision: 'approved' | 'rejected'): { subject: string; html: string } {
  const title = `Your expense claim was ${decision}`;
  const inner = `
${emailTitle(title)}
${emailBody(`
  ${bodyParagraph(`Hi ${escapeHtml(firstName)},`)}
  ${bodyParagraph(`Your expense claim has been ${decision}. Sign in to OrbitaHR to review the claim and any next steps.`)}
  ${emailDetailCard([{ label: 'Status', value: decision }])}
`)}`;
  return { subject: title, html: transactionalDocument(inner) };
}
