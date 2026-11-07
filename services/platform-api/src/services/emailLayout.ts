/**
 * Branded email layout shared by platform-api's built-in emails (`mailer.ts`, contact form) and the
 * seeded email templates (`packages/prisma-master/email-template-seed.ts`).
 *
 * Colours come from the website theme (`EMAIL_THEME` / `emailThemeFromSiteColors`). The logo `src` is
 * the `{{brandLogoUrl}}` placeholder, filled at send time with the logo chosen in Email Templates. Output only uses tags, attributes and styles that `sanitizeEmailHtml`
 * allows, so the same HTML can be stored as an editable template.
 *
 * Every text value in an `EmailSpec` is HTML: escape dynamic values before passing them in.
 */
import { EMAIL_LOGO_PLACEHOLDER, EMAIL_THEME, EMAIL_TONES, type EmailTheme, type EmailTone } from '@orbitahr/shared-types';

export const SUPPORT_EMAIL = 'support@orbitahr.app';
export const SITE_URL = 'https://orbitahr.app';

export interface EmailDetail { label: string; value: string; mono?: boolean }

export interface EmailSpec {
  pill?: { label: string; tone: EmailTone };
  title: string;
  paragraphs: string[];
  details?: EmailDetail[];
  bullets?: string[];
  cta?: { label: string; href: string; fallbackLink?: boolean };
  /** Highlighted box, e.g. a security reminder. */
  callout?: { tone: EmailTone; html: string };
  note?: string;
  /** Footer line under the card. Defaults to the standard OrbitaHR footer. */
  footer?: string;
}

export interface EmailLayoutOptions {
  theme?: EmailTheme;
}

