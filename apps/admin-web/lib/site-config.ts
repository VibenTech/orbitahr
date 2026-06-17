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
export const FB_PIXEL_ID = "REPLACE_WITH_YOUR_FB_PIXEL_ID"
export const GOOGLE_VERIFICATION = "REPLACE_WITH_GOOGLE_SITE_VERIFICATION_CODE"

export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-default.png`

/** Social profile URLs — used in Organization JSON-LD sameAs */
export const SOCIAL_PROFILES = {
  linkedin:  "https://www.linkedin.com/company/orbitahr",
  twitter:   "https://twitter.com/OrbitaHR",
  facebook:  "https://www.facebook.com/OrbitaHR",
  youtube:   "https://www.youtube.com/@OrbitaHR",
  github:    "https://github.com/OrbitaHR",
  instagram: "https://www.instagram.com/orbitahr",
}
