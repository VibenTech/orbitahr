import type { CmsContent, CmsSeo } from '@/lib/api';
import type { CmsFooter, CmsNavigation } from '@/lib/site-chrome';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { SITE_URL } from '@/lib/site-config';
import type { CmsTheme } from '@/lib/cms-theme';
import { normalizeSiteChromeAccessibility } from '@/lib/site-chrome';

export interface PublishedCmsPage {
  route: string;
  template: string;
  title: string;
  content: CmsContent;
  seo: CmsSeo;
  version: number;
  publishedAt: string | null;
}

export interface PublishedCmsBlogPost {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  author: string;
  category: string;
  tags: string[];
  coverImageUrl: string;
  coverImageAlt: string;
  seoTitle: string;
  seoDescription: string;
  noIndex: boolean;
  version: number;
  publishedAt: string | null;
}

interface CmsPreviewSettings {
  theme?: CmsTheme | null;
  navigation?: CmsNavigation | null;
  footer?: CmsFooter | null;
}

async function getDraftPreviewSettings(): Promise<CmsPreviewSettings | null> {
  try {
    const token = (await cookies()).get('cms_preview')?.value;
    if (!token) return null;
    const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
    const response = await fetch(`${apiUrl}/api/public/content/preview/${encodeURIComponent(token)}/settings`, { cache: 'no-store', headers: { accept: 'application/json' } });
    if (!response.ok) return null;
    const result = await response.json() as { success?: boolean; data?: CmsPreviewSettings };
    if (!result.success || !result.data) return null;
    if (result.data.navigation && result.data.footer) {
      return { ...result.data, ...normalizeSiteChromeAccessibility(result.data.navigation, result.data.footer) };
    }
    return result.data;
  } catch { return null; }
}

export async function getPublishedCmsTheme(): Promise<CmsTheme | null> {
  const previewSettings = await getDraftPreviewSettings();
  if (previewSettings?.theme) return previewSettings.theme;
  const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
  try {
    const response = await fetch(`${apiUrl}/api/public/content/theme`, { headers: { accept: 'application/json' }, cache: 'no-store' });
    if (!response.ok) return null;
    const result = await response.json() as { success?: boolean; data?: { theme?: CmsTheme } };
    return result.success && result.data?.theme ? result.data.theme : null;
  } catch { return null; }
}

export async function getPublishedCmsSiteChrome(): Promise<{ navigation: CmsNavigation; footer: CmsFooter } | null> {
  const previewSettings = await getDraftPreviewSettings();
  if (previewSettings?.navigation && previewSettings.footer) return { navigation: previewSettings.navigation, footer: previewSettings.footer };
  const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
  try {
    const response = await fetch(`${apiUrl}/api/public/content/site-chrome`, { headers: { accept: 'application/json' }, cache: 'no-store' });
    if (!response.ok) return null;
    const result = await response.json() as { success?: boolean; data?: { navigation?: CmsNavigation; footer?: CmsFooter } };
    if (!result.success || !result.data?.navigation || !result.data.footer) return null;
    return normalizeSiteChromeAccessibility(result.data.navigation, result.data.footer);
  } catch { return null; }
}

async function getDraftPreview(selector: { slug?: string; route?: string }): Promise<PublishedCmsPage | null> {
  try {
    const token = (await cookies()).get('cms_preview')?.value;
    if (!token) return null;
    const query = new URLSearchParams();
    if (selector.slug) query.set('slug', selector.slug);
    if (selector.route) query.set('route', selector.route);
    const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
    const response = await fetch(`${apiUrl}/api/public/content/preview/${encodeURIComponent(token)}?${query.toString()}`, { cache: 'no-store', headers: { accept: 'application/json' } });
    if (!response.ok) return null;
    const result = await response.json() as { success?: boolean; data?: PublishedCmsPage };
    if (!result.success || !result.data) return null;
    // Grant-scoped private image access is limited to this preview's snapshot.
    const bindMedia = (value: unknown): unknown => {
      if (typeof value === 'string' && /^\/api\/public\/(?:content\/)?media\/[a-zA-Z0-9_-]+$/.test(value)) return `${value}?preview_token=${encodeURIComponent(token)}`;
      if (Array.isArray(value)) return value.map(bindMedia);
      if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,bindMedia(item)]));
      return value;
    };
    return {...result.data, content: bindMedia(result.data.content) as CmsContent};
  } catch { return null; }
}

