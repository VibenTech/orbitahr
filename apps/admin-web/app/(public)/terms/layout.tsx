import type { Metadata } from 'next'
import { SITE_URL, SITE_NAME } from '@/lib/site-config'

export const metadata: Metadata = {
  title: 'Terms of Service — WorkSyncPro User Agreement',
  description:
    'Read the WorkSyncPro Terms of Service. Understand your rights, obligations, and how our HR platform services are governed.',
  keywords: [
    'WorkSyncPro terms of service', 'HR software terms', 'HRMS user agreement',
    'WorkSyncPro legal', 'HR platform terms and conditions',
  ],
  alternates: { canonical: `${SITE_URL}/terms` },
  openGraph: {
    title: `Terms of Service | ${SITE_NAME}`,
    description: 'WorkSyncPro Terms of Service — your rights, obligations, and how our services are governed.',
    url: `${SITE_URL}/terms`,
    type: 'website',
  },
  robots: { index: true, follow: false },
}

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${SITE_URL}/terms`,
      name: 'WorkSyncPro Terms of Service',
      url: `${SITE_URL}/terms`,
      description: 'Terms of Service governing the use of the WorkSyncPro HR platform.',
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      inLanguage: 'en-US',
      dateModified: '2025-01-01',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Terms of Service', item: `${SITE_URL}/terms` },
      ],
    },
  ]
  return (
    <>
      {schema.map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}
      {children}
    </>
  )
}
