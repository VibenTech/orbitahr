import Link from 'next/link';
import type { PublishedCmsPage } from '@/lib/cms-public';
import { PricingCalculator } from '@/components/pricing-calculator';
import { SITE_NAME, SITE_URL } from '@/lib/site-config';

export function CmsPublicPage({ page }: { page: PublishedCmsPage }) {
  const hero = page.content.hero;
  const primaryLabel = hero.primaryCtaLabel ?? '';
  const primaryHref = hero.primaryCtaHref ?? '';
  const secondaryLabel = hero.secondaryCtaLabel ?? '';
  const secondaryHref = hero.secondaryCtaHref ?? '';
  const pricingCopy = page.content.sections.find((section) => section.id === 'pricing-ui-copy');
  const copy = (key: string) => pricingCopy?.items?.find((item) => item.id === key)?.body ?? '';
  const pricingLabels = Object.fromEntries((pricingCopy?.items ?? []).map((item) => [item.id, item.body]));
  const calculatorPlans = (page.content.pricing?.plans ?? []).map((plan) => ({
    name: plan.name, tag: plan.tag, perMo: plan.monthlyPrice, perAnnualMo: plan.annualMonthlyPrice,
    maxSeats: plan.maxSeats, currency: plan.currency, billingBasis: plan.billingBasis,
    features: plan.features, cta: plan.cta, href: plan.href, featured: plan.featured,
  }));
  const canonicalUrl = page.seo.canonicalUrl || `${SITE_URL}${page.route}`;
  const pageDescription = page.seo.description || hero.description;
  const structuredData: Record<string, unknown>[] = [];
  if (page.route === '/pricing' && calculatorPlans.length > 0) {
    structuredData.push({
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': `${canonicalUrl}#product`,
      name: page.title || `${SITE_NAME} HR Platform`,
      description: pageDescription,
      url: canonicalUrl,
      brand: { '@type': 'Brand', name: SITE_NAME },
      offers: calculatorPlans.map((plan) => ({
        '@type': 'Offer',
        name: plan.name,
        ...(plan.perMo === null
          ? { priceSpecification: { '@type': 'PriceSpecification', description: plan.tag } }
          : {
              price: plan.perMo.toFixed(2),
              priceCurrency: plan.currency,
              priceSpecification: {
                '@type': 'UnitPriceSpecification',
                price: plan.perMo.toFixed(2),
                priceCurrency: plan.currency,
                unitText: plan.billingBasis === 'PER_EMPLOYEE' ? copy('pricePerEmployeeUnit') : copy('pricePerMonthUnit'),
              },
            }),
        description: plan.features.join(', '),
        url: plan.href.startsWith('/') ? `${SITE_URL}${plan.href}` : canonicalUrl,
        availability: 'https://schema.org/InStock',
      })),
    });
  }
  if (page.route === '/about') {
    structuredData.push({
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: page.title,
      url: canonicalUrl,
      description: pageDescription,
      mainEntity: { '@id': `${SITE_URL}/#organization` },
    });
  }
  if (page.route === '/use-cases') {
    structuredData.push({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': canonicalUrl,
      name: page.title,
      url: canonicalUrl,
      description: pageDescription,
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      inLanguage: 'en-US',
    });
  }
  return (
    <>
    {structuredData.map((schema, index) => <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />)}
    <main className="cms-public-page">
      <section className="cms-public-hero" data-layout={hero.layout ?? 'centered'} data-alignment={hero.alignment ?? 'center'} data-tone={hero.tone ?? 'default'} data-size={hero.size ?? 'standard'}>
        <div className="container cms-public-hero-inner">
          <div className="cms-public-hero-copy">
            {(hero.eyebrow || page.title) && <span className="section-badge">{hero.eyebrow || page.title}</span>}
            <h1 className="font-serif">{hero.heading}</h1>
            {hero.description && <p>{hero.description}</p>}
            {(primaryLabel || secondaryLabel) && <div className="cms-public-hero-actions">
              {primaryLabel && primaryHref && <Link className="btn-primary" href={primaryHref}>{primaryLabel}</Link>}
              {secondaryLabel && secondaryHref && <Link className="btn-secondary" href={secondaryHref}>{secondaryLabel}</Link>}
            </div>}
          </div>
          {hero.imageUrl && <div className="cms-public-hero-media"><img src={hero.imageUrl} alt={hero.imageAlt ?? ''} /></div>}
        </div>
      </section>
      {page.content.pricing && <>
        <PricingCalculator plans={calculatorPlans} copy={pricingLabels} />
        <section className="cms-public-pricing container" aria-label={copy('comparisonRegionLabel')}>
        {page.content.pricing.comparisonGroups?.map((group) => <section className="cms-public-section" key={group.id}><h2>{group.category}</h2><ul>{group.features.map((feature) => <li key={feature.id}><strong>{feature.name}</strong>{Object.entries(feature.values).map(([plan, value]) => <span key={plan}> · {plan}: {String(value)}</span>)}</li>)}</ul></section>)}
        {!!page.content.pricing.faqs?.length && <section className="cms-public-section"><h2>{copy('faqHeading')}</h2>{page.content.pricing.faqs.map((faq) => <details key={faq.id}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</section>}
        </section>
      </>}
      <div className="cms-public-sections container">
        {page.content.sections.filter((section) => section.kind !== 'form-copy').map((section, index) => <section id={section.id} className="cms-public-section" data-layout={section.layout ?? 'standard'} data-kind={section.kind ?? 'content'} key={section.id || index}>
          <div className="cms-public-section-copy">
            {section.eyebrow && <p className="home-eyebrow">{section.eyebrow}</p>}
            {section.title && <h2>{section.title}</h2>}
            {section.body && <p>{section.body}</p>}
            {section.ctaLabel && section.ctaHref && <Link className="btn-primary" href={section.ctaHref}>{section.ctaLabel}</Link>}
          </div>
          {section.kind === 'feature-grid' && <div className="cms-public-card-grid">{(section.items ?? []).map((item) => {
            const card = <><span>{item.imageUrl && <img src={item.imageUrl} alt={item.imageAlt ?? ''} loading="lazy" />}</span>{item.eyebrow && <small>{item.eyebrow}</small>}<strong>{item.title}</strong><p>{item.body}</p></>;
            return item.href ? <Link key={item.id} href={item.href} className="cms-public-card">{card}</Link> : <article key={item.id} className="cms-public-card">{card}</article>;
          })}</div>}
          {section.kind === 'stats' && <div className="cms-public-stats">{(section.items ?? []).map((item) => <div key={item.id}><strong>{item.body}</strong><span>{item.title}</span></div>)}</div>}
          {section.kind === 'faq' && <div className="cms-public-faq">{(section.items ?? []).map((item) => <details key={item.id}><summary>{item.title}</summary><p>{item.body}</p></details>)}</div>}
          {section.kind === 'bullet-list' && <ul className="cms-public-bullets">{(section.items ?? []).map((item) => <li key={item.id}><strong>{item.title}</strong>{item.body && <span>{item.body}</span>}</li>)}</ul>}
          {section.kind !== 'feature-grid' && section.kind !== 'stats' && section.kind !== 'faq' && section.imageUrl && <img src={section.imageUrl} alt={section.imageAlt} loading="lazy" />}
        </section>)}
      </div>
    </main>
    </>
  );
}