const attr = (value: string) => value.replace(/&(?!(amp|lt|gt|quot|#39);)/g, '&amp;').replace(/"/g, '&quot;');

export function defaultFooter(theme: EmailTheme = EMAIL_THEME): string {
  return `Sent by OrbitaHR · People operations, all in one place.<br />Need help? <a href="mailto:${SUPPORT_EMAIL}" style="color:${theme.primary}">${SUPPORT_EMAIL}</a>`;
}

/** Render a full branded email (logo header, card, footer) from a spec. */
export function renderBrandedEmail(spec: EmailSpec, options: EmailLayoutOptions = {}): string {
  const t = options.theme ?? EMAIL_THEME;
  const row = (html: string, padding = '0 36px 18px') => `<tr><td style="padding:${padding}">${html}</td></tr>`;

  const pill = (label: string, tone: EmailTone) => {
    const c = EMAIL_TONES[tone];
    return row(`<span style="display:inline-block;padding:6px 12px;border-radius:999px;background-color:${c.bg};color:${c.fg};font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase">${label}</span>`, '28px 36px 0');
  };
  const paragraph = (html: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:${t.text}">${html}</p>`;
  const detailCard = (details: EmailDetail[]) => {
    const rows = details.map((d, index) => {
      const border = index === 0 ? '' : `border-top:1px solid ${t.divider}; `;
      const value = d.mono
        ? `<span style="display:inline-block;padding:6px 10px;border:1px solid ${t.primaryBorder};border-radius:6px;background-color:${t.primarySoft};color:${t.primaryDark};font-family:${t.monoFont};font-size:15px;font-weight:700;word-break:break-all">${d.value}</span>`
        : d.value;
      return `<tr><td valign="top" style="${border}padding:10px 0;width:150px;color:${t.muted};font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase">${d.label}</td><td valign="top" style="${border}padding:10px 0;color:${t.navy};font-size:15px;font-weight:700;word-break:break-word">${value}</td></tr>`;
    }).join('');
    return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${t.divider};border-radius:12px;background-color:${t.surfaceAlt}"><tr><td style="padding:8px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table></td></tr></table>`, '4px 36px 18px');
  };
  const bulletList = (items: string[]) =>
    row(`<ul style="margin:0;padding:0 0 0 20px;color:${t.text};font-size:15px;line-height:1.65">${items.map((item) => `<li style="margin:0 0 8px">${item}</li>`).join('')}</ul>`, '0 36px 14px');
  const button = (label: string, href: string, fallbackLink: boolean) => {
    const safeHref = attr(href);
    const fallback = fallbackLink
      ? `<p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:${t.muted}">If the button doesn’t work, copy this link into your browser:<br /><a href="${safeHref}" target="_blank" style="color:${t.primary};word-break:break-all">${href}</a></p>`
      : '';
    return row(`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:${t.buttonRadius}px;background-color:${t.primary}"><a href="${safeHref}" target="_blank" style="display:inline-block;padding:13px 24px;border-radius:${t.buttonRadius}px;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none">${label}</a></td></tr></table>${fallback}`, '8px 36px 22px');
  };
  const callout = (tone: EmailTone, html: string) => {
    const c = EMAIL_TONES[tone];
    return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:14px 18px;border-radius:10px;background-color:${c.bg};color:${c.fg};font-size:13px;line-height:1.6">${html}</td></tr></table>`, '0 36px 18px');
  };

  const body = [
    spec.pill ? pill(spec.pill.label, spec.pill.tone) : '',
    row(`<h1 style="margin:0;font-size:24px;line-height:1.3;font-weight:700;color:${t.navy}">${spec.title}</h1>`, spec.pill ? '14px 36px 14px' : '28px 36px 14px'),
    spec.paragraphs.length ? row(spec.paragraphs.map(paragraph).join(''), '0 36px 4px') : '',
    spec.details?.length ? detailCard(spec.details) : '',
    spec.bullets?.length ? bulletList(spec.bullets) : '',
    spec.cta ? button(spec.cta.label, spec.cta.href, spec.cta.fallbackLink ?? false) : '',
    spec.callout ? callout(spec.callout.tone, spec.callout.html) : '',
    spec.note ? row(`<p style="margin:0;font-size:13px;line-height:1.6;color:${t.muted}">${spec.note}</p>`, '0 36px 24px') : '',
  ].join('');

  return `<div style="margin:0;padding:32px 12px;background-color:${t.page};font-family:${t.font};color:${t.navy}">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;background-color:${t.surface};border:1px solid ${t.border};border-top:4px solid ${t.primary};border-radius:${t.cardRadius}px">`
    + `<tr><td style="padding:26px 36px 20px;border-bottom:1px solid ${t.divider}"><a href="${SITE_URL}" target="_blank"><img src="${EMAIL_LOGO_PLACEHOLDER}" alt="OrbitaHR" width="160" height="48" style="display:block;width:160px;max-width:160px;height:auto;border:0" /></a></td></tr>`
    + body
    + `</table>`
    + `<p style="max-width:600px;margin:18px auto 0;font-size:12px;line-height:1.6;color:${t.muted};text-align:center">${spec.footer ?? defaultFooter(t)}</p>`
    + `</div>`;
}

function toText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href: string, label: string) => (label.trim() === href ? href : `${label} (${href})`))
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .trim();
}

/** Plain-text version of the same spec. */
export function renderBrandedEmailText(spec: EmailSpec): string {
  const parts: string[] = [toText(spec.title), ...spec.paragraphs.map(toText)];
  if (spec.details?.length) parts.push(spec.details.map((d) => `${toText(d.label)}: ${toText(d.value)}`).join('\n'));
  if (spec.bullets?.length) parts.push(spec.bullets.map((b) => `- ${toText(b)}`).join('\n'));
  if (spec.cta) parts.push(`${toText(spec.cta.label)}: ${toText(spec.cta.href)}`);
  if (spec.callout) parts.push(toText(spec.callout.html));
  if (spec.note) parts.push(toText(spec.note));
  parts.push(`—\nOrbitaHR · ${SUPPORT_EMAIL}`);
  return parts.join('\n\n');
}
