import Link from "next/link"
import { Github, Instagram, Linkedin, Link2 } from "lucide-react"
import { FooterWordmark } from "@/components/footer-wordmark"
import { DEFAULT_SITE_FOOTER, type CmsFooter } from "@/lib/site-chrome"

function XMark() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.3l8.2-9.4L.8 2h6.5l5.4 6.7L18.9 2Zm-1.1 18h1.7L6.4 3.9H4.6L17.8 20Z" /></svg>
}

const SOCIAL_ICONS: Record<string, React.ElementType> = { X: XMark, Instagram, Linkedin, Github }

export default function PublicFooter({ siteFooter }: { siteFooter?: CmsFooter }) {
  const footer = siteFooter ? { ...DEFAULT_SITE_FOOTER, ...siteFooter } : null
  if (!footer) return null
  return (
    <footer className="public-footer">
      <div className="public-footer-inner">
        <div className="public-footer-card">
          <div className="public-footer-main">
            <div className="public-footer-brand-block">
              <p>{footer.description}</p>
            </div>

            <nav className="public-footer-groups" aria-label={footer.navigationLabel}>
              {footer.groups.map(({ heading, links }) => (
                <div className="public-footer-group" key={heading}>
                  <h2>{heading}</h2>
                  <ul>{links.map(({ href, label }) => <li key={`${href}-${label}`}><Link href={href}>{label}</Link></li>)}</ul>
                </div>
              ))}
            </nav>
            <div className="public-footer-follow">
              <h2>{footer.socialHeading}</h2>
              <nav className="public-footer-socials" aria-label={footer.socialNavigationLabel}>
                {footer.socialLinks.map(({ label, href, icon }) => {
                  const Icon = SOCIAL_ICONS[icon] ?? Link2
                  return (
                  <a key={label} href={href} aria-label={`${label} ${footer.socialExternalLinkSuffix}`} target="_blank" rel="noopener noreferrer">
                    <Icon />
                  </a>
                )})}
              </nav>
            </div>

          </div>

          <FooterWordmark />
          <div className="public-footer-bottom">
            <p>© {new Date().getFullYear()} OrbitaHR. {footer.copyrightText}</p>
            <nav className="public-footer-legal" aria-label={footer.legalNavigationLabel}>
              {footer.legalLinks.map(({ href, label }) => <Link key={href} href={href}>{label}</Link>)}
            </nav>
          </div>
        </div>
      </div>
    </footer>
  )
}