/** Read only the public, published snapshot. Pages must handle missing CMS data explicitly. */
export async function getPublishedCmsPage(slug: string): Promise<PublishedCmsPage | null> {
  const preview = await getDraftPreview({ slug });
  if (preview) return preview;
  const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
  try {
    const response = await fetch(`${apiUrl}/api/public/content/${encodeURIComponent(slug)}`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const result = await response.json() as { success?: boolean; data?: PublishedCmsPage };
    return result.success && result.data ? result.data : null;
  } catch {
    return null;
  }
}

export async function getPublishedCmsPageByRoute(route: string): Promise<PublishedCmsPage | null> {
  const preview = await getDraftPreview({ route });
  if (preview) return preview;
  const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
  try {
    const response = await fetch(`${apiUrl}/api/public/content/by-route?route=${encodeURIComponent(route)}`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const result = await response.json() as { success?: boolean; data?: PublishedCmsPage };
    return result.success && result.data ? result.data : null;
  } catch {
    return null;
  }
}

export async function getPublishedCmsBlogPosts(): Promise<PublishedCmsBlogPost[]> {
  const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
  try {
    const response = await fetch(`${apiUrl}/api/public/content/blog-posts`, { headers: { accept: 'application/json' }, cache: 'no-store' });
    if (!response.ok) return [];
    const result = await response.json() as { success?: boolean; data?: PublishedCmsBlogPost[] };
    return result.success && Array.isArray(result.data) ? result.data : [];
  } catch { return []; }
}

export async function getPublishedCmsBlogPost(slug: string): Promise<PublishedCmsBlogPost | null> {
  const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
  try {
    const response = await fetch(`${apiUrl}/api/public/content/blog-posts/${encodeURIComponent(slug)}`, { headers: { accept: 'application/json' }, cache: 'no-store' });
    if (!response.ok) return null;
    const result = await response.json() as { success?: boolean; data?: PublishedCmsBlogPost };
    return result.success && result.data ? result.data : null;
  } catch { return null; }
}

export async function getPublishedCmsMetadata(slug: string): Promise<Metadata | null> {
  const page = await getPublishedCmsPage(slug);
  if (!page) return null;
  return getCmsMetadata(page);
}

export function getCmsMetadata(page: PublishedCmsPage): Metadata {
  const canonical = page.seo.canonicalUrl || `${SITE_URL}${page.route}`;
  const title = page.seo.title || page.title;
  const documentTitle = title.replace(/\s*(?:\||–|—|-)\s*OrbitaHR$/i, '').trim() || title;
  const description = page.seo.description || page.content.hero.description;
  return {
    title: documentTitle,
    description: description || undefined,
    alternates: { canonical },
    openGraph: {
      title: page.seo.openGraphTitle || title,
      description: page.seo.openGraphDescription || description,
      url: canonical,
      siteName: 'OrbitaHR',
      type: 'website',
      images: page.seo.openGraphImageUrl ? [{ url: page.seo.openGraphImageUrl, alt: page.seo.openGraphImageAlt || title }] : undefined,
    },
    twitter: {
      card: page.seo.twitterCard || 'summary_large_image',
      title: page.seo.twitterTitle || page.seo.openGraphTitle || title,
      description: page.seo.twitterDescription || page.seo.openGraphDescription || description,
      images: page.seo.twitterImageUrl ? [page.seo.twitterImageUrl] : page.seo.openGraphImageUrl ? [page.seo.openGraphImageUrl] : undefined,
    },
    robots: { index: !page.seo.noIndex, follow: !page.seo.noFollow },
  };
}
