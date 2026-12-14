/* ─────────────────────────────────────────────────────────────────────────
   Rules shared by /robots.txt, /sitemap.xml, /llms.txt and the CMS preview.
──────────────────────────────────────────────────────────────────────────── */
import type { CmsCrawlerSettings } from '@/lib/api';
import { SITE_NAME, SITE_URL, resolveCanonicalUrl } from '@/lib/site-config';

export interface CrawlablePage {
  route: string;
  seo: { title?: string; description?: string; canonicalUrl?: string; noIndex?: boolean };
  publishedAt?: string | null;
}

export interface CrawlablePost {
  slug: string;
  title: string;
  excerpt: string;
  noIndex?: boolean;
  publishedAt?: string | null;
  coverImageUrl?: string;
}

type RobotsGroup = CmsCrawlerSettings['robotsGroups'][number];

const MEDIA_PATH = '/api/public/content/media/';

/** Used while the CMS API is unreachable. Keep in step with DEFAULT_CRAWLER_SETTINGS in platform-api. */
export const DEFAULT_CRAWLER_SETTINGS: CmsCrawlerSettings = {
  robotsGroups: [
    { userAgent: '*', allow: ['/', MEDIA_PATH], disallow: ['/api/'] },
    { userAgent: 'GPTBot', allow: [], disallow: ['/'] },
    { userAgent: 'CCBot', allow: [], disallow: ['/'] },
    { userAgent: 'Google-Extended', allow: ['/'], disallow: [] },
  ],
  llmsTitle: SITE_NAME,
  llmsDescription: 'OrbitaHR brings HR, attendance, leave, payroll, and people operations together in one connected workspace.',
  llmsLinks: [
    { label: 'Platform', href: '/products', description: 'Explore the OrbitaHR platform.' },
    { label: 'Pricing', href: '/pricing', description: 'Review plans and pricing.' },
    { label: 'About', href: '/about', description: 'Learn about OrbitaHR.' },
  ],
  includePublishedPages: true,
};

/**
 * Corrects saved rules that would hurt indexing:
 * - /_next/ holds the CSS and JS needed to render pages.
 * - /dashboard must stay crawlable, or its noindex header is never seen.
 * - Blocking /api/ also hides CMS images, so media is re-allowed.
 * - A group without rules would merge into the group printed after it.
 */
export function effectiveRobotsGroups(groups: RobotsGroup[]): RobotsGroup[] {
  return groups.map((group) => {
    const disallow = group.disallow.filter((path) => !path.startsWith('/_next') && !/^\/dashboard\/?$/.test(path));
    const needsMedia = disallow.some((path) => path === '/api' || path === '/api/') && !disallow.includes('/') && !group.allow.includes(MEDIA_PATH);
    return { userAgent: group.userAgent, allow: needsMedia ? [...group.allow, MEDIA_PATH] : group.allow, disallow };
  }).filter((group) => group.allow.length > 0 || group.disallow.length > 0);
}

/** Same layout Next.js produces from app/robots.ts; used for the CMS preview. */
export function renderRobotsTxt(groups: RobotsGroup[]): string {
  const blocks = effectiveRobotsGroups(groups).map((group) => [
    `User-Agent: ${group.userAgent}`,
    ...group.allow.map((path) => `Allow: ${path}`),
    ...group.disallow.map((path) => `Disallow: ${path}`),
  ].join('\n'));
  return `${[...blocks, `Sitemap: ${SITE_URL}/sitemap.xml`].join('\n\n')}\n`;
}

/** Only pages we want in search: a public route, indexable, and its own canonical. */
export function isIndexablePage({ route, seo }: CrawlablePage): boolean {
  if (!route.startsWith('/') || route.startsWith('//') || route === '/careers' || route.startsWith('/careers/')) return false;
  return !seo.noIndex && resolveCanonicalUrl(route, seo.canonicalUrl) === resolveCanonicalUrl(route);
}

const POLICY_ROUTES = new Set(['/privacy', '/terms', '/cookies', '/gdpr']);
const MAX_POSTS = 20;

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

function link(label: string, url: string, description = '') {
  const note = oneLine(description);
  return `- [${oneLine(label).replace(/[[\]]/g, '\\$&')}](${url})${note ? `: ${note}` : ''}`;
}

function pageLink(page: CrawlablePage) {
  const title = (page.seo.title ?? '').replace(/\s*[|–—-]\s*OrbitaHR\s*$/i, '');
  const label = title || page.route.split('/').filter(Boolean).join(' ').replaceAll('-', ' ') || 'Home';
  return link(label, resolveCanonicalUrl(page.route), page.seo.description);
}

/** Follows https://llmstxt.org: H1, blockquote summary, then H2 sections of links. */
export function renderLlmsTxt(settings: CmsCrawlerSettings, pages: CrawlablePage[] = [], posts: CrawlablePost[] = []): string {
  const keyLinks = settings.llmsLinks.map((item) => ({ ...item, url: new URL(item.href, SITE_URL).toString() }));
  const sections: Array<[string, string[]]> = [['Key pages', keyLinks.map((item) => link(item.label, item.url, item.description))]];
  if (settings.includePublishedPages) {
    const listed = new Set(keyLinks.map((item) => item.url));
    const rest = pages.filter((page) => isIndexablePage(page) && !listed.has(resolveCanonicalUrl(page.route)));
    const isProduct = (page: CrawlablePage) => page.route.startsWith('/products/');
    const isPolicy = (page: CrawlablePage) => POLICY_ROUTES.has(page.route);
    sections.push(
      ['Product features', rest.filter(isProduct).map(pageLink)],
      ['More pages', rest.filter((page) => !isProduct(page) && !isPolicy(page)).map(pageLink)],
      ['Blog', posts.filter((post) => !post.noIndex).slice(0, MAX_POSTS).map((post) => link(post.title, `${SITE_URL}/blog/${post.slug}`, post.excerpt))],
      ['Policies', rest.filter(isPolicy).map(pageLink)],
    );
  }
  const head = [`# ${oneLine(settings.llmsTitle)}`];
  const summary = oneLine(settings.llmsDescription);
  if (summary) head.push(`> ${summary}`);
  const body = sections.filter(([, links]) => links.length > 0).map(([title, links]) => `## ${title}\n\n${links.join('\n')}`);
  return `${[...head, ...body].join('\n\n')}\n`;
}

/** Server-side read of the public CMS API; null means it could not be reached. */
export async function fetchPublicContent<T>(path: string, revalidate: number): Promise<T | null> {
  try {
    const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
    const response = await fetch(`${apiUrl}/api/public/content${path}`, { next: { revalidate } });
    if (!response.ok) return null;
    const result = await response.json() as { success?: boolean; data?: T };
    return result.success && result.data ? result.data : null;
  } catch {
    return null;
  }
}
