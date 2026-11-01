import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PublishedCmsPage } from '@/lib/cms-public';
import type { CmsContentItem } from '@/lib/api';
import { HomeHero } from '@/components/home-hero';
import { HomeAudienceCards } from '@/components/home-audience-cards';
import { HomepageProductShowcase } from '@/components/homepage-product-showcase';
import { HomeIntegrationsCarousel } from '@/components/home-integrations-carousel';
import { HomeTestimonialsCarousel } from '@/components/home-testimonials-carousel';
import { FaqItem } from '@/components/faq-accordion';

type HomeSection = PublishedCmsPage['content']['sections'][number];

export function CmsHomePage({ page }: { page: PublishedCmsPage }) {
  const sections = page.content.sections;
  const labelsSection = sections.find((item) => item.id === 'home-ui-copy');
  const copy = (id: string) => labelsSection?.items?.find((item) => item.id === id)?.body ?? '';
  const showcaseUrl = process.env.TENANT_SHOWCASE_URL || (process.env.NODE_ENV === 'production' ? `https://showcase.${process.env.BASE_DOMAIN || 'orbitahr.app'}` : 'http://localhost:3000');

  return <main className="public-home home-reference-layout">
    <HomeHero hero={page.content.hero} copy={Object.fromEntries((labelsSection?.items ?? []).map((item) => [item.id, item.body]))} />
    {sections.filter((item) => item.id !== 'home-ui-copy').map((item) => {
      if (item.id === 'audiences') return <HomeAudienceCards
        key={item.id}
        eyebrow={item.eyebrow}
        heading={item.title}
        description={item.body}
        exploreLabel={copy('audienceExploreLabel')}
        exploreSuffix={copy('audienceExploreSuffix')}
        illustrationNote={copy('audienceIllustrationNote')}
        copy={Object.fromEntries((labelsSection?.items ?? []).map((label) => [label.id, label.body]))}
        audiences={(item.items ?? []).map((audience) => ({ id: audience.id, label: audience.eyebrow ?? '', title: audience.title, description: audience.body, href: audience.href ?? '', imageUrl: audience.imageUrl, imageAlt: audience.imageAlt }))}
      />;
      if (item.id === 'workflow') return <section key={item.id} className="home-tour-section" id="platform" aria-labelledby="home-tour-heading">
        <div className="container home-tour-grid">
          <div className="home-tour-copy home-section-intro reveal">
            <p className="home-eyebrow">{item.eyebrow}</p>
            <h2 id="home-tour-heading">{item.title}</h2>
            <p>{item.body}</p>
          </div>
          <HomepageProductShowcase
            showcaseUrl={showcaseUrl}
            views={(item.items ?? []).map((view) => ({ id: view.id, label: view.title, short: view.eyebrow ?? '', description: view.body }))}
            copy={Object.fromEntries((labelsSection?.items ?? []).map((label) => [label.id, label.body]))}
          />
        </div>
      </section>;
      if (item.id === 'integrations') return item.items?.length ? <HomeIntegrationsCarousel
        key={item.id}
        eyebrow={item.eyebrow}
        heading={item.title}
        description={item.body}
        items={item.items.map((integration) => ({ name: integration.title, detail: integration.body, logo: integration.imageUrl || null, logoAlt: integration.imageAlt, href: integration.href, short: integration.eyebrow ?? integration.title, comingSoon: integration.eyebrow?.toLowerCase() === 'coming soon' }))}
        copy={Object.fromEntries((labelsSection?.items ?? []).map((label) => [label.id, label.body]))}
      /> : null;
      if (item.id === 'testimonials') return item.items?.length ? <HomeTestimonialsCarousel
        key={item.id}
        eyebrow={item.eyebrow}
        heading={item.title}
        description={item.body}
        items={item.items.map((testimonial) => ({ id: testimonial.id, name: testimonial.title, role: testimonial.eyebrow ?? '', quote: testimonial.body, portrait: testimonial.imageUrl, href: testimonial.href }))}
        copy={Object.fromEntries((labelsSection?.items ?? []).map((label) => [label.id, label.body]))}
      /> : null;
      if (item.id === 'faq') return <section key={item.id} className="home-reference-faq" id="faq">
        <div className="container home-faq-container">
          <header className="home-section-heading home-section-intro reveal"><p className="home-eyebrow">{item.eyebrow}</p><h2>{item.title}</h2><p>{item.body}</p></header>
          <div className="home-faq-list reveal">{(item.items ?? []).map((faq) => <FaqItem key={faq.id} q={faq.title} a={faq.body} />)}</div>
          {(copy('faqContactPrefix') || copy('faqContactHref')) && <p className="home-faq-contact">{copy('faqContactPrefix')} {copy('faqContactHref') && copy('faqContactLabel') && <Link href={copy('faqContactHref')}>{copy('faqContactLabel')} <ArrowRight size={14} /></Link>}</p>}
        </div>
      </section>;
      if (item.id === 'closing-cta') return <section key={item.id} className="home-reference-cta">
        <div className="container home-reference-cta-inner home-section-intro reveal">
          <p className="home-eyebrow">{item.eyebrow}</p>
          <h2>{item.title}</h2>
          <p>{item.body}</p>
          <div className="home-hero-actions">{item.ctaHref && item.ctaLabel && <Link className="home-primary-button" href={item.ctaHref}>{item.ctaLabel} <ArrowRight size={16} /></Link>}{copy('closingSecondaryHref') && copy('closingSecondaryLabel') && <Link className="home-secondary-link" href={copy('closingSecondaryHref')}>{copy('closingSecondaryLabel')} <ArrowRight size={15} /></Link>}</div>
        </div>
      </section>;
      return <FallbackSection key={item.id} section={item} />;
    })}
  </main>;
}

