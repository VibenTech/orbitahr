import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/site-config"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/products",
          "/products/",
          "/pricing",
          "/about",
          "/contact",
          "/demo",
          "/use-cases",
          "/careers",
          "/privacy",
          "/terms",
        ],
        disallow: [
          "/api/",
          "/_next/",
          "/dashboard/",
          "/admin/",
          "/tenant/",
          "/auth/",
          "/*.json$",
          "/*/settings",
        ],
      },
      /* Prevent AI training crawlers from indexing */
      { userAgent: "GPTBot",      disallow: ["/"] },
      { userAgent: "CCBot",       disallow: ["/"] },
      { userAgent: "Google-Extended", allow: ["/"] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  }
}
