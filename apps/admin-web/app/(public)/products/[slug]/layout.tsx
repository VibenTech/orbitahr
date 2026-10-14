/* ─────────────────────────────────────────────────────────────────────────
   Server Component Layout — /products/[slug]
   Responsibilities:
   • generateMetadata() — dynamic title, description, canonical, OG, twitter
   • JSON-LD injection — SoftwareApplication + FAQPage + BreadcrumbList
   This layout wraps the "use client" ProductDetail page component.
──────────────────────────────────────────────────────────────────────────── */
import type { Metadata } from "next"
import { FEATURES_DATA } from "@/lib/features-data"

import { SITE_URL, SITE_NAME } from "@/lib/site-config"



interface Props {
  params: Promise<{ slug: string }>
  children: React.ReactNode
}

/* ── Dynamic Metadata ──────────────────────────────────────────────────── */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const feature = FEATURES_DATA[slug]

  if (!feature) {
    return {
      title: "Feature Not Found",
      description: "The requested OrbitaHR feature page could not be found.",
      robots: { index: false, follow: false },
    }
  }

  const canonicalUrl = `${SITE_URL}/products/${slug}`
  const titleTag = feature.availability === "coming-soon"
    ? `${feature.title} — Coming Soon | ${SITE_NAME}`
    : `${feature.title} Software — ${feature.roi.value} ${feature.roi.label} | ${SITE_NAME}`
  // trim description to ≤155 chars for GSC CTR optimisation
  const metaDesc = feature.description.length > 155
    ? feature.description.slice(0, 152) + "…"
    : feature.description

  return {
    title: titleTag,
    description: metaDesc,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${feature.title} | ${SITE_NAME}`,
      description: metaDesc,
      url: canonicalUrl,
      siteName: SITE_NAME,
      type: "website",
      images: [
        {
          url: `${SITE_URL}/api/og?slug=${slug}`,
          width: 1200,
          height: 630,
          alt: `${feature.title} — ${SITE_NAME}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: titleTag,
      description: metaDesc,
      images: [`${SITE_URL}/api/og?slug=${slug}`],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large" },
    },
  }
}

/* ── JSON-LD Builder ───────────────────────────────────────────────────── */
function buildJsonLd(slug: string) {
  const feature = FEATURES_DATA[slug]
  if (!feature) return null

  const canonicalUrl = `${SITE_URL}/products/${slug}`

  const softwareApp = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": `${SITE_NAME} — ${feature.title}`,
    "applicationCategory": "BusinessApplication",
    "applicationSubCategory": feature.category,
    "operatingSystem": "Web, iOS, Android",
    "url": canonicalUrl,
    "description": feature.description,
    "featureList": feature.highlights.map(h => `${h.name}: ${h.desc}`),
    ...(feature.availability === "coming-soon" ? {} : { "offers": {
      "@type": "Offer",
      "price": "9.00",
      "priceCurrency": "USD",
      "priceSpecification": {
        "@type": "UnitPriceSpecification",
        "price": "9.00",
        "priceCurrency": "USD",
        "unitText": "per employee / month",
      },
    } }),
    ...(feature.availability === "coming-soon" ? {} : { "aggregateRating": {
      "@type": "AggregateRating",
      "ratingValue": "4.8",
      "reviewCount": "1247",
      "bestRating": "5",
      "worstRating": "1",
    } }),
    "provider": {
      "@type": "Organization",
      "name": SITE_NAME,
      "url": SITE_URL,
    },
  }

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": SITE_URL },
      { "@type": "ListItem", "position": 2, "name": "Products", "item": `${SITE_URL}/products` },
      { "@type": "ListItem", "position": 3, "name": feature.title, "item": canonicalUrl },
    ],
  }

  const faqEntries = (feature.faqs ?? feature.highlights.map(h => ({
    q: `What is ${feature.title}'s ${h.name} feature?`,
    a: h.desc,
  }))).slice(0, 4)

  const faqPage = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqEntries.map(({ q, a }) => ({
      "@type": "Question",
      "name": q,
      "acceptedAnswer": { "@type": "Answer", "text": a },
    })),
  }

  return [softwareApp, breadcrumb, faqPage]
}

/* ── Layout ────────────────────────────────────────────────────────────── */
export default async function ProductSlugLayout({ params, children }: Props) {
  const { slug } = await params
  const schemas = buildJsonLd(slug)

  return (
    <>
      {/* JSON-LD structured data — rendered server-side, invisible to users */}
      {schemas?.map((schema, i) => (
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
