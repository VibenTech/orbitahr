import { bodyParagraph, emailBody, emailDetailCard, emailTitle, escapeHtml } from './helpers';
import { transactionalDocument } from './layout';

export function renderAssetReturnedEmail(firstName: string, assetName: string, assetTag: string): { subject: string; html: string } {
  const inner = `
${emailTitle('Asset assignment updated')}
${emailBody(`
  ${bodyParagraph(`Hi ${escapeHtml(firstName)},`)}
  ${bodyParagraph('This asset has been returned or reassigned in your workspace.')}
  ${emailDetailCard([{ label: 'Asset', value: assetName }, { label: 'Tag', value: assetTag, monospace: true }])}
`)}`;
  return { subject: `Asset returned: ${assetTag}`, html: transactionalDocument(inner) };
}
