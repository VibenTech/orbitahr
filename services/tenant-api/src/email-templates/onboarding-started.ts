import { bodyParagraph, emailBody, emailTitle, escapeHtml, emailPrimaryButton, safeEmailHref } from './helpers';
import { transactionalDocument } from './layout';

export function renderOnboardingStartedEmail(firstName: string, portalUrl?: string): { subject: string; html: string } {
  const href = portalUrl ? safeEmailHref(portalUrl) : null;
  const inner = `
${emailTitle('Your onboarding checklist is ready')}
${emailBody(`
  ${bodyParagraph(`Hi ${escapeHtml(firstName)},`)}
  ${bodyParagraph('Your HR team has set up an onboarding checklist for you. Sign in to review your tasks and get started.')}
  ${href ? emailPrimaryButton(href, 'Open onboarding') : ''}
`)}`;
  return { subject: 'Your onboarding checklist is ready', html: transactionalDocument(inner) };
}
