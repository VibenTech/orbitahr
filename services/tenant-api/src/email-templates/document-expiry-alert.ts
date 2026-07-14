import { bodyParagraph, emailBody, emailMutedNote, emailPill, emailTitle, escapeHtml, FONT_STACK } from './helpers';
import { transactionalDocument } from './layout';
import type { ExpiryAlertPayload, ExpiringItem } from '../jobs/documentExpiryNotifier';

function formatDate(d: Date): string {
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function renderItemRows(items: ExpiringItem[]): string {
  return items
    .map(
      (item) => `<tr>
        <td style="padding:6px 0;font-family:${FONT_STACK};font-size:13px;color:#18181b;">${escapeHtml(item.employeeName)}</td>
        <td style="padding:6px 0;font-family:${FONT_STACK};font-size:13px;color:#3f3f46;">${escapeHtml(item.docName)}</td>
        <td style="padding:6px 0;font-family:${FONT_STACK};font-size:13px;color:#71717a;text-align:right;white-space:nowrap;">${escapeHtml(formatDate(item.expiryDate))}</td>
      </tr>`,
    )
    .join('');
}

function renderSection(title: string, items: ExpiringItem[], variant: 'rose' | 'amber' | 'slate'): string {
  if (items.length === 0) return '';
  return `
  ${emailPill(title, variant)}
  <tr><td style="padding:4px 28px 12px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-top:1px solid #e4e4e7;">
      ${renderItemRows(items)}
    </table>
  </td></tr>`;
}

export function renderDocumentExpiryAlertEmail(payload: ExpiryAlertPayload): { subject: string; html: string } {
  const sortedWindows = [...payload.windowDays].sort((a, b) => a - b);

  const sections = [
    renderSection('Already expired', payload.expiredItems, 'rose'),
    ...sortedWindows.map((w) =>
      renderSection(`Expiring within ${w} days`, payload.itemsByWindow[w] ?? [], w <= 30 ? 'amber' : 'slate'),
    ),
  ].join('');

  const inner = `
${emailPill('Compliance alert', 'indigo')}
${emailTitle('Employee documents need attention')}
${emailBody(`
  ${bodyParagraph(`${payload.totalItems} document(s) are expired or expiring soon across your workspace.`)}
`)}
${sections}
${emailBody(`${emailMutedNote('Review and follow up in OrbitaHR under Compliance → Employee Documents.')}`)}
`;

  return {
    subject: `Compliance: ${payload.totalItems} document(s) need attention`,
    html: transactionalDocument(inner),
  };
}
