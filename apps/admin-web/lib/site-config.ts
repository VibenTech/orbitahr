/* ─────────────────────────────────────────────────────────────────────────
   Site-wide configuration — single source of truth
   Update SITE_URL here and all metadata, schemas, sitemap & robots.txt
   will pick it up automatically.
──────────────────────────────────────────────────────────────────────────── */

export const SITE_URL = "https://orbitahr.app"
export const SITE_NAME = "OrbitaHR"
export const SITE_DESCRIPTION =
  "OrbitaHR is the all-in-one HR platform for modern teams. Automate payroll, attendance, hiring, and leave management. Trusted by 10,000+ HR teams worldwide."
export const TWITTER_HANDLE = "@OrbitaHR"
/** Leave empty until the real value is known — the tag is omitted while empty. */
export const FB_PIXEL_ID: string = ""
export const GOOGLE_VERIFICATION: string = ""

export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-default.png`

/**
 * Absolute canonical URL for a CMS page. An editor-supplied canonical may be
 * relative, or use http:// or www; all of those resolve to SITE_URL. Anything
 * on another host is ignored in favour of the page's own route.
 */
export function resolveCanonicalUrl(route: string, canonicalUrl?: string): string {
  const own = new URL(route, SITE_URL).toString()
  if (!canonicalUrl) return own
  try {
    const url = new URL(canonicalUrl, SITE_URL)
    if (url.hostname.replace(/^www\./, "") !== new URL(SITE_URL).hostname) return own
    return new URL(`${url.pathname}${url.search}`, SITE_URL).toString()
  } catch {
    return own
  }
}

/** The root layout appends "| OrbitaHR"; skip that when the title already names the brand. */
export function brandedTitle(title: string): string | { absolute: string } {
  return title.toLowerCase().includes(SITE_NAME.toLowerCase()) ? { absolute: title } : title
}

/** Social profile URLs — used in Organization JSON-LD sameAs */
export const SOCIAL_PROFILES = {
  linkedin:  "https://www.linkedin.com/company/orbitahr",
  twitter:   "https://twitter.com/OrbitaHR",
  facebook:  "https://www.facebook.com/OrbitaHR",
  youtube:   "https://www.youtube.com/@OrbitaHR",
  github:    "https://github.com/OrbitaHR",
  instagram: "https://www.instagram.com/orbitahr",
}
