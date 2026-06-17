import type { Metadata } from 'next'

import { SITE_URL } from '@/lib/site-config'


export const metadata: Metadata = {
  title: 'Contact OrbitaHR — Sales, Support & Enterprise Enquiries',
  description:
    'Get in touch with the OrbitaHR team for pricing, enterprise plans, implementation support, or security questions. We respond within one business day.',
  keywords: [
    'contact OrbitaHR', 'HR software support', 'HRMS sales inquiry',
    'OrbitaHR pricing', 'HR platform contact', 'enterprise HR software inquiry',
  ],
  alternates: { canonical: `${SITE_URL}/contact` },
  openGraph: {
    title: 'Contact OrbitaHR — We Respond Within 24 Hours',
    description:
      'Reach our sales or support team for pricing, implementation, or security questions. Email, phone, and live chat available.',
    url: `${SITE_URL}/contact`,
    type: 'website',
    images: [{ url: `${SITE_URL}/og-contact.png`, width: 1200, height: 630, alt: 'Contact OrbitaHR' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contact OrbitaHR',
    description: 'Questions about pricing, enterprise plans, or security? We reply within 24 hours.',
    images: [`${SITE_URL}/og-contact.png`],
  },
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    name: 'Contact OrbitaHR',
    url: `${SITE_URL}/contact`,
    description: 'Reach OrbitaHR for sales, support, and enterprise HR platform enquiries.',
    mainEntity: {
      '@type': 'Organization',
      name: 'OrbitaHR',
      telephone: '+1-415-500-2048',
      email: 'hello@orbitahr.app',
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
