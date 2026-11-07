import { EMAIL_THEME as T, EMAIL_TONES } from '@orbitahr/shared-types';

/** Website font stack (Inter first) — inlined for email clients */
export const FONT_STACK = T.font;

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

/** Variant names are kept for existing callers; colours follow the website theme ('indigo' = brand teal). */
const PILL_STYLES: Record<PillVariant, { bg: string; color: string }> = {
  indigo: { bg: EMAIL_TONES.brand.bg, color: EMAIL_TONES.brand.fg },
  green: { bg: EMAIL_TONES.success.bg, color: EMAIL_TONES.success.fg },
  amber: { bg: EMAIL_TONES.warning.bg, color: EMAIL_TONES.warning.fg },
  slate: { bg: EMAIL_TONES.neutral.bg, color: EMAIL_TONES.neutral.fg },
  rose: { bg: EMAIL_TONES.danger.bg, color: EMAIL_TONES.danger.fg },
};

export function emailPill(label: string, variant: PillVariant = 'indigo'): string {
  const { bg, color } = PILL_STYLES[variant];
  const safe = escapeHtml(label);
  return `<tr><td style="padding:28px 28px 8px;font-family:${FONT_STACK};"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background-color:${bg};color:${color};font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;">${safe}</span></td></tr>`;
}

export function emailTitle(text: string): string {
  const safe = escapeHtml(text);
  return `<tr><td style="padding:8px 28px 4px;font-family:${FONT_STACK};"><h1 style="margin:0;font-size:22px;line-height:1.25;font-weight:700;color:${T.navy};">${safe}</h1></td></tr>`;
}

/** Inner HTML must already escape dynamic values */
export function emailBody(innerHtml: string): string {
  return `<tr><td style="padding:16px 28px 24px;font-family:${FONT_STACK};font-size:15px;line-height:1.65;color:${T.text};">${innerHtml}</td></tr>`;
}

export function bodyParagraph(htmlInner: string): string {
  return `<p style="margin:0 0 16px;">${htmlInner}</p>`;
}

export function emailMutedNote(htmlInner: string): string {
  return `<p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:${T.muted};">${htmlInner}</p>`;
}

export function emailPrimaryButton(href: string, label: string): string {
  const h = escapeHtml(href);
  const l = escapeHtml(label);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;"><tr><td align="left"><a href="${h}" style="display:inline-block;padding:13px 24px;background-color:${T.primary};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;border-radius:${T.buttonRadius}px;font-family:${FONT_STACK};">${l}</a></td></tr></table>`;
}

export type DetailRow = { label: string; value: string; monospace?: boolean };

export function emailDetailCard(rows: DetailRow[]): string {
  const inner = rows
    .map((r) => {
      const lab = escapeHtml(r.label);
      const valEscaped = escapeHtml(r.value);
      const valHtml = r.monospace
        ? `<span style="display:inline-block;font-family:${T.monoFont};font-size:14px;background-color:${T.primarySoft};color:${T.primaryDark};border:1px solid ${T.primaryBorder};border-radius:6px;padding:4px 10px;font-weight:700;">${valEscaped}</span>`
        : `<span style="font-weight:600;color:${T.navy};">${valEscaped}</span>`;
      return `<tr>
      <td style="padding:8px 0;font-family:${FONT_STACK};font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:${T.muted};width:130px;vertical-align:top;">${lab}</td>
      <td style="padding:8px 0;font-family:${FONT_STACK};font-size:15px;color:${T.navy};vertical-align:top;">${valHtml}</td>
    </tr>`;
    })
    .join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:4px;background-color:${T.surfaceAlt};border:1px solid ${T.divider};border-radius:12px;"><tr><td style="padding:16px 18px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">${inner}</table></td></tr></table>`;
}
