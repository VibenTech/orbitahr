import type { Metadata } from 'next'
import { SITE_URL, SITE_NAME } from '@/lib/site-config'

export const metadata: Metadata = {
  title: 'Privacy Policy — How WorkSyncPro Handles Your Data',
  description:
    'Read the WorkSyncPro Privacy Policy. Learn how we collect, use, and protect your personal data. GDPR-compliant, SOC 2 Type II certified. Data encrypted at rest and in transit.',
  keywords: [
    'WorkSyncPro privacy policy', 'HR software GDPR', 'HRMS data privacy',
    'employee data protection', 'HR platform privacy', 'SOC 2 HR software',
  ],
  alternates: { canonical: `${SITE_URL}/privacy` },
  openGraph: {
    title: `Privacy Policy | ${SITE_NAME}`,
    description: 'GDPR-compliant. SOC 2 Type II certified. Data encrypted at rest (AES-256) and in transit (TLS 1.3).',
    url: `${SITE_URL}/privacy`,
    type: 'website',
  },
  /* Legal pages: indexed but excluded from main sitemap priority */
  robots: { index: true, follow: false },
}

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${SITE_URL}/privacy`,
      name: 'WorkSyncPro Privacy Policy',
      url: `${SITE_URL}/privacy`,
      description: 'Privacy Policy for WorkSyncPro — how personal data is collected, used, and protected.',
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      inLanguage: 'en-US',
      dateModified: '2025-01-01',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Privacy Policy', item: `${SITE_URL}/privacy` },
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
