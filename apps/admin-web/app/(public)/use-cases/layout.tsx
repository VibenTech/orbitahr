import type { Metadata } from 'next'
import { SITE_URL, SITE_NAME } from '@/lib/site-config'

export const metadata: Metadata = {
  title: 'HR Software Use Cases — WorkSyncPro for Every Industry',
  description:
    'See how WorkSyncPro solves HR challenges for startups, SMBs, agencies, retail, healthcare, and enterprise teams. Real-world use cases and ROI metrics.',
  keywords: [
    'HR software use cases', 'HRMS for startups', 'HR platform for SMB',
    'HR software for healthcare', 'HR software for retail', 'enterprise HR use cases',
    'workforce management examples', 'payroll software use cases',
  ],
  alternates: { canonical: `${SITE_URL}/use-cases` },
  openGraph: {
    title: `HR Software Use Cases | ${SITE_NAME}`,
    description: 'WorkSyncPro for startups, SMBs, agencies, retail, healthcare, and enterprise. Real ROI metrics.',
    url: `${SITE_URL}/use-cases`,
    type: 'website',
    images: [{ url: `${SITE_URL}/og-use-cases.png`, width: 1200, height: 630, alt: 'WorkSyncPro Use Cases' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `HR Software Use Cases | ${SITE_NAME}`,
    description: 'See how WorkSyncPro solves HR challenges across industries.',
    images: [`${SITE_URL}/og-use-cases.png`],
  },
}

export default function UseCasesLayout({ children }: { children: React.ReactNode }) {
  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${SITE_URL}/use-cases`,
      name: 'WorkSyncPro HR Software Use Cases',
      url: `${SITE_URL}/use-cases`,
      description: 'Real-world HR platform use cases across industries including startups, healthcare, retail, and enterprise.',
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      inLanguage: 'en-US',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Use Cases', item: `${SITE_URL}/use-cases` },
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
