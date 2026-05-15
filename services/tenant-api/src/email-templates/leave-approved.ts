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

export function renderLeaveApprovedEmail(
  firstName: string,
  leaveType: string,
  startDate: string,
  endDate: string,
): { subject: string; html: string } {
  const safeName = escapeHtml(firstName);

  const inner = `
${emailPill('Leave approved', 'green')}
${emailTitle('Your leave request was approved')}
${emailBody(`
  ${bodyParagraph(`Hi ${safeName},`)}
  ${bodyParagraph(`Good news — your time away has been <strong>approved</strong>.`)}
  ${emailDetailCard([
    { label: 'Type', value: leaveType },
    { label: 'From', value: startDate },
    { label: 'To', value: endDate },
  ])}
  ${emailMutedNote(`You can review leave balances anytime in WorkSyncPro.`)}
`)}
`;

  return {
    subject: 'Your leave request has been approved',
    html: transactionalDocument(inner),
  };
}
