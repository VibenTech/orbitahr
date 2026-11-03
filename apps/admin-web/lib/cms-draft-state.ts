import type { CmsContent, CmsPage, CmsSeo } from './api';

export const blankContent = (): CmsContent => ({ hero: { heading: '', description: '' }, sections: [] });
export const blankSeo = (title = ''): CmsSeo => ({ title, description: '', canonicalUrl: '', noIndex: false, noFollow: false, openGraphTitle: '', openGraphDescription: '', openGraphImageUrl: '', openGraphImageAlt: '', twitterTitle: '', twitterDescription: '', twitterImageUrl: '', twitterCard: 'summary_large_image' });

/** PostgreSQL JSONB may reorder object keys; array order still carries meaning. */
export function cmsSnapshotJson(value: unknown): string {
  return JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
}

/** Imported fields must be saved: compare against the persisted draft, never filled-in defaults. */
export function pageDraftIsDirty(page: Pick<CmsPage, 'title' | 'draftContent' | 'draftSeo'>, title: string, content: CmsContent, seo: CmsSeo): boolean {
  const storedContent = { ...blankContent(), ...page.draftContent, hero: { ...blankContent().hero, ...page.draftContent.hero } };
  delete (storedContent as CmsContent & { theme?: unknown }).theme;
  delete storedContent.navigation;
  delete storedContent.footer;
  const storedSeo = { ...blankSeo(page.title), ...page.draftSeo, noFollow: page.draftSeo.noFollow ?? false };
  return title !== page.title || cmsSnapshotJson(content) !== cmsSnapshotJson(storedContent) || cmsSnapshotJson(seo) !== cmsSnapshotJson(storedSeo);
}
