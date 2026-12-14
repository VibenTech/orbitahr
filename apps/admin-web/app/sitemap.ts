/* ─────────────────────────────────────────────────────────────────────────
   Dynamic Sitemap — every published, indexable, self-canonical page.
   Google ignores <priority> and <changefreq>, and only trusts <lastmod> when
   it is accurate, so lastmod is the real CMS publish date or omitted.
──────────────────────────────────────────────────────────────────────────── */
import type { MetadataRoute } from "next"
import { fetchPublicContent, isIndexablePage, type CrawlablePage, type CrawlablePost } from "@/lib/crawler-files"
import { ALL_FEATURE_SLUGS } from "@/lib/features-data"
import { SITE_URL, resolveCanonicalUrl } from "@/lib/site-config"

/** Used only while the CMS API is unreachable. */
const FALLBACK_ROUTES = [
  "/", "/products", "/pricing", "/demo", "/use-cases", "/about", "/contact", "/integrations",
  "/changelog", "/security", "/blog", "/press", "/privacy", "/terms", "/cookies", "/gdpr",
  ...ALL_FEATURE_SLUGS.map((slug) => `/products/${slug}`),
]

/** Next.js writes sitemap values into the XML unescaped. */
const xml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

function entry(url: string, publishedAt?: string | null, image?: string): MetadataRoute.Sitemap[number] {
  return {
    url: xml(url),
    ...(publishedAt ? { lastModified: new Date(publishedAt) } : {}),
    ...(image ? { images: [xml(new URL(image, SITE_URL).toString())] } : {}),
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [pages, allPosts] = await Promise.all([
    fetchPublicContent<CrawlablePage[]>("", 60),
    fetchPublicContent<CrawlablePost[]>("/blog-posts", 60),
  ])
  const posts = (allPosts ?? []).filter((post) => !post.noIndex)
  // The blog index changes whenever a post is published. ISO dates sort as text.
  const blogUpdated = (own?: string | null) => [own, ...posts.map((post) => post.publishedAt)].filter((date): date is string => Boolean(date)).sort().at(-1)
  const pageEntries = pages?.length
    ? pages.filter(isIndexablePage).map((page) => entry(resolveCanonicalUrl(page.route), page.route === "/blog" ? blogUpdated(page.publishedAt) : page.publishedAt))
    : FALLBACK_ROUTES.map((route) => entry(resolveCanonicalUrl(route)))
  return [...pageEntries, ...posts.map((post) => entry(`${SITE_URL}/blog/${post.slug}`, post.publishedAt, post.coverImageUrl))]
}
