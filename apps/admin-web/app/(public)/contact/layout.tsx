import type { Metadata } from 'next'

import { SITE_URL } from '@/lib/site-config'


export const metadata: Metadata = {
  title: 'Contact WorkSyncPro — Sales, Support & Enterprise Enquiries',
  description:
    'Get in touch with the WorkSyncPro team for pricing, enterprise plans, implementation support, or security questions. We respond within one business day.',
  keywords: [
    'contact WorkSyncPro', 'HR software support', 'HRMS sales inquiry',
    'WorkSyncPro pricing', 'HR platform contact', 'enterprise HR software inquiry',
  ],
  alternates: { canonical: `${SITE_URL}/contact` },
  openGraph: {
    title: 'Contact WorkSyncPro — We Respond Within 24 Hours',
    description:
      'Reach our sales or support team for pricing, implementation, or security questions. Email, phone, and live chat available.',
    url: `${SITE_URL}/contact`,
    type: 'website',
    images: [{ url: `${SITE_URL}/og-contact.png`, width: 1200, height: 630, alt: 'Contact WorkSyncPro' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contact WorkSyncPro',
    description: 'Questions about pricing, enterprise plans, or security? We reply within 24 hours.',
    images: [`${SITE_URL}/og-contact.png`],
  },
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    name: 'Contact WorkSyncPro',
    url: `${SITE_URL}/contact`,
    description: 'Reach WorkSyncPro for sales, support, and enterprise HR platform enquiries.',
    mainEntity: {
      '@type': 'Organization',
      name: 'WorkSyncPro',
      telephone: '+1-415-500-2048',
      email: 'hello@worksyncpro.com',
      address: {
        '@type': 'PostalAddress',
        streetAddress: '340 Pine Street',
        addressLocality: 'San Francisco',
        addressRegion: 'CA',
        postalCode: '94104',
        addressCountry: 'US',
      },
    },
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      {children}
    </>
  )
}
