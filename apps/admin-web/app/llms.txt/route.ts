import { SITE_URL } from '@/lib/site-config';

interface CrawlerSettings {
  llmsTitle: string;
  llmsDescription: string;
  llmsLinks: Array<{ label: string; href: string; description: string }>;
  includePublishedPages: boolean;
}

interface CmsIndexPage {
  route: string;
  seo: { title?: string; description?: string; canonicalUrl?: string; noIndex?: boolean };
}
interface CmsBlogIndexPost { slug: string; title: string; excerpt: string; noIndex?: boolean }

export const revalidate = 300;

export async function GET() {
  const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
  let settings: CrawlerSettings = {
    llmsTitle: 'OrbitaHR',
    llmsDescription: 'OrbitaHR brings HR, attendance, leave, payroll, and people operations together in one connected workspace.',
    llmsLinks: [
      { label: 'Platform', href: '/products', description: 'Explore the OrbitaHR platform.' },
      { label: 'Pricing', href: '/pricing', description: 'Review plans and pricing.' },
      { label: 'About', href: '/about', description: 'Learn about OrbitaHR.' },
    ],
    includePublishedPages: true,
  };
  try {
    const response = await fetch(`${apiUrl}/api/public/content/crawler-settings`, { next: { revalidate: 300 } });
    if (response.ok) {
      const result = await response.json() as { success?: boolean; data?: CrawlerSettings };
      if (result.success && result.data) settings = result.data;
    }
  } catch {
    // Keep a useful default llms.txt while the CMS API is unavailable.
  }

  const lines = [`# ${settings.llmsTitle}`, '', settings.llmsDescription, '', '## Key pages'];
  for (const link of settings.llmsLinks) lines.push(`- [${link.label}](${new URL(link.href, SITE_URL).toString()}): ${link.description}`);
  if (settings.includePublishedPages) {
    try {
      const [pagesResponse, postsResponse] = await Promise.all([
        fetch(`${apiUrl}/api/public/content`, { next: { revalidate: 300 } }),
        fetch(`${apiUrl}/api/public/content/blog-posts`, { next: { revalidate: 300 } }),
      ]);
      let pageLinks: string[] = [];
      if (pagesResponse.ok) {
        const result = await pagesResponse.json() as { success?: boolean; data?: CmsIndexPage[] };
        pageLinks = (result.data ?? []).filter((page) => page.route !== '/careers' && !page.route.startsWith('/careers/') && !page.seo.noIndex).map((page) => {
          const href = page.seo.canonicalUrl || new URL(page.route, SITE_URL).toString();
          const label = page.seo.title || page.route.replaceAll('-', ' ').replaceAll('/', '').trim() || 'Home';
          return `- [${label}](${href})${page.seo.description ? `: ${page.seo.description}` : ''}`;
        });
      }
      if (postsResponse.ok) {
        const result = await postsResponse.json() as { success?: boolean; data?: CmsBlogIndexPost[] };
        pageLinks.push(...(result.data ?? []).filter((post) => !post.noIndex).map((post) => `- [${post.title}](${new URL(`/blog/${post.slug}`, SITE_URL).toString()}): ${post.excerpt}`));
      }
      if (pageLinks.length) lines.push('', '## Published pages', ...pageLinks);
    } catch {
      // The authored page list above remains available.
    }
  }
  return new Response(`${lines.join('\n')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600' } });
}
