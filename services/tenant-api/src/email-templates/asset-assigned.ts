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

export function renderAssetAssignedEmail(
  firstName: string,
  assetName: string,
  assetTag: string,
  portalUrl?: string,
): { subject: string; html: string } {
  const safeName = escapeHtml(firstName);
  const href = portalUrl ? safeEmailHref(portalUrl) : null;

  const inner = `
${emailPill('Asset assignment', 'indigo')}
${emailTitle('You have a new assigned asset')}
${emailBody(`
  ${bodyParagraph(`Hi ${safeName},`)}
  ${bodyParagraph(`The following company asset has been assigned to you. Please confirm receipt with your manager when you take possession.`)}
  ${emailDetailCard([
    { label: 'Asset', value: assetName },
    { label: 'Tag', value: assetTag, monospace: true },
  ])}
  ${href ? emailPrimaryButton(href, 'Open asset list') : ''}
  ${emailMutedNote(`If this assignment looks wrong, contact HR or your manager.`)}
`)}
`;

  return {
    subject: `Asset assigned: ${assetTag}`,
    html: transactionalDocument(inner),
  };
}
