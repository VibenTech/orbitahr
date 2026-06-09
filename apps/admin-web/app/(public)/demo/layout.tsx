import type { Metadata } from 'next'

import { SITE_URL } from '@/lib/site-config'


export const metadata: Metadata = {
  title: 'Book a Free WorkSyncPro Demo — 30-Minute Live Walkthrough',
  description:
    'Book a free 30-minute live demo of WorkSyncPro. See payroll, attendance, hiring, and leave management in action — tailored to your team size and industry.',
  keywords: [
    'WorkSyncPro demo', 'HR software demo', 'HRMS free demo',
    'book HR platform demo', 'payroll software demo', 'workforce management demo',
    'HR system live demo', 'employee management system demo',
  ],
  alternates: { canonical: `${SITE_URL}/demo` },
  openGraph: {
    title: 'Book a Free WorkSyncPro Demo — See HR Automation Live',
    description:
      '30-minute live walkthrough of payroll, attendance, ATS, and more. Tailored to your industry and team size. No obligation.',
    url: `${SITE_URL}/demo`,
    type: 'website',
    images: [{ url: `${SITE_URL}/og-demo.png`, width: 1200, height: 630, alt: 'Book a WorkSyncPro Demo' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Book a Free WorkSyncPro Demo',
    description: '30-minute live HR platform walkthrough, tailored to your team. No obligation.',
    images: [`${SITE_URL}/og-demo.png`],
  },
  robots: { index: true, follow: true },
}

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: 'WorkSyncPro Product Demo',
    description: 'A free 30-minute live walkthrough of the WorkSyncPro HR platform tailored to your industry and team size.',
    url: `${SITE_URL}/demo`,
    organizer: { '@type': 'Organization', name: 'WorkSyncPro', url: SITE_URL },
    eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      url: `${SITE_URL}/demo`,
      availability: 'https://schema.org/InStock',
    },
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      {children}
    </>
  )
}
