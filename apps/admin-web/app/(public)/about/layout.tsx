import type { Metadata } from 'next'

import { SITE_URL } from '@/lib/site-config'


export const metadata: Metadata = {
  title: 'About OrbitaHR — Built by HR People, for HR People',
  description:
    'Learn how OrbitaHR was founded by HR veterans to eliminate administrative overhead and give HR teams back their time. Our story, mission, and team.',
  keywords: [
    'OrbitaHR about', 'HR software company', 'HRMS startup',
    'HR platform founders', 'HR tech company', 'workforce management company',
  ],
  alternates: { canonical: `${SITE_URL}/about` },
  openGraph: {
    title: 'About OrbitaHR — Our Story, Mission & Team',
    description:
      'Built by HR veterans to eliminate administrative overhead. Meet the team, our values, and why 10,000+ HR teams chose OrbitaHR.',
    url: `${SITE_URL}/about`,
    type: 'website',
    images: [{ url: `${SITE_URL}/og-about.png`, width: 1200, height: 630, alt: 'OrbitaHR — About Us' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'About OrbitaHR — Our Story, Mission & Team',
    description: 'Built by HR veterans. Trusted by 10,000+ HR teams worldwide.',
    images: [`${SITE_URL}/og-about.png`],
  },
}

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: 'About OrbitaHR',
    url: `${SITE_URL}/about`,
    description: 'OrbitaHR was founded by HR veterans to automate workforce administration and free HR teams to focus on people.',
    mainEntity: { '@id': `${SITE_URL}/#organization` },
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      {children}
    </>
  )
}
