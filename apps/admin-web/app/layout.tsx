import { DM_Serif_Display, Inter, JetBrains_Mono } from 'next/font/google'
import { ThemeProvider, themeInitScript } from '@/components/theme/theme-provider'
import { WebVitalsReporter } from '@/components/web-vitals-reporter'
import { ScrollReveal } from '@/components/scroll-reveal'
import Script from 'next/script'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import {
  SITE_URL, SITE_NAME, SITE_DESCRIPTION,
  TWITTER_HANDLE, FB_PIXEL_ID, GOOGLE_VERIFICATION,
  DEFAULT_OG_IMAGE, SOCIAL_PROFILES,
} from '@/lib/site-config'

/* ─────────────────────────────────────────────────────────────────────────
   next/font/google — self-hosted, non-render-blocking, preloaded at build.
   CSS variables are applied to <html> and consumed in globals.css.
   font-display: swap is applied automatically.
──────────────────────────────────────────────────────────────────────────── */
const dmSerifDisplay = DM_Serif_Display({
  weight: ['400'],
  style: ['normal', 'italic'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-serif',
  preload: true,
})

const inter = Inter({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
  preload: true,
})

const jetbrainsMono = JetBrains_Mono({
  weight: ['400', '500'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-mono',
  preload: false,   /* mono is not in the critical path — load lazily */
})



/* ── Metadata ─────────────────────────────────────────────────────────── */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: `${SITE_NAME} — HRMS & Workforce Management Software`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,

  keywords: [
    'HR software', 'HRMS', 'human resource management system',
    'payroll software', 'attendance tracking', 'leave management',
    'employee management system', 'workforce management',
    'applicant tracking system', 'ATS', 'performance management',
    'HR platform', 'HR automation', 'employee self service',
    'OrbitaHR',
  ],

  authors: [{ name: 'OrbitaHR', url: SITE_URL }],
  creator: 'OrbitaHR',
  publisher: 'OrbitaHR, Inc.',
  /* No canonical here: child routes would inherit it and point at the homepage. */

  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: `${SITE_NAME} — HRMS & Workforce Management Software`,
    description:
      'Automate payroll, attendance, hiring, and leave management. One HR platform, 40+ features. Trusted by 10,000+ teams worldwide.',
    url: SITE_URL,
    locale: 'en_US',
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: `${SITE_NAME} — HR Platform for Modern Teams` }],
  },

  twitter: {
    card: 'summary_large_image',
    site: TWITTER_HANDLE,
    creator: TWITTER_HANDLE,
    title: `${SITE_NAME} — HRMS & Workforce Management Software`,
    description: 'Automate payroll, attendance, hiring, and leave management. One HR platform, 40+ features.',
    images: [DEFAULT_OG_IMAGE],
  },

  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-snippet': -1, 'max-image-preview': 'large', 'max-video-preview': -1 },
  },

  applicationName: 'OrbitaHR',
  category: 'business',
  icons: {
    icon: [
      { url: '/favicon.ico' },
      ...[16, 32, 48].map(size => ({ url: `/favicon-${size}x${size}.png`, sizes: `${size}x${size}`, type: 'image/png' })),
    ],
    shortcut: '/favicon.ico',
    apple: { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
  },
  ...(GOOGLE_VERIFICATION ? { verification: { google: GOOGLE_VERIFICATION } } : {}),
}

/* ── Viewport (themeColor, dimensions) ─────────────────────── */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: '(prefers-color-scheme: dark)',  color: '#040B32' },
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
  ],
}

/* ── JSON-LD ──────────────────────────────────────────────────────────── */
const ORGANIZATION_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: 'OrbitaHR',
  url: SITE_URL,
  logo: { '@type': 'ImageObject', url: `${SITE_URL}/brand/orbithr-primary-website-logo-2000x600.png`, width: 2000, height: 600 },
  description: 'OrbitaHR is an all-in-one HR platform providing payroll, attendance, ATS, performance reviews, and analytics for growing teams worldwide.',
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
    { '@type': 'ContactPoint', telephone: '+1-415-500-2048', contactType: 'customer support', areaServed: 'Worldwide', availableLanguage: ['English'] },
    { '@type': 'ContactPoint', contactType: 'sales', email: 'hello@orbitahr.app', areaServed: 'Worldwide' },
  ],
  sameAs: Object.values(SOCIAL_PROFILES),
}

const WEBSITE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  url: SITE_URL,
  name: 'OrbitaHR',
  description: 'All-in-one HR platform for modern teams',
  publisher: { '@id': `${SITE_URL}/#organization` },
  inLanguage: 'en-US',
}

/* ── Layout ───────────────────────────────────────────────────────────── */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`scroll-smooth ${inter.variable} ${dmSerifDisplay.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
      data-theme="orbitahr"
    >
      <head>
        {/* Google Analytics 4: production only, so local testing is not counted */}
        {process.env.NODE_ENV === 'production' && <>
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-3726JBPQG0" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){window.dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-3726JBPQG0');
            `,
          }}
        />
        </>}

        {/* Anti-flicker: applies saved theme before first paint */}
        <Script id="theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: themeInitScript }} />

        {/* Points AI agents at the site summary (llmstxt.org) */}
        <link rel="describedby" type="text/plain" href="/llms.txt" />

        {/* JSON-LD — server-rendered, zero runtime cost */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_SCHEMA) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_SCHEMA) }} />

        {/* FB Pixel noscript fallback */}
        {FB_PIXEL_ID && <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img height="1" width="1" style={{ display: 'none' }} src={`https://www.facebook.com/tr?id=${FB_PIXEL_ID}&ev=PageView&noscript=1`} alt="" />
        </noscript>}
      </head>
      <body className="antialiased">
        {/* FB Pixel — lazyOnload fires after page is fully idle (lower TBT than afterInteractive) */}
        {FB_PIXEL_ID && <Script id="fb-pixel" strategy="lazyOnload">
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
        </Script>}

        <ThemeProvider>
          {children}
          <ScrollReveal />
          {/* Core Web Vitals → GA4 */}
          <WebVitalsReporter />
        </ThemeProvider>
      </body>
    </html>
  )
}
