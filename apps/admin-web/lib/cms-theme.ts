export interface CmsTheme {
  colors: {
    primary: string;
    accent: string;
    lightBackground: string;
    lightSurface: string;
    lightText: string;
    lightMuted: string;
    lightBorder: string;
    darkPrimary: string;
    darkBackground: string;
    darkSurface: string;
    darkText: string;
    darkMuted: string;
    darkBorder: string;
  };
  typography: {
    bodyFont: 'Inter' | 'Arial' | 'system-ui';
    headingFont: 'DM Serif Display' | 'Georgia' | 'Inter';
    bodySize: number;
    bodyLineHeight: number;
    headingLineHeight: number;
    h1Size: number;
    h2Size: number;
  };
  layout: {
    contentWidth: number;
    sectionSpacing: number;
    cardPadding: number;
    cardRadius: number;
    buttonRadius: number;
    buttonHeight: number;
  };
}

export type CmsThemeInput = {
  colors?: Partial<CmsTheme['colors']>;
  typography?: Partial<CmsTheme['typography']>;
  layout?: Partial<CmsTheme['layout']>;
};

export const DEFAULT_CMS_THEME: CmsTheme = {
  colors: {
    primary: '#098A9E', accent: '#040B32',
    lightBackground: '#FFFFFF', lightSurface: '#FFFFFF', lightText: '#040B32', lightMuted: '#59617B', lightBorder: '#D7DAE3',
    darkPrimary: '#21A2B4', darkBackground: '#040B32', darkSurface: '#0B1430', darkText: '#FFFFFF', darkMuted: '#B2B9CC', darkBorder: '#263453',
  },
  typography: {
    bodyFont: 'Inter', headingFont: 'Inter', bodySize: 16, bodyLineHeight: 1.65,
    headingLineHeight: 1.12, h1Size: 60, h2Size: 32,
  },
  layout: { contentWidth: 1280, sectionSpacing: 80, cardPadding: 24, cardRadius: 16, buttonRadius: 10, buttonHeight: 44 },
};

const color = (value: unknown, fallback: string) => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
const number = (value: unknown, fallback: number, min: number, max: number) => typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
const font = <T extends string>(value: unknown, choices: readonly T[], fallback: T): T => choices.includes(value as T) ? value as T : fallback;

export function normalizeCmsTheme(value?: CmsThemeInput | null): CmsTheme {
  const colors = value?.colors ?? {};
  const typography = value?.typography ?? {};
  const layout = value?.layout ?? {};
  return {
    colors: {
      primary: color(colors.primary, DEFAULT_CMS_THEME.colors.primary), accent: color(colors.accent, DEFAULT_CMS_THEME.colors.accent),
      lightBackground: color(colors.lightBackground, DEFAULT_CMS_THEME.colors.lightBackground), lightSurface: color(colors.lightSurface, DEFAULT_CMS_THEME.colors.lightSurface),
      lightText: color(colors.lightText, DEFAULT_CMS_THEME.colors.lightText), lightMuted: color(colors.lightMuted, DEFAULT_CMS_THEME.colors.lightMuted), lightBorder: color(colors.lightBorder, DEFAULT_CMS_THEME.colors.lightBorder),
      darkPrimary: color(colors.darkPrimary, DEFAULT_CMS_THEME.colors.darkPrimary), darkBackground: color(colors.darkBackground, DEFAULT_CMS_THEME.colors.darkBackground),
      darkSurface: color(colors.darkSurface, DEFAULT_CMS_THEME.colors.darkSurface), darkText: color(colors.darkText, DEFAULT_CMS_THEME.colors.darkText),
      darkMuted: color(colors.darkMuted, DEFAULT_CMS_THEME.colors.darkMuted), darkBorder: color(colors.darkBorder, DEFAULT_CMS_THEME.colors.darkBorder),
    },
    typography: {
      bodyFont: font(typography.bodyFont, ['Inter', 'Arial', 'system-ui'] as const, DEFAULT_CMS_THEME.typography.bodyFont),
      headingFont: font(typography.headingFont, ['DM Serif Display', 'Georgia', 'Inter'] as const, DEFAULT_CMS_THEME.typography.headingFont),
      bodySize: number(typography.bodySize, 16, 12, 22), bodyLineHeight: number(typography.bodyLineHeight, 1.65, 1.2, 2.2),
      headingLineHeight: number(typography.headingLineHeight, 1.12, 0.9, 1.8), h1Size: number(typography.h1Size, 60, 32, 88), h2Size: number(typography.h2Size, 32, 22, 56),
    },
    layout: {
      contentWidth: number(layout.contentWidth, 1280, 960, 1600), sectionSpacing: number(layout.sectionSpacing, 80, 32, 160),
      cardPadding: number(layout.cardPadding, 24, 12, 48), cardRadius: number(layout.cardRadius, 16, 0, 36),
      buttonRadius: number(layout.buttonRadius, 10, 0, 28), buttonHeight: number(layout.buttonHeight, 44, 36, 64),
    },
  };
}

