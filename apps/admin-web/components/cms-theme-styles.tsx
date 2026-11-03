import { cmsThemeCss, type CmsTheme } from '@/lib/cms-theme';

export function CmsThemeStyles({ theme, scopeSelector, styleId = 'cms-published-design-tokens' }: { theme?: CmsTheme; scopeSelector?: string; styleId?: string }) {
  return <style id={styleId} dangerouslySetInnerHTML={{ __html: cmsThemeCss(theme, scopeSelector) }} />;
}
