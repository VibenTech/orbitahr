import {
  bodyParagraph,
  emailBody,
  emailMutedNote,
  emailPill,
  emailPrimaryButton,
  emailTitle,
  escapeHtml,
  safeEmailHref,
} from './helpers';
import { transactionalDocument } from './layout';

export function renderInviteEmail(firstName: string, inviteUrl: string, expiryDays: number): { subject: string; html: string } {
  const href = safeEmailHref(inviteUrl);
  const safeName = escapeHtml(firstName);
  const safeDays = escapeHtml(String(expiryDays));
  const safeUrlText = escapeHtml(inviteUrl);

  const inner = `
${emailPill('Invitation', 'indigo')}
${emailTitle("You're invited to WorkSyncPro")}
${emailBody(`
  ${bodyParagraph(`Hi ${safeName},`)}
  ${bodyParagraph(`You've been invited to join your team on WorkSyncPro. Set up your account with the button below. This invitation expires in <strong>${safeDays}</strong> days.`)}
  ${
    href
      ? emailPrimaryButton(href, 'Accept invitation')
      : `<p style="margin:0;font-size:14px;">Copy and paste this link into your browser:</p><p style="margin:8px 0 0;word-break:break-all;font-family:ui-monospace,SFMono-Regular,monospace;font-size:13px;color:#52525b;">${safeUrlText}</p>`
  }
  ${emailMutedNote(`If you were not expecting this, you can ignore this email.`)}
`)}
`;

  return {
    subject: 'You have been invited to WorkSyncPro',
    html: transactionalDocument(inner),
  };
}

export function renderProjectGuestInviteEmail(projectName: string, inviteUrl: string, expiryDays: number): { subject: string; html: string } {
  const href = safeEmailHref(inviteUrl);
  const safeProject = escapeHtml(projectName);
  const safeDays = escapeHtml(String(expiryDays));
  const safeUrlText = escapeHtml(inviteUrl);

  const inner = `
${emailPill('Project Invitation', 'indigo')}
${emailTitle("You've been invited to collaborate")}
${emailBody(`
  ${bodyParagraph(`Hello,`)}
  ${bodyParagraph(`You've been invited to collaborate on the project <strong>${safeProject}</strong> on WorkSyncPro. Please click the button below to join the project and set up your account. This invitation expires in <strong>${safeDays}</strong> days.`)}
  ${
    href
      ? emailPrimaryButton(href, 'Accept Invitation')
      : `<p style="margin:0;font-size:14px;">Copy and paste this link into your browser:</p><p style="margin:8px 0 0;word-break:break-all;font-family:ui-monospace,SFMono-Regular,monospace;font-size:13px;color:#52525b;">${safeUrlText}</p>`
  }
  ${emailMutedNote(`If you were not expecting this, you can ignore this email.`)}
`)}
`;

  return {
    subject: `You have been invited to collaborate on project: ${projectName}`,
    html: transactionalDocument(inner),
  };
}

