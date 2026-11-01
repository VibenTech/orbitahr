/* ─────────────────────────────────────────────────────────────────────────
   Dynamic Sitemap — Next.js App Router MetadataRoute.Sitemap
   Covers: core public pages + all /products/[slug] detail pages
   Crawl budget efficiency: all 46 product slugs indexed in one sitemap.xml
──────────────────────────────────────────────────────────────────────────── */
import type { MetadataRoute } from "next"
import { ALL_FEATURE_SLUGS } from "@/lib/features-data"
import { SITE_URL } from "@/lib/site-config"
const NOW = new Date()

interface PublishedCmsSitemapPage {
  route: string;
  seo: { canonicalUrl?: string; noIndex?: boolean };
  publishedAt: string | null;
}

interface PublishedBlogSitemapPost { slug: string; publishedAt: string | null; noIndex?: boolean }

function safeCanonical(page: PublishedCmsSitemapPage) {
  const value = page.seo.canonicalUrl || `${SITE_URL}${page.route}`
  try {
    const url = new URL(value, SITE_URL)
    return url.origin === new URL(SITE_URL).origin ? url.toString() : `${SITE_URL}${page.route}`
  } catch {
    return `${SITE_URL}${page.route}`
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let publishedPages: PublishedCmsSitemapPage[] = []
  let blogPosts: PublishedBlogSitemapPost[] = []
  try {
    const apiUrl = process.env.PLATFORM_API_URL || 'http://localhost:4001'
    const [response, postsResponse] = await Promise.all([
      fetch(`${apiUrl}/api/public/content`, { next: { revalidate: 60 } }),
      fetch(`${apiUrl}/api/public/content/blog-posts`, { next: { revalidate: 60 } }),
    ])
    if (response.ok) { const result = await response.json() as { success?: boolean; data?: PublishedCmsSitemapPage[] }; if (result.success && Array.isArray(result.data)) publishedPages = result.data }
    if (postsResponse.ok) { const result = await postsResponse.json() as { success?: boolean; data?: PublishedBlogSitemapPost[] }; if (result.success && Array.isArray(result.data)) blogPosts = result.data }
  } catch {
    // Keep the established route inventory available if the CMS API is temporarily unavailable.
  }
  const cmsByRoute = new Map(publishedPages.map((page) => [page.route, page]))

  /* ── Core marketing pages ─────────────────────────────── */
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: NOW,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/products`,
      lastModified: NOW,
      changeFrequency: 'weekly',
      priority: 0.95,
    },
    {
      url: `${SITE_URL}/pricing`,
      lastModified: NOW,
      changeFrequency: 'monthly',
      priority: 0.90,
    },
    {
      url: `${SITE_URL}/demo`,
      lastModified: NOW,
      changeFrequency: 'monthly',
      priority: 0.88,
    },
    {
      url: `${SITE_URL}/use-cases`,
      lastModified: NOW,
      changeFrequency: 'monthly',
      priority: 0.85,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: NOW,
      changeFrequency: 'monthly',
      priority: 0.75,
    },
    {
      url: `${SITE_URL}/contact`,
      lastModified: NOW,
      changeFrequency: 'monthly',
      priority: 0.75,
    },
    {
      url: `${SITE_URL}/integrations`,
      lastModified: NOW,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/changelog`,
      lastModified: NOW,
      changeFrequency: 'weekly',
      priority: 0.55,
    },
    {
      url: `${SITE_URL}/security`,
      lastModified: NOW,
      changeFrequency: 'monthly',
      priority: 0.65,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: NOW,
      changeFrequency: 'weekly',
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/press`,
      lastModified: NOW,
      changeFrequency: 'monthly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/careers`,
      lastModified: NOW,
      changeFrequency: 'weekly',       /* updated frequently as jobs open/close */
      priority: 0.65,
    },
    /* Legal — low priority but must be indexed */
    {
      url: `${SITE_URL}/privacy`,
      lastModified: new Date('2025-01-01'),
      changeFrequency: 'yearly',
      priority: 0.30,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: new Date('2025-01-01'),
      changeFrequency: 'yearly',
      priority: 0.30,
    },
    {
      url: `${SITE_URL}/cookies`,
      lastModified: NOW,
      changeFrequency: 'yearly',
      priority: 0.30,
    },
    {
      url: `${SITE_URL}/gdpr`,
      lastModified: NOW,
      changeFrequency: 'yearly',
      priority: 0.30,
    },
  ]

  /* ── Product feature detail pages ─────────────────────── */
  const productPages: MetadataRoute.Sitemap = ALL_FEATURE_SLUGS.map(slug => ({
    url: `${SITE_URL}/products/${slug}`,
    lastModified: NOW,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }))

  const knownPages = [...staticPages, ...productPages]
  const knownRoutes = new Set<string>()
  const cmsPages: MetadataRoute.Sitemap = []
  const merged = knownPages.flatMap((entry) => {
    const route = new URL(entry.url).pathname
    knownRoutes.add(route)
    const cms = cmsByRoute.get(route)
    if (cms?.seo.noIndex) return []
    if (!cms) return [entry]
    return [{ ...entry, url: safeCanonical(cms), lastModified: cms.publishedAt ? new Date(cms.publishedAt) : entry.lastModified }]
  })
  for (const cms of publishedPages) {
    if (!cms.route.startsWith('/') || cms.route.startsWith('//') || knownRoutes.has(cms.route) || cms.seo.noIndex) continue
    cmsPages.push({ url: safeCanonical(cms), lastModified: cms.publishedAt ? new Date(cms.publishedAt) : NOW, changeFrequency: 'monthly', priority: 0.6 })
  }
  const blogEntries: MetadataRoute.Sitemap = blogPosts.filter((post) => !post.noIndex).map((post) => ({ url: `${SITE_URL}/blog/${post.slug}`, lastModified: post.publishedAt ? new Date(post.publishedAt) : NOW, changeFrequency: 'monthly', priority: 0.55 }))
  return [...merged, ...cmsPages, ...blogEntries]
}
