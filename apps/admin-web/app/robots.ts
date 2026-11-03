import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-config';

interface CrawlerSettings {
  robotsGroups: Array<{ userAgent: string; allow: string[]; disallow: string[] }>;
}

const fallback: CrawlerSettings = {
  robotsGroups: [
    { userAgent: '*', allow: ['/'], disallow: ['/api/', '/_next/', '/dashboard/', '/admin/', '/tenant/', '/auth/', '/*.json$', '/*/settings'] },
    { userAgent: 'GPTBot', allow: [], disallow: ['/'] },
    { userAgent: 'CCBot', allow: [], disallow: ['/'] },
    { userAgent: 'Google-Extended', allow: ['/'], disallow: [] },
  ],
};

export default async function robots(): Promise<MetadataRoute.Robots> {
  let settings = fallback;
  try {
    const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001';
    const response = await fetch(`${apiUrl}/api/public/content/crawler-settings`, { next: { revalidate: 60 } });
    if (response.ok) {
      const result = await response.json() as { success?: boolean; data?: CrawlerSettings };
      if (result.success && Array.isArray(result.data?.robotsGroups)) settings = result.data;
    }
  } catch {
    // Keep the conservative default crawler rules if CMS settings are unavailable.
  }
  return {
    rules: settings.robotsGroups.map((group) => ({ userAgent: group.userAgent, allow: group.allow, disallow: group.disallow })),
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