function FallbackSection({ section }: { section: HomeSection }) {
  if (section.kind === 'form-copy') return null;
  return <section id={section.id} className="cms-public-section" data-layout={section.layout ?? 'standard'} data-kind={section.kind ?? 'content'}>
    <div className="cms-public-section-copy">{section.eyebrow && <p className="home-eyebrow">{section.eyebrow}</p>}{section.title && <h2>{section.title}</h2>}{section.body && <p>{section.body}</p>}{section.ctaLabel && section.ctaHref && <Link className="btn-primary" href={section.ctaHref}>{section.ctaLabel}</Link>}</div>
    {section.kind === 'faq' && <div className="cms-public-faq">{(section.items ?? []).map((item: CmsContentItem) => <details key={item.id}><summary>{item.title}</summary><p>{item.body}</p></details>)}</div>}
    {section.kind === 'feature-grid' && <div className="cms-public-card-grid">{(section.items ?? []).map((item: CmsContentItem) => {
      const card = <>{item.imageUrl && <img src={item.imageUrl} alt={item.imageAlt ?? ''} loading="lazy" />}{item.eyebrow && <small>{item.eyebrow}</small>}<strong>{item.title}</strong>{item.body && <p>{item.body}</p>}</>;
      return item.href
        ? <Link className="cms-public-card" key={item.id} href={item.href}>{card}</Link>
        : <article className="cms-public-card" key={item.id}>{card}</article>;
    })}</div>}
    {section.kind === 'stats' && <div className="cms-public-stats">{(section.items ?? []).map((item: CmsContentItem) => <div key={item.id}><strong>{item.body}</strong><span>{item.title}</span></div>)}</div>}
    {section.kind === 'bullet-list' && <ul className="cms-public-bullets">{(section.items ?? []).map((item: CmsContentItem) => <li key={item.id}><strong>{item.title}</strong>{item.body && <span>{item.body}</span>}</li>)}</ul>}
    {section.kind !== 'faq' && section.kind !== 'feature-grid' && section.kind !== 'stats' && section.kind !== 'bullet-list' && section.imageUrl && <img src={section.imageUrl} alt={section.imageAlt} loading="lazy" />}
  </section>;
}
