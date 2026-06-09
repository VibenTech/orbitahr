import type { Metadata } from 'next'
import { SITE_URL, SITE_NAME } from '@/lib/site-config'

export const metadata: Metadata = {
  title: 'Careers at WorkSyncPro — Join the HR Tech Revolution',
  description:
    'Explore open roles at WorkSyncPro. We\'re hiring engineers, product designers, customer success managers, and HR specialists. Remote-friendly, equity-included.',
  keywords: [
    'WorkSyncPro careers', 'HR tech jobs', 'SaaS startup jobs',
    'remote HR software jobs', 'product engineer HR startup', 'WorkSyncPro hiring',
  ],
  alternates: { canonical: `${SITE_URL}/careers` },
  openGraph: {
    title: `Careers at ${SITE_NAME} — Join the HR Tech Revolution`,
    description: 'Hiring engineers, designers, and HR specialists. Remote-friendly, equity-included.',
    url: `${SITE_URL}/careers`,
    type: 'website',
    images: [{ url: `${SITE_URL}/og-careers.png`, width: 1200, height: 630, alt: 'Careers at WorkSyncPro' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `Careers at ${SITE_NAME}`,
    description: 'Join the team building the HR platform for modern companies. Remote-friendly, equity included.',
    images: [`${SITE_URL}/og-careers.png`],
  },
}

export default function CareersLayout({ children }: { children: React.ReactNode }) {
  const schema = [
    /* JobPosting ListItem — makes individual job postings GSC-eligible for job rich results */
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${SITE_URL}/careers`,
      name: 'WorkSyncPro Careers',
      url: `${SITE_URL}/careers`,
      description: 'Open roles at WorkSyncPro — engineering, product, customer success, and HR specialists.',
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      inLanguage: 'en-US',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Careers', item: `${SITE_URL}/careers` },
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
