/**
 * Email colour theme — mirrors the website theme (`DEFAULT_CMS_THEME` in apps/admin-web/lib/cms-theme.ts)
 * so every email sent by tenant-api and platform-api looks like orbitahr.app.
 *
 * Email clients don't support CSS variables or web fonts reliably, so these are plain hex values
 * and a font stack that starts with the website's Inter and falls back to system fonts.
 * Font names are unquoted on purpose: the template sanitizer rejects quotes inside inline styles.
 */
export interface EmailTheme {
  primary: string;        // buttons, links, accent bar
  primaryDark: string;    // text on primary-tinted backgrounds
  primarySoft: string;    // primary-tinted backgrounds (labels, code chips)
  primaryBorder: string;
  navy: string;           // headings and strong text (website accent / text colour)
  text: string;           // body copy
  muted: string;          // secondary text (website muted colour)
  border: string;         // card borders (website border colour)
  divider: string;        // lines inside cards
  surface: string;        // the email card
  surfaceAlt: string;     // detail panels inside the card
  page: string;           // background around the card
  font: string;
  monoFont: string;
  cardRadius: number;
  buttonRadius: number;
}

export const EMAIL_THEME: EmailTheme = {
  primary: '#098A9E',
  primaryDark: '#06606E',
  primarySoft: '#E6F5F6',
  primaryBorder: '#9BD3D9',
  navy: '#040B32',
  text: '#3A4260',
  muted: '#59617B',
  border: '#D7DAE3',
  divider: '#E8EBF1',
  surface: '#FFFFFF',
  surfaceAlt: '#F6F8FB',
  page: '#F1F4F8',
  font: 'Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif',
  monoFont: 'SFMono-Regular, Consolas, Menlo, monospace',
  cardRadius: 16,
  buttonRadius: 10,
};

/** Status tones for labels and callouts, tuned to sit alongside the brand teal and navy. */
export type EmailTone = 'brand' | 'success' | 'warning' | 'danger' | 'neutral';
export const EMAIL_TONES: Record<EmailTone, { bg: string; fg: string }> = {
  brand: { bg: '#E6F5F6', fg: '#06606E' },
  success: { bg: '#E8F7EF', fg: '#0F7A4A' },
  warning: { bg: '#FFF6E5', fg: '#8A5A00' },
  danger: { bg: '#FDECEE', fg: '#B4233C' },
  neutral: { bg: '#EEF1F6', fg: '#3A4260' },
};

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Blend a hex colour toward white (amount 0–1). */
function tint(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix).map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** Darken a hex colour toward black (amount 0–1). */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c * (1 - amount));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix).map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/**
 * Build an email theme from the website's published CMS theme colours, so an admin who changes the
 * site palette in Website → Theme gets matching emails. Invalid or missing values keep the defaults.
 */
export function emailThemeFromSiteColors(colors?: { primary?: unknown; accent?: unknown; lightText?: unknown; lightMuted?: unknown; lightBorder?: unknown; lightSurface?: unknown } | null): EmailTheme {
  const pick = (value: unknown, fallback: string) => (typeof value === 'string' && HEX.test(value) ? value.toUpperCase() : fallback);
  const primary = pick(colors?.primary, EMAIL_THEME.primary);
  return {
    ...EMAIL_THEME,
    primary,
    primaryDark: primary === EMAIL_THEME.primary ? EMAIL_THEME.primaryDark : shade(primary, 0.3),
    primarySoft: primary === EMAIL_THEME.primary ? EMAIL_THEME.primarySoft : tint(primary, 0.9),
    primaryBorder: primary === EMAIL_THEME.primary ? EMAIL_THEME.primaryBorder : tint(primary, 0.6),
    navy: pick(colors?.lightText, pick(colors?.accent, EMAIL_THEME.navy)),
    muted: pick(colors?.lightMuted, EMAIL_THEME.muted),
    border: pick(colors?.lightBorder, EMAIL_THEME.border),
    surface: pick(colors?.lightSurface, EMAIL_THEME.surface),
  };
}

// ── Email logo ──────────────────────────────────────────────────────────────
/**
 * Every branded email puts this placeholder in its logo `<img src>`. It is replaced when the email
 * is sent with the logo chosen in Admin → Email Templates → Brand logo (or the bundled default),
 * so changing the logo updates every email without editing templates.
 */
export const EMAIL_LOGO_VARIABLE = 'brandLogoUrl';
export const EMAIL_LOGO_PLACEHOLDER = `{{${EMAIL_LOGO_VARIABLE}}}`;
/** Bundled OrbitaHR logo served by the public website (tenant-web/public/brand). */
export const DEFAULT_EMAIL_LOGO_URL = 'https://orbitahr.app/brand/orbithr-email-logo-480x144.png';

/** Image URLs allowed in emails: https anywhere, or http on localhost for local development. */
export function isAllowedEmailImageUrl(value: string): boolean {
  return /^https:\/\/[^\s"'<>]+$/i.test(value) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/[^\s"'<>]*$/i.test(value);
}

/** Fill the logo placeholder in rendered HTML. Falls back to the default for an invalid URL. */
export function applyEmailLogo(html: string, logoUrl?: string | null): string {
  const url = logoUrl && isAllowedEmailImageUrl(logoUrl) ? logoUrl : DEFAULT_EMAIL_LOGO_URL;
  const escaped = url.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return html.replace(/\{\{\s*brandLogoUrl\s*\}\}/g, escaped);
}
