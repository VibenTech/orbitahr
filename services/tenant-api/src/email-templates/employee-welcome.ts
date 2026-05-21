import {
  bodyParagraph,
  emailBody,
  emailMutedNote,
  emailPill,
  emailPrimaryButton,
  emailTitle,
  escapeHtml,
  safeEmailHref,
  emailDetailCard,
} from './helpers';
import { welcomeDocument } from './layout';

export function renderEmployeeWelcomeEmail(
  firstName: string,
  email: string,
  plainPassword: string,
  loginUrl: string,
  companyName: string
): { subject: string; html: string } {
  const href = safeEmailHref(loginUrl);
  const safeName = escapeHtml(firstName);
  const safeEmail = escapeHtml(email);
  const safePassword = escapeHtml(plainPassword);
  const safeCompany = escapeHtml(companyName);
  const safeUrlText = escapeHtml(loginUrl);

  const inner = `
${emailPill('Welcome', 'green')}
${emailTitle(`Welcome to ${safeCompany}`)}
${emailBody(`
  ${bodyParagraph(`Hi ${safeName},`)}
  ${bodyParagraph(`Your account has been created successfully at <strong>${safeCompany}</strong>. You can now log in using the credentials below:`)}
  ${emailDetailCard([
    { label: 'Email', value: safeEmail },
    { label: 'Password', value: safePassword, monospace: true }
  ])}
  ${
    href
      ? emailPrimaryButton(href, 'Log in to your account')
      : `<p style="margin:0;font-size:14px;">Copy and paste this link into your browser to log in:</p><p style="margin:8px 0 0;word-break:break-all;font-family:ui-monospace,SFMono-Regular,monospace;font-size:13px;color:#52525b;">${safeUrlText}</p>`
  }
  ${emailMutedNote(`If you have any questions, please contact your HR department.`)}
`)}
`;

  return {
    subject: `Welcome to ${companyName}`,
    html: welcomeDocument(inner, companyName),
  };
}
