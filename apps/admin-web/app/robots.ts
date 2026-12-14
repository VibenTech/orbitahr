import type { MetadataRoute } from 'next';
import type { CmsCrawlerSettings } from '@/lib/api';
import { DEFAULT_CRAWLER_SETTINGS, effectiveRobotsGroups, fetchPublicContent } from '@/lib/crawler-files';
import { SITE_URL } from '@/lib/site-config';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await fetchPublicContent<CmsCrawlerSettings>('/crawler-settings', 60);
  const groups = Array.isArray(settings?.robotsGroups) ? settings.robotsGroups : DEFAULT_CRAWLER_SETTINGS.robotsGroups;
  return { rules: effectiveRobotsGroups(groups), sitemap: `${SITE_URL}/sitemap.xml` };
}
