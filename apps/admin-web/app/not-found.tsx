/**
 * Custom 404 — not-found.tsx
 *
 * GSC Page Indexing impact:
 *  - Returns a REAL HTTP 404 status code (Next.js App Router does this automatically)
 *  - Prevents Googlebot from soft-404 errors that inflate the "Not indexed" report
 *  - noindex metadata prevents crawl budget waste on URL variants
 *  - Helpful internal links guide users AND crawlers back to indexed content
 */
import type { Metadata } from 'next'
import Link from 'next/link'
import { SITE_NAME, SITE_URL } from '@/lib/site-config'

export const metadata: Metadata = {
  title: '404 — Page Not Found',
  description: 'The page you were looking for could not be found. Browse WorkSyncPro HR platform features, pricing, or contact support.',
  robots: { index: false, follow: true },   /* noindex + follow: pass equity to linked pages */
  alternates: { canonical: undefined },      /* no canonical for 404 */
}

const QUICK_LINKS = [
  { href: '/products',  label: 'All HR Features',       desc: 'Browse our full product suite' },
  { href: '/pricing',   label: 'Pricing Plans',          desc: 'Transparent, per-employee pricing' },
  { href: '/demo',      label: 'Book a Demo',            desc: 'See the platform live in 30 min' },
  { href: '/about',     label: 'About WorkSyncPro',      desc: 'Our story, mission, and team' },
  { href: '/contact',   label: 'Contact Support',        desc: 'We reply within one business day' },
]

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--background)',
        padding: '2rem',
        paddingTop: '6rem',
      }}
    >
      <div style={{ maxWidth: '42rem', width: '100%', textAlign: 'center' }}>

        {/* Status code — large but semantic */}
        <p
          aria-hidden="true"
          style={{
            fontSize: 'clamp(5rem, 15vw, 9rem)',
            fontWeight: 800,
            fontFamily: "'DM Serif Display', serif",
            lineHeight: 1,
            marginBottom: '0.5rem',
            background: 'linear-gradient(135deg, var(--primary), var(--primary-hover, var(--primary)))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            opacity: 0.4,
          }}
        >
          404
        </p>

        {/* Primary heading — clear, keyword-light */}
        <h1
          className="font-serif"
          style={{
            fontSize: 'clamp(1.75rem, 4vw, 2.5rem)',
            color: 'var(--text-primary)',
            lineHeight: 1.2,
            marginBottom: '1rem',
          }}
        >
          Page not found
        </h1>

        <p style={{ color: 'var(--text-muted)', lineHeight: 1.75, marginBottom: '2.5rem', fontSize: '1.0625rem' }}>
          The URL you followed may have changed, been removed, or never existed.
          Here are some useful pages to get you back on track:
        </p>

        {/* Quick links — helps users AND crawlers navigate to valid URLs */}
        <nav aria-label="Helpful links" style={{ textAlign: 'left', marginBottom: '2.5rem' }}>
          <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {QUICK_LINKS.map(({ href, label, desc }) => (
              <li key={href}>
                <Link
                  href={href}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.875rem 1.25rem',
                    border: '1px solid var(--border)',
                    borderRadius: '0.75rem',
                    textDecoration: 'none',
                    background: 'var(--surface)',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={e => {
                    const el = e.currentTarget as HTMLElement
                    el.style.borderColor = 'var(--primary)'
                    el.style.background = 'var(--primary-glow)'
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLElement
                    el.style.borderColor = 'var(--border)'
                    el.style.background = 'var(--surface)'
                  }}
                >
                  <div>
                    <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.125rem' }}>
                      {label}
                    </p>
                    <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>{desc}</p>
                  </div>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M3 8h10M9 4l4 4-4 4" stroke="var(--primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Homepage CTA */}
        <Link
          href="/"
          className="btn-primary"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
        >
          Go to {SITE_NAME} home
        </Link>

      </div>
    </main>
  )
}
