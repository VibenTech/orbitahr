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

export interface OfferLetterData {
  candidateName: string;
  jobTitle: string;
  department: string;
  position: string;
  salary: string; // formatted e.g. "$85,000"
  joiningDate: string; // formatted e.g. "June 15, 2026"
  expiryDate: string; // formatted e.g. "May 30, 2026"
  companyName: string;
  managerName?: string;
  portalUrl: string;
}

export function renderOfferLetterEmail(data: OfferLetterData): { subject: string; html: string } {
  const href = safeEmailHref(data.portalUrl);
  const safeName = escapeHtml(data.candidateName);
  const safeCompany = escapeHtml(data.companyName);
  const safeJobTitle = escapeHtml(data.jobTitle);

  const detailRows = [
    { label: 'Position', value: escapeHtml(data.position) },
    { label: 'Department', value: escapeHtml(data.department) },
    { label: 'Salary', value: escapeHtml(data.salary) },
    { label: 'Start Date', value: escapeHtml(data.joiningDate) },
    { label: 'Offer Expires', value: escapeHtml(data.expiryDate) },
    ...(data.managerName ? [{ label: 'Reports To', value: escapeHtml(data.managerName) }] : []),
  ];

  const ctaHtml = href
    ? emailPrimaryButton(href, 'View &amp; Respond to Offer')
    : '<p style="margin:0;font-size:14px;">Visit your portal to respond to this offer.</p>';

  const inner =
    emailPill('Offer Letter', 'green') +
    emailTitle('Congratulations, ' + safeName + '!') +
    emailBody(
      bodyParagraph(
        'We are thrilled to extend an offer of employment to you for the role of <strong>' +
          safeJobTitle +
          '</strong> at <strong>' +
          safeCompany +
          '</strong>.',
      ) +
        bodyParagraph('Please review the details of your offer below:') +
        emailDetailCard(detailRows) +
        bodyParagraph('To accept or decline this offer, please log in to the candidate portal before the expiry date.') +
        ctaHtml +
        emailMutedNote(
          'This offer is confidential. Please do not share the terms with others. If you have any questions, contact your HR team.',
        ),
    );

  return {
    subject: 'Job Offer \u2014 ' + data.position + ' at ' + data.companyName,
    html: transactionalDocument(inner),
  };
}
