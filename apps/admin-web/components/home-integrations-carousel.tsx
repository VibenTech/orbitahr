"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { ArrowLeft, ArrowRight, ScanFace } from "lucide-react"

type Integration = { name: string; detail: string; logo: string | null; logoAlt?: string; href?: string; short: string; comingSoon?: boolean }

export function HomeIntegrationsCarousel({ items: cmsItems, eyebrow, heading, description, copy = {} }: { items?: Integration[]; eyebrow?: string; heading?: string; description?: string; copy?: Record<string, string> }) {
  const integrations = cmsItems ?? []
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const move = useCallback((step: number) => { if (integrations.length) setActive((current) => (current + step + integrations.length) % integrations.length) }, [integrations.length])

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = window.setInterval(() => move(1), 4800)
    return () => window.clearInterval(timer)
  }, [move, paused])

  return (
    <section className="home-integrations-showcase" aria-labelledby="home-integrations-heading">
      <div className="container">
        <div className="home-integrations-panel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false) }}>
          <header className="home-reference-heading home-section-intro reveal">
            <p className="home-eyebrow">{eyebrow ?? ''}</p>
            <h2 id="home-integrations-heading">{heading}</h2>
            <p>{description}</p>
          </header>
          <div className="home-integration-arc" aria-roledescription="carousel" aria-label={copy.integrationsCarouselLabel}>
            {integrations.map(({ name, logo, logoAlt, short, comingSoon }, index) => {
              const distance = (index - active + integrations.length) % integrations.length
              const position = distance === 0 ? "center" : distance === 1 ? "right" : "left"
              return <button type="button" className={`home-integration-tile home-integration-tile-${position}`} key={name} onClick={() => setActive(index)} aria-pressed={index === active} aria-label={`${copy.showIntegrationPrefix} ${name}${comingSoon ? `, ${copy.comingSoonLabel}` : ""}`}>
                <span className={`home-integration-logo${logo ? " home-integration-brand-logo" : " home-integration-device-logo"}${name === "ZKTeco" ? " home-integration-zkteco-logo" : ""}`}>{logo ? <Image src={logo} alt={logoAlt ?? ''} width={name === "ZKTeco" ? 142 : 52} height={name === "ZKTeco" ? 33 : 52} /> : <ScanFace size={25} strokeWidth={1.7} aria-hidden="true" />}</span>{name !== "ZKTeco" && <strong>{short}</strong>}
              </button>
            })}
          </div>
          {integrations[active] && <div className="home-integration-caption" aria-live="polite" aria-atomic="true" key={integrations[active].name}>
            {integrations[active].href ? <Link href={integrations[active].href}>{integrations[active].name}</Link> : <span>{integrations[active].name}</span>}<p>{integrations[active].detail}</p>
          </div>}
          <div className="home-carousel-controls">
            <button type="button" onClick={() => move(-1)} aria-label={copy.previousIntegrationLabel}><ArrowLeft size={17} /></button>
            <span>{String(active + 1).padStart(2, "0")} <i /> {String(integrations.length).padStart(2, "0")}</span>
            <button type="button" onClick={() => move(1)} aria-label={copy.nextIntegrationLabel}><ArrowRight size={17} /></button>
          </div>
          <p className="home-integration-footnote">{copy.integrationsFootnote}</p>
        </div>
      </div>
    </section>
  )
}