export function cmsThemeCss(value?: CmsThemeInput | null, scopeSelector = ':root'): string {
  const theme = normalizeCmsTheme(value);
  const { colors, typography, layout } = theme;
  const bodyFont = typography.bodyFont === 'Inter' ? 'Inter, system-ui, sans-serif' : typography.bodyFont === 'system-ui' ? 'system-ui, sans-serif' : 'Arial, sans-serif';
  const headingFont = typography.headingFont === 'DM Serif Display' ? "'DM Serif Display', Georgia, serif" : typography.headingFont === 'Inter' ? 'Inter, system-ui, sans-serif' : 'Georgia, serif';
  return `
${scopeSelector} {
  --brand-teal: ${colors.primary}; --brand-navy: ${colors.accent}; --brand-white: ${colors.lightBackground};
  --primary: ${colors.primary}; --primary-hover: color-mix(in srgb, ${colors.primary} 84%, ${colors.accent}); --primary-glow: color-mix(in srgb, ${colors.primary} 12%, transparent); --accent-secondary: ${colors.primary};
  --cms-font-sans: ${bodyFont}; --cms-font-heading: ${headingFont}; --cms-body-size: ${typography.bodySize}px; --cms-body-line-height: ${typography.bodyLineHeight}; --cms-heading-line-height: ${typography.headingLineHeight}; --cms-h1-size: ${typography.h1Size}px; --cms-h2-size: ${typography.h2Size}px;
  --cms-content-width: ${layout.contentWidth}px; --cms-section-spacing: ${layout.sectionSpacing}px; --cms-card-padding: ${layout.cardPadding}px; --cms-card-radius: ${layout.cardRadius}px; --cms-button-radius: ${layout.buttonRadius}px; --cms-button-height: ${layout.buttonHeight}px;
}
${scopeSelector}:not(.dark) { --background: ${colors.lightBackground}; --surface: ${colors.lightSurface}; --surface-raised: color-mix(in srgb, ${colors.lightText} 4%, ${colors.lightSurface}); --text-primary: ${colors.lightText}; --text-muted: ${colors.lightMuted}; --text-faint: ${colors.lightMuted}; --border: ${colors.lightBorder}; --border-subtle: color-mix(in srgb, ${colors.lightBorder} 55%, transparent); --primary: ${colors.primary}; --primary-dark: color-mix(in srgb, ${colors.primary} 85%, ${colors.accent}); --accent-secondary: ${colors.primary}; color-scheme: light; }
${scopeSelector}.dark { --background: ${colors.darkBackground}; --surface: ${colors.darkSurface}; --surface-raised: color-mix(in srgb, ${colors.darkSurface} 82%, white); --text-primary: ${colors.darkText}; --text-muted: ${colors.darkMuted}; --text-faint: ${colors.darkMuted}; --border: ${colors.darkBorder}; --border-subtle: color-mix(in srgb, ${colors.darkBorder} 65%, transparent); --primary: ${colors.darkPrimary}; --primary-hover: color-mix(in srgb, ${colors.darkPrimary} 84%, ${colors.darkBackground}); --primary-dark: color-mix(in srgb, ${colors.darkPrimary} 65%, white); --accent-secondary: ${colors.darkPrimary}; --primary-glow: color-mix(in srgb, ${colors.darkPrimary} 18%, transparent); color-scheme: dark; }
`;
}
