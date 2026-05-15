/** System UI font stack — inlined for email clients */
export const FONT_STACK = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif`;

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Only http(s) links — safe for mail CTAs */
export function safeEmailHref(url: string): string | null {
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.href;
  } catch {
    return null;
  }
}

export type PillVariant = 'indigo' | 'green' | 'amber' | 'slate' | 'rose';

const PILL_STYLES: Record<PillVariant, { bg: string; color: string }> = {
  indigo: { bg: '#eef2ff', color: '#4338ca' },
  green: { bg: '#ecfdf5', color: '#047857' },
  amber: { bg: '#fffbeb', color: '#b45309' },
  slate: { bg: '#f4f4f5', color: '#3f3f46' },
  rose: { bg: '#fff1f2', color: '#be123c' },
};

export function emailPill(label: string, variant: PillVariant = 'indigo'): string {
  const { bg, color } = PILL_STYLES[variant];
  const safe = escapeHtml(label);
  return `<tr><td style="padding:28px 28px 8px;font-family:${FONT_STACK};"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background-color:${bg};color:${color};font-size:12px;font-weight:600;letter-spacing:0.02em;">${safe}</span></td></tr>`;
}

export function emailTitle(text: string): string {
  const safe = escapeHtml(text);
  return `<tr><td style="padding:8px 28px 4px;font-family:${FONT_STACK};"><h1 style="margin:0;font-size:22px;line-height:1.25;font-weight:700;color:#18181b;">${safe}</h1></td></tr>`;
}

/** Inner HTML must already escape dynamic values */
export function emailBody(innerHtml: string): string {
  return `<tr><td style="padding:16px 28px 24px;font-family:${FONT_STACK};font-size:15px;line-height:1.55;color:#3f3f46;">${innerHtml}</td></tr>`;
}

export function bodyParagraph(htmlInner: string): string {
  return `<p style="margin:0 0 16px;">${htmlInner}</p>`;
}

export function emailMutedNote(htmlInner: string): string {
  return `<p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#71717a;">${htmlInner}</p>`;
}

export function emailPrimaryButton(href: string, label: string): string {
  const h = escapeHtml(href);
  const l = escapeHtml(label);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;"><tr><td align="left"><a href="${h}" style="display:inline-block;padding:12px 22px;background-color:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;border-radius:8px;font-family:${FONT_STACK};">${l}</a></td></tr></table>`;
}

export type DetailRow = { label: string; value: string; monospace?: boolean };

export function emailDetailCard(rows: DetailRow[]): string {
  const inner = rows
    .map((r) => {
      const lab = escapeHtml(r.label);
      const valEscaped = escapeHtml(r.value);
      const valHtml = r.monospace
        ? `<span style="display:inline-block;font-family:ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,monospace;font-size:14px;background-color:#fff;border:1px solid #e4e4e7;border-radius:6px;padding:4px 10px;font-weight:600;">${valEscaped}</span>`
        : `<span style="font-weight:600;color:#18181b;">${valEscaped}</span>`;
      return `<tr>
      <td style="padding:8px 0;font-family:${FONT_STACK};font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#71717a;width:130px;vertical-align:top;">${lab}</td>
      <td style="padding:8px 0;font-family:${FONT_STACK};font-size:15px;color:#18181b;vertical-align:top;">${valHtml}</td>
    </tr>`;
    })
    .join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:4px;background-color:#fafafa;border:1px solid #e4e4e7;border-radius:10px;"><tr><td style="padding:16px 18px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">${inner}</table></td></tr></table>`;
}
