/* ─────────────────────────────────────────────────────────────────────────
   Server Component Layout — /products  (catalog page)
   • Sets page-level metadata: title, description, canonical, OG
   • Injects ItemList + SoftwareApplication JSON-LD for the catalog
──────────────────────────────────────────────────────────────────────────── */
import type { Metadata } from "next"
import { ALL_FEATURE_SLUGS, FEATURES_DATA } from "@/lib/features-data"

import { SITE_URL } from "@/lib/site-config"


export const metadata: Metadata = {
  title: "HR Platform Features — Complete HRMS Product Suite | WorkSyncPro",
  description:
    "Explore WorkSyncPro's full HR platform: automated payroll, attendance tracking, ATS, performance reviews, and 40+ features built for growing teams.",
  alternates: { canonical: `${SITE_URL}/products` },
  openGraph: {
    title: "WorkSyncPro HR Platform Features",
    description:
      "Automated payroll, attendance, ATS, performance reviews, and 40+ HR features — all in one platform.",
    url: `${SITE_URL}/products`,
    siteName: "WorkSyncPro",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" },
  },
}

function buildCatalogJsonLd() {
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": "WorkSyncPro HR Platform Features",
    "description":
      "Complete HR platform features including payroll, attendance, ATS, performance reviews, and analytics.",
    "url": `${SITE_URL}/products`,
    "numberOfItems": ALL_FEATURE_SLUGS.length,
    "itemListElement": ALL_FEATURE_SLUGS.map((slug, i) => ({
      "@type": "ListItem",
      "position": i + 1,
      "url": `${SITE_URL}/products/${slug}`,
      "name": FEATURES_DATA[slug]?.title ?? slug,
    })),
  }

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": "Products", "item": `${SITE_URL}/products` },
    ],
  }

  return [itemList, breadcrumb]
}

export default function ProductsLayout({ children }: { children: React.ReactNode }) {
  const schemas = buildCatalogJsonLd()
  return (
    <>
      {schemas.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      {children}
    </>
  )
}
