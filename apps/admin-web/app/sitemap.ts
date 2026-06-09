/* ─────────────────────────────────────────────────────────────────────────
   Dynamic Sitemap — Next.js App Router MetadataRoute.Sitemap
   Covers: core public pages + all /products/[slug] detail pages
   Crawl budget efficiency: all 46 product slugs indexed in one sitemap.xml
──────────────────────────────────────────────────────────────────────────── */
import type { MetadataRoute } from "next"
import { ALL_FEATURE_SLUGS } from "@/lib/features-data"
import { SITE_URL } from "@/lib/site-config"
const NOW = new Date()

export default function sitemap(): MetadataRoute.Sitemap {
  /* ── Core marketing pages ─────────────────────────────── */
  const corePages: MetadataRoute.Sitemap = [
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
  ]

  /* ── Product feature detail pages ─────────────────────── */
  const productPages: MetadataRoute.Sitemap = ALL_FEATURE_SLUGS.map(slug => ({
    url: `${SITE_URL}/products/${slug}`,
    lastModified: NOW,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }))

  return [...corePages, ...productPages]
}
