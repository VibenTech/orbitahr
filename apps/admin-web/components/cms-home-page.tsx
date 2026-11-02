import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PublishedCmsPage } from '@/lib/cms-public';
import { HOME_SECTION_ORDER } from '@/lib/cms-layout-policy';
import { HomeHero } from '@/components/home-hero';
import { HomeAudienceCards } from '@/components/home-audience-cards';
import { HomepageProductShowcase } from '@/components/homepage-product-showcase';
import { HomeIntegrationsCarousel } from '@/components/home-integrations-carousel';
import { HomeTestimonialsCarousel } from '@/components/home-testimonials-carousel';
import { FaqItem } from '@/components/faq-accordion';

export function CmsHomePage({ page }: { page: PublishedCmsPage }) {
  const sections = page.content.sections;
  const labels = sections.filter(item => item.id === 'home-ui-copy' || item.id.startsWith('home-ui-copy-')).flatMap(item => item.items ?? []);
  const copy = (id: string) => labels.find((item) => item.id === id)?.body ?? '';
  const showcaseUrl = process.env.TENANT_SHOWCASE_URL || (process.env.NODE_ENV === 'production' ? `https://showcase.${process.env.BASE_DOMAIN || 'orbitahr.app'}` : 'http://localhost:3000');

  return <main className="public-home home-reference-layout">
    <HomeHero hero={page.content.hero} copy={Object.fromEntries(labels.map((item) => [item.id, item.body]))} />
    {HOME_SECTION_ORDER.map((id) => {
      const item = sections.find(section => section.id === id);
      if (!item) return null;
      if (item.id === 'audiences') return <HomeAudienceCards
        key={item.id}
        eyebrow={item.eyebrow}
        heading={item.title}
        description={item.body}
        exploreLabel={copy('audienceExploreLabel')}
        exploreSuffix={copy('audienceExploreSuffix')}
        illustrationNote={copy('audienceIllustrationNote')}
        copy={Object.fromEntries(labels.map((label) => [label.id, label.body]))}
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
            copy={Object.fromEntries(labels.map((label) => [label.id, label.body]))}
          />
        </div>
      </section>;
      if (item.id === 'integrations') return item.items?.length ? <HomeIntegrationsCarousel
        key={item.id}
        eyebrow={item.eyebrow}
        heading={item.title}
        description={item.body}
        items={item.items.map((integration) => ({ id: integration.id, name: integration.title, detail: integration.body, logo: integration.imageUrl || null, logoAlt: integration.imageAlt, href: integration.href, short: integration.eyebrow ?? integration.title, comingSoon: integration.id === 'zkteco' }))}
        copy={Object.fromEntries(labels.map((label) => [label.id, label.body]))}
      /> : null;
      if (item.id === 'testimonials') return item.items?.length ? <HomeTestimonialsCarousel
        key={item.id}
        eyebrow={item.eyebrow}
        heading={item.title}
        description={item.body}
        items={item.items.map((testimonial) => ({ id: testimonial.id, name: testimonial.title, role: testimonial.eyebrow ?? '', quote: testimonial.body, portrait: testimonial.imageUrl, href: testimonial.href }))}
        copy={Object.fromEntries(labels.map((label) => [label.id, label.body]))}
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
      return null;
    })}
  </main>;
}
