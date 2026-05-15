import {
  bodyParagraph,
  emailBody,
  emailDetailCard,
  emailMutedNote,
  emailPill,
  emailTitle,
  escapeHtml,
} from './helpers';
import { transactionalDocument } from './layout';

export function renderLeaveRejectedEmail(
  firstName: string,
  leaveType: string,
  startDate: string,
  endDate: string,
  reason?: string,
): { subject: string; html: string } {
  const safeName = escapeHtml(firstName);

  const rows = [
    { label: 'Type', value: leaveType },
    { label: 'From', value: startDate },
    { label: 'To', value: endDate },
  ];
  if (reason?.trim()) rows.push({ label: 'Reason', value: reason.trim() });

  const inner = `
${emailPill('Leave update', 'rose')}
${emailTitle('Your leave request was not approved')}
${emailBody(`
  ${bodyParagraph(`Hi ${safeName},`)}
  ${bodyParagraph(`Your leave request could not be approved at this time. Details are below.`)}
  ${emailDetailCard(rows)}
  ${emailMutedNote(`If you have questions, reach out to your manager or HR.`)}
`)}
`;

  return {
    subject: 'Your leave request has been rejected',
    html: transactionalDocument(inner),
  };
}
