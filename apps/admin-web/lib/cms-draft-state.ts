import type { CmsContent, CmsPage, CmsSeo } from './api';

export const blankContent = (): CmsContent => ({ hero: { heading: '', description: '' }, sections: [] });
export const blankSeo = (title = ''): CmsSeo => ({ title, description: '', canonicalUrl: '', noIndex: false, noFollow: false, openGraphTitle: '', openGraphDescription: '', openGraphImageUrl: '', openGraphImageAlt: '', twitterTitle: '', twitterDescription: '', twitterImageUrl: '', twitterCard: 'summary_large_image' });

/** Imported fields must be saved: compare against the persisted draft, never filled-in defaults. */
export function pageDraftIsDirty(page: Pick<CmsPage, 'title' | 'draftContent' | 'draftSeo'>, title: string, content: CmsContent, seo: CmsSeo): boolean {
  const storedContent = { ...blankContent(), ...page.draftContent, hero: { ...blankContent().hero, ...page.draftContent.hero } };
  delete (storedContent as CmsContent & { theme?: unknown }).theme;
  delete storedContent.navigation;
  delete storedContent.footer;
  const storedSeo = { ...blankSeo(page.title), ...page.draftSeo, noFollow: page.draftSeo.noFollow ?? false };
  return title !== page.title || JSON.stringify(content) !== JSON.stringify(storedContent) || JSON.stringify(seo) !== JSON.stringify(storedSeo);
}
