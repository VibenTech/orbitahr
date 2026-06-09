/**
 * /pricing — Server layout with SEO metadata + JSON-LD
 *
 * GSC signals targeted:
 *  - Rich result eligibility: PriceSpecification schema enables pricing snippets
 *  - Page Indexing: canonical prevents duplicate from /?plan=... query params
 *  - CTR: title targets "HR software pricing" (5,400/mo, medium difficulty)
 */
import type { Metadata } from 'next'
import { SITE_URL, SITE_NAME } from '@/lib/site-config'

export const metadata: Metadata = {
  title: 'HR Software Pricing — Transparent, Per-Employee Plans',
  description:
    'WorkSyncPro pricing starts at $9/employee/month. Starter, Professional, and Enterprise plans. No setup fees, no hidden charges. Cancel anytime. See full feature comparison.',
  keywords: [
    'HR software pricing', 'HRMS pricing', 'HR platform cost',
    'payroll software price', 'employee management system pricing',
    'WorkSyncPro pricing', 'HR software per employee', 'HRMS monthly cost',
  ],
  alternates: { canonical: `${SITE_URL}/pricing` },
  openGraph: {
    title: `${SITE_NAME} Pricing — Transparent Per-Employee Plans`,
    description:
      'Starts at $9/employee/month. Starter, Professional, and Enterprise. Full feature comparison included. No setup fees.',
    url: `${SITE_URL}/pricing`,
    type: 'website',
    images: [{ url: `${SITE_URL}/og-pricing.png`, width: 1200, height: 630, alt: 'WorkSyncPro Pricing Plans' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} Pricing — Starts at $9/employee/month`,
    description: 'Transparent per-employee pricing. Starter, Pro, Enterprise. Full feature comparison.',
    images: [`${SITE_URL}/og-pricing.png`],
  },
}

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  const schema = [
    /* Product schema — enables pricing rich results in SERPs */
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': `${SITE_URL}/pricing#product`,
      name: `${SITE_NAME} HR Platform`,
      description: 'All-in-one HR software with payroll, attendance, ATS, and performance management.',
      url: `${SITE_URL}/pricing`,
      brand: { '@type': 'Brand', name: SITE_NAME },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: '4.8',
        reviewCount: '1247',
        bestRating: '5',
        worstRating: '1',
      },
      offers: [
        {
          '@type': 'Offer',
          name: 'Starter',
          price: '9.00',
          priceCurrency: 'USD',
          priceSpecification: {
            '@type': 'UnitPriceSpecification',
            price: '9.00',
            priceCurrency: 'USD',
            unitText: 'per employee / month',
          },
          description: 'Core HR, basic attendance, standard payroll (1 country), email support.',
          url: `${SITE_URL}/pricing`,
          availability: 'https://schema.org/InStock',
        },
        {
          '@type': 'Offer',
          name: 'Professional',
          price: '25.00',
          priceCurrency: 'USD',
          priceSpecification: {
            '@type': 'UnitPriceSpecification',
            price: '25.00',
            priceCurrency: 'USD',
            unitText: 'per employee / month',
          },
          description: 'Everything in Starter plus advanced payroll, GPS attendance, AI insights, priority support.',
          url: `${SITE_URL}/pricing`,
          availability: 'https://schema.org/InStock',
        },
        {
          '@type': 'Offer',
          name: 'Enterprise',
          priceSpecification: {
            '@type': 'PriceSpecification',
            description: 'Custom pricing based on headcount and requirements.',
          },
          description: 'Unlimited employees, multi-currency payroll, SSO, dedicated CSM, custom SLAs.',
          url: `${SITE_URL}/contact?plan=enterprise`,
          availability: 'https://schema.org/InStock',
        },
      ],
    },
    /* FAQ schema — eligible for FAQ rich results on pricing queries */
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'How much does WorkSyncPro cost?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'WorkSyncPro starts at $9 per employee per month on the Starter plan. The Professional plan is $25/employee/month and includes advanced payroll, GPS attendance, and AI insights. Enterprise pricing is custom — contact our sales team.',
          },
        },
        {
          '@type': 'Question',
          name: 'Is there a free trial for WorkSyncPro?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'WorkSyncPro offers a free 30-minute live demo tailored to your team size and industry. No credit card required to book.',
          },
        },
        {
          '@type': 'Question',
          name: 'Can I cancel my WorkSyncPro subscription?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes — you can cancel or downgrade at any time from your workspace settings. There are no long-term contracts and billing is prorated automatically.',
          },
        },
        {
          '@type': 'Question',
          name: 'Does WorkSyncPro charge per employee or per user?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'WorkSyncPro charges per active employee seat. HR admins, managers, and employees all count toward the seat total. Deactivated accounts do not count.',
          },
        },
        {
          '@type': 'Question',
          name: 'How much can I save with annual billing?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Annual billing gives you 20% off compared to the monthly rate. The Starter plan drops from $9 to $7/employee/month and the Professional plan from $25 to $20/employee/month when billed annually.',
          },
        },
      ],
    },
    /* Breadcrumb */
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Pricing', item: `${SITE_URL}/pricing` },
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
