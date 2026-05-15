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

export function renderInterviewScheduledEmail(
  candidateName: string,
  jobTitle: string,
  scheduledDate: string,
  scheduledTime: string,
  type: string,
  location?: string,
  meetingLink?: string,
): { subject: string; html: string } {
  const safeName = escapeHtml(candidateName);
  const meetingHref = meetingLink ? safeEmailHref(meetingLink) : null;

  const rows = [
    { label: 'Role', value: jobTitle },
    { label: 'Format', value: type },
    { label: 'Date', value: scheduledDate },
    { label: 'Time', value: scheduledTime },
  ];
  if (location) rows.push({ label: 'Location', value: location });

  const inner = `
${emailPill('Interview', 'slate')}
${emailTitle('Your interview is scheduled')}
${emailBody(`
  ${bodyParagraph(`Dear ${safeName},`)}
  ${bodyParagraph(`Thank you for your interest. We'd like to confirm your upcoming interview.`)}
  ${emailDetailCard(rows)}
  ${meetingHref ? emailPrimaryButton(meetingHref, 'Join meeting') : ''}
  ${meetingLink && !meetingHref ? `<p style="margin:16px 0 0;font-size:13px;word-break:break-all;"><strong>Link:</strong> ${escapeHtml(meetingLink)}</p>` : ''}
  ${emailMutedNote(`If you need to reschedule, reply to this email or contact the hiring team as soon as possible.`)}
`)}
`;

  return {
    subject: `Interview scheduled: ${jobTitle}`,
    html: transactionalDocument(inner),
  };
}
