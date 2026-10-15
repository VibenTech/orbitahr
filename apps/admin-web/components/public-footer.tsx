import Link from "next/link"
import { Github, Instagram, Linkedin } from "lucide-react"
import { OrbitaMark } from "@/components/orbita-mark"
import { SOCIAL_PROFILES } from "@/lib/site-config"

const GROUPS = [
  {
    heading: "Product",
    links: [
      { href: "/products", label: "Platform" },
      { href: "/products/attendance", label: "Attendance" },
      { href: "/products/leave-management", label: "Leave" },
      { href: "/products/payroll", label: "Payroll" },
      { href: "/pricing", label: "Pricing" },
    ],
  },
  {
    heading: "Resources",
    links: [
      { href: "/integrations", label: "Integrations" },
      { href: "/changelog", label: "Product updates" },
      { href: "/blog", label: "Blog" },
      { href: "/security", label: "Security" },
    ],
  },
  {
    heading: "Company",
    links: [
      { href: "/about", label: "About OrbitaHR" },
      { href: "/contact", label: "Contact" },
      { href: "/press", label: "Press" },
    ],
  },
]

const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/cookies", label: "Cookie Policy" },
  { href: "/gdpr", label: "GDPR" },
]

function XMark() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.5 22H2.3l8.2-9.4L.8 2h6.5l5.4 6.7L18.9 2Zm-1.1 18h1.7L6.4 3.9H4.6L17.8 20Z" /></svg>
}

const SOCIAL_LINKS = [
  { label: "X", href: SOCIAL_PROFILES.twitter, Icon: XMark },
  { label: "Instagram", href: SOCIAL_PROFILES.instagram, Icon: Instagram },
  { label: "LinkedIn", href: SOCIAL_PROFILES.linkedin, Icon: Linkedin },
  { label: "GitHub", href: SOCIAL_PROFILES.github, Icon: Github },
]

export default function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-footer-inner">
        <div className="public-footer-card">
          <div className="public-footer-main">
            <div className="public-footer-brand-block">
              <Link href="/" className="public-brand" aria-label="OrbitaHR home">
                <OrbitaMark />
                <span>OrbitaHR</span>
              </Link>
              <p>A connected workspace for employee records, attendance, leave and payroll preparation.</p>
              <nav className="public-footer-socials" aria-label="Follow OrbitaHR">
                {SOCIAL_LINKS.map(({ label, href, Icon }) => (
                  <a key={label} href={href} aria-label={`OrbitaHR on ${label} (opens in a new tab)`} target="_blank" rel="noopener noreferrer">
                    <Icon />
                  </a>
                ))}
              </nav>
            </div>

            <nav className="public-footer-groups" aria-label="Footer">
              {GROUPS.map(({ heading, links }) => (
                <div className="public-footer-group" key={heading}>
                  <h2>{heading}</h2>
                  <ul>
                    {links.map(({ href, label }) => (
                      <li key={label}><Link href={href}>{label}</Link></li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          <div className="public-footer-bottom">
            <p>© {new Date().getFullYear()} OrbitaHR. All rights reserved.</p>
            <nav className="public-footer-legal" aria-label="Legal">
              {LEGAL_LINKS.map(({ href, label }) => <Link key={href} href={href}>{label}</Link>)}
            </nav>
          </div>
        </div>
        <div className="public-footer-wordmark" aria-hidden="true">OrbitaHR</div>
      </div>
    </footer>
  )
}
