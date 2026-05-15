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

export function renderPasswordResetEmail(firstName: string, resetUrl: string): { subject: string; html: string } {
  const href = safeEmailHref(resetUrl);
  const safeName = escapeHtml(firstName);
  const safeUrlText = escapeHtml(resetUrl);

  const inner = `
${emailPill('Security', 'slate')}
${emailTitle('Reset your password')}
${emailBody(`
  ${bodyParagraph(`Hi ${safeName},`)}
  ${bodyParagraph(
    `You requested a password reset for your WorkSyncPro account. Use the button below to choose a new password. This link is valid for <strong>1 hour</strong>.`,
  )}
  ${
    href
      ? emailPrimaryButton(href, 'Reset password')
      : `<p style="margin:0;font-size:14px;">Copy and paste this link into your browser:</p><p style="margin:8px 0 0;word-break:break-all;font-family:ui-monospace,SFMono-Regular,monospace;font-size:13px;color:#52525b;">${safeUrlText}</p>`
  }
  ${emailMutedNote(`If you did not request this, you can safely ignore this email. Your password will not change.`)}
`)}
`;

  return {
    subject: 'Reset your WorkSyncPro password',
    html: transactionalDocument(inner),
  };
}
