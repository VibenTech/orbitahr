import { ThemeProvider, themeInitScript } from '@/components/theme/theme-provider'
import { ThemeSwitcher } from '@/components/theme/theme-switcher'
import dynamic from 'next/dynamic'
import Script from 'next/script'
import type { Metadata } from 'next'
import './globals.css'
import {
  SITE_URL, SITE_NAME, SITE_DESCRIPTION,
  TWITTER_HANDLE, FB_PIXEL_ID, GOOGLE_VERIFICATION,
  DEFAULT_OG_IMAGE, SOCIAL_PROFILES,
} from '@/lib/site-config'

/* Client-only — loaded after hydration so it never blocks the initial render */
const WebVitalsReporter = dynamic(
  () => import('@/components/web-vitals-reporter').then(m => m.WebVitalsReporter),
  { ssr: false }
)

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  /* ── Titles ───────────────────────────────────────── */
  title: {
    default: `${SITE_NAME} — HRMS & Workforce Management Software`,
    template: `%s | ${SITE_NAME}`,
  },

  /* ── Description ───────────────────────────────────────── */
  description: SITE_DESCRIPTION,

  /* ── Meta Keywords ────────────────────────────────────── */
  keywords: [
    'HR software', 'HRMS', 'human resource management system',
    'payroll software', 'attendance tracking', 'leave management',
    'employee management system', 'workforce management',
    'applicant tracking system', 'ATS', 'performance management',
    'HR platform', 'HR automation', 'employee self service',
    'WorkSyncPro',
  ],

  /* ── Authors & Publisher ──────────────────────────────── */
  authors: [{ name: 'WorkSyncPro', url: SITE_URL }],
  creator: 'WorkSyncPro',
  publisher: 'WorkSyncPro, Inc.',

  /* ── Canonical ────────────────────────────────────────── */
  alternates: { canonical: SITE_URL },

  /* ── Open Graph ───────────────────────────────────────── */
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: `${SITE_NAME} — HRMS & Workforce Management Software`,
    description:
      'Automate payroll, attendance, hiring, and leave management. One HR platform, 40+ features. Trusted by 10,000+ teams worldwide.',
    url: SITE_URL,
    locale: 'en_US',
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — HR Platform for Modern Teams`,
      },
    ],
  },

  /* ── Twitter / X Card ─────────────────────────────────── */
  twitter: {
    card: 'summary_large_image',
    site: TWITTER_HANDLE,
    creator: TWITTER_HANDLE,
    title: `${SITE_NAME} — HRMS & Workforce Management Software`,
    description:
      'Automate payroll, attendance, hiring, and leave management. One HR platform, 40+ features.',
    images: [DEFAULT_OG_IMAGE],
  },

  /* ── Robots ───────────────────────────────────────────── */
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
      'max-video-preview': -1,
    },
  },

  /* ── App / PWA ────────────────────────────────────────── */
  applicationName: 'WorkSyncPro',
  category: 'business',
  themeColor: [
    { media: '(prefers-color-scheme: dark)',  color: '#0a0a14' },
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
  ],
  viewport: {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon-16x16.png',
    apple: '/apple-touch-icon.png',
  },

  /* ── Verification (add your real codes) ─────────────────── */
  verification: {
    google: GOOGLE_VERIFICATION,
  },
}

/* ─────────────────────────────────────────────────────────────────────────
   Site-Level JSON-LD Schemas
   • Organization — brand entity for entity-based SEO
   • WebSite — enables Sitelinks searchbox in Google
──────────────────────────────────────────────────────────────────────────── */
const ORGANIZATION_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'WorkSyncPro',
  url: SITE_URL,
  logo: {
    '@type': 'ImageObject',
    url: `${SITE_URL}/logo.png`,
    width: 512,
    height: 512,
  },
  description:
    'WorkSyncPro is an all-in-one HR platform providing payroll, attendance, ATS, performance reviews, and analytics for growing teams worldwide.',
  foundingDate: '2020',
  numberOfEmployees: { '@type': 'QuantitativeValue', value: 150 },
  address: {
    '@type': 'PostalAddress',
    streetAddress: '340 Pine Street',
    addressLocality: 'San Francisco',
    addressRegion: 'CA',
    postalCode: '94104',
    addressCountry: 'US',
  },
  contactPoint: [
    {
      '@type': 'ContactPoint',
      telephone: '+1-415-500-2048',
      contactType: 'customer support',
      areaServed: 'Worldwide',
      availableLanguage: ['English'],
    },
    {
      '@type': 'ContactPoint',
      contactType: 'sales',
      email: 'hello@worksyncpro.com',
      areaServed: 'Worldwide',
    },
  ],
  sameAs: Object.values(SOCIAL_PROFILES),
  aggregateRating: {
    '@type': 'AggregateRating',
    ratingValue: '4.8',
    reviewCount: '1247',
    bestRating: '5',
    worstRating: '1',
  },
}

const WEBSITE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  url: SITE_URL,
  name: 'WorkSyncPro',
  description: 'All-in-one HR platform for modern teams',
  publisher: { '@id': `${SITE_URL}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${SITE_URL}/products?q={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
  inLanguage: 'en-US',
}

/* Replace with your real Facebook Pixel ID — set in lib/site-config.ts */

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="scroll-smooth" suppressHydrationWarning data-theme="electric-indigo">
      <head>
        {/* ── Anti-flicker theme init ──────────────────── */}
        <Script id="theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: themeInitScript }} />

        {/* ── Fonts ───────────────────────────────────── */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />

        {/* ── Site-level JSON-LD structured data ─────── */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_SCHEMA) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_SCHEMA) }}
        />

        {/* ── Facebook Pixel (noscript fallback) ─────── */}
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            height="1"
            width="1"
            style={{ display: 'none' }}
            src={`https://www.facebook.com/tr?id=${FB_PIXEL_ID}&ev=PageView&noscript=1`}
            alt=""
          />
        </noscript>
      </head>
      <body className="antialiased">
        {/* ── Facebook Pixel init script ───────────── */}
        <Script id="fb-pixel" strategy="afterInteractive">
          {`
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '${FB_PIXEL_ID}');
            fbq('track', 'PageView');
          `}
        </Script>

        <ThemeProvider>
          {children}
          <ThemeSwitcher />
          {/* Core Web Vitals → GA4 (correlates with GSC Performance report) */}
          <WebVitalsReporter />
        </ThemeProvider>
      </body>
    </html>
  )
}
