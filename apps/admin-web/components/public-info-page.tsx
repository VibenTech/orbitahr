import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"

export interface InfoPageSection {
  title: string
  body?: string
  items?: string[]
  link?: { href: string; label: string; external?: boolean }
}

interface Props {
  actionHeading?: string
  actionDescription?: string
  eyebrow: string
  title: string
  description: string
  sections: InfoPageSection[]
  action?: { href: string; label: string }
  updatedPrefix?: string
  updated?: string
}

export function PublicInfoPage({ eyebrow, title, description, sections, action, updated, actionHeading = "Need more information?", actionDescription = "Our team can help with questions about OrbitaHR and your organization’s needs.", updatedPrefix = "Last updated:" }: Props) {
  return (
    <main className="public-info-page">
      <header className="public-info-hero">
        <div className="public-info-container">
          <p className="public-info-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="public-info-description">{description}</p>
          {updated && <p className="public-info-updated">{updatedPrefix} {updated}</p>}
        </div>
      </header>

      <div className="public-info-container public-info-content">
        {sections.map((section) => (
          <section className="public-info-section" key={section.title}>
            <h2>{section.title}</h2>
            {section.body && <p>{section.body}</p>}
            {section.items && (
              <ul>
                {section.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
            {section.link && (
              section.link.external ? (
                <a className="public-info-inline-link" href={section.link.href} target="_blank" rel="noreferrer">
                  {section.link.label} <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              ) : (
                <Link className="public-info-inline-link" href={section.link.href}>
                  {section.link.label} <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )
            )}
          </section>
        ))}

        {action && (
          <div className="public-info-action">
            <div>
              <h2>{actionHeading}</h2>
              <p>{actionDescription}</p>
            </div>
            <Link href={action.href} className="public-info-button">{action.label}<ArrowRight size={16} /></Link>
          </div>
        )}
      </div>
    </main>
  )
}
