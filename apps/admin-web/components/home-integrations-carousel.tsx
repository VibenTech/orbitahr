"use client"

import { useCallback, useEffect, useState } from "react"
import Image from "next/image"
import { ArrowLeft, ArrowRight, ScanFace } from "lucide-react"

type Integration = { name: string; detail: string; logo: string | null; short: string; comingSoon?: boolean }

const integrations: Integration[] = [
  { name: "Google Calendar", detail: "Coordinate interviews and calendar events.", logo: "/images/integrations/google-calendar.webp", short: "Google" },
  { name: "Microsoft Outlook Calendar", detail: "Bring scheduling workflows into Outlook.", logo: "/images/integrations/microsoft-outlook.svg", short: "Outlook" },
  { name: "Attendance devices", detail: "Sync supported device records with attendance workflows.", logo: null, short: "Devices" },
  { name: "ZKTeco", detail: "A dedicated ZKTeco attendance-device connection is coming soon.", logo: "/images/integrations/zkteco.svg", short: "ZKTeco", comingSoon: true },
]

export function HomeIntegrationsCarousel() {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const move = useCallback((step: number) => setActive((current) => (current + step + integrations.length) % integrations.length), [])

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
            <p className="home-eyebrow">Connected workflows</p>
            <h2 id="home-integrations-heading">Work with the tools you already use.</h2>
            <p>Explore calendar connections, attendance devices, and what&apos;s coming next.</p>
          </header>
          <div className="home-integration-arc" aria-roledescription="carousel" aria-label="Integrations and planned connections">
            {integrations.map(({ name, logo, short, comingSoon }, index) => {
              const distance = (index - active + integrations.length) % integrations.length
              const position = distance === 0 ? "center" : distance === 1 ? "right" : "left"
              return <button type="button" className={`home-integration-tile home-integration-tile-${position}`} key={name} onClick={() => setActive(index)} aria-pressed={index === active} aria-label={`Show ${name}${comingSoon ? ", coming soon" : ""}`}>
                <span className={`home-integration-logo${logo ? " home-integration-brand-logo" : " home-integration-device-logo"}${name === "ZKTeco" ? " home-integration-zkteco-logo" : ""}`}>{logo ? <Image src={logo} alt="" width={name === "ZKTeco" ? 142 : 52} height={name === "ZKTeco" ? 33 : 52} /> : <ScanFace size={25} strokeWidth={1.7} aria-hidden="true" />}</span>{name !== "ZKTeco" && <strong>{short}</strong>}
              </button>
            })}
          </div>
          <div className="home-integration-caption" aria-live="polite" aria-atomic="true" key={integrations[active].name}>
            <span>{integrations[active].name}</span><p>{integrations[active].detail}</p>
          </div>
          <div className="home-carousel-controls">
            <button type="button" onClick={() => move(-1)} aria-label="Previous integration"><ArrowLeft size={17} /></button>
            <span>{String(active + 1).padStart(2, "0")} <i /> {String(integrations.length).padStart(2, "0")}</span>
            <button type="button" onClick={() => move(1)} aria-label="Next integration"><ArrowRight size={17} /></button>
          </div>
          <p className="home-integration-footnote">Availability depends on your OrbitaHR workspace and configuration.</p>
        </div>
      </div>
    </section>
  )
}
