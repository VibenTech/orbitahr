import type { CmsCrawlerSettings } from '@/lib/api';
import { DEFAULT_CRAWLER_SETTINGS, fetchPublicContent, renderLlmsTxt, type CrawlablePage, type CrawlablePost } from '@/lib/crawler-files';

export const revalidate = 300;

export async function GET() {
  const [settings, pages, posts] = await Promise.all([
    fetchPublicContent<CmsCrawlerSettings>('/crawler-settings', 300),
    fetchPublicContent<CrawlablePage[]>('', 300),
    fetchPublicContent<CrawlablePost[]>('/blog-posts', 300),
  ]);
  const body = renderLlmsTxt(settings ?? DEFAULT_CRAWLER_SETTINGS, pages ?? [], posts ?? []);
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600' } });
}
