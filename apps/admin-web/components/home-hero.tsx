"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ArrowRight, BarChart3, BriefcaseBusiness, CalendarDays, Check,
  Clock3, FileText, Pause, Play, ShieldCheck, Users, WalletCards,
} from "lucide-react"
import styles from "./home-hero.module.css"
import type { CmsContent } from '@/lib/api'

const moduleLayout = [
  { id: "Employees", icon: Users, desktop: [265, 180], mobile: [24, 90] },
  { id: "Recruitment", icon: BriefcaseBusiness, desktop: [1175, 180], mobile: [366, 90] },
  { id: "Attendance", icon: Clock3, desktop: [100, 390], mobile: [20, 345] },
  { id: "Payroll", icon: WalletCards, desktop: [1340, 390], mobile: [370, 345] },
  { id: "Leave", icon: CalendarDays, desktop: [385, 490] },
  { id: "Performance", icon: BarChart3, desktop: [1055, 490] },
  { id: "Documents", icon: FileText, desktop: [144, 620] },
  { id: "Security", icon: ShieldCheck, desktop: [1296, 620] },
] as const

type OrbitModule = { id: string; label: string; href: string; icon: typeof Users; desktop: readonly [number, number]; mobile?: readonly [number, number] }

function OrbitBadge({ label, href, icon: Icon, x, y, exploreLabel, mobile = false }: { label: string; href: string; icon: typeof Users; x: number; y: number; exploreLabel: string; mobile?: boolean }) {
  const size = mobile ? 23 : 26
  return (
    <Link href={href} className={styles.planet} aria-label={`${exploreLabel} ${label}`}>
      <circle cx={x} cy={y} r={mobile ? 22 : 31} className={styles.planetDisk} />
      <Icon x={x - size / 2} y={y - size / 2} width={size} height={size} strokeWidth={1.8} aria-hidden="true" />
    </Link>
  )
}

function OrbitArtwork({ modules, ariaLabel, exploreLabel, mobile = false }: { modules: OrbitModule[]; ariaLabel: string; exploreLabel: string; mobile?: boolean }) {
  const cx = mobile ? 195 : 720
  const cy = mobile ? 345 : 390
  const radii = mobile ? [175, 307, 390] : [350, 500, 620, 750]
  return (
    <svg className={mobile ? styles.mobileOrbit : styles.desktopOrbit} viewBox={mobile ? "0 0 390 680" : "0 0 1440 760"} preserveAspectRatio="xMidYMid meet" aria-label={ariaLabel}>
      <g aria-hidden="true">
        {radii.map((r) => <circle key={r} cx={cx} cy={cy} r={r} className={styles.orbitLine} />)}
        {radii.slice(0, mobile ? 2 : 3).map((r, i) => <circle key={r} cx={cx} cy={cy} r={r} pathLength={100} strokeDasharray="3 97" className={`${styles.orbitAccent} ${i === 1 ? styles.accentReverse : ""}`} />)}
      </g>
      {modules.filter((module) => !mobile || "mobile" in module).map(({ id, label, href, icon, desktop, ...rest }) => {
        const position = mobile && "mobile" in rest ? rest.mobile! : desktop
        const [x, y] = position
        return <OrbitBadge key={id} label={label} href={href} icon={icon} x={x} y={y} exploreLabel={exploreLabel} mobile={mobile} />
      })}
    </svg>
  )
}

export function HomeHero({ hero, copy = {} }: { hero?: CmsContent['hero']; copy?: Record<string, string> }) {
  const [activityPlaying, setActivityPlaying] = useState(true)
  const modules = moduleLayout.flatMap((item) => {
    const label = copy[`orbit${item.id}Label`]
    const href = copy[`orbit${item.id}Href`]
    return label && href ? [{ ...item, label, href }] : []
  })

  return (
    <section
      className={styles.hero}
      data-layout={hero?.layout ?? 'centered'}
      data-alignment={hero?.alignment ?? 'center'}
      data-tone={hero?.tone ?? 'default'}
      data-size={hero?.size ?? 'standard'}
      data-has-image={hero?.imageUrl ? 'true' : 'false'}
      aria-labelledby="home-title"
    >
      <OrbitArtwork modules={modules} ariaLabel={copy.orbitArtworkLabel} exploreLabel={copy.orbitExplorePrefix} />
      <OrbitArtwork modules={modules} ariaLabel={copy.orbitArtworkLabel} exploreLabel={copy.orbitExplorePrefix} mobile />
      <div className={styles.content}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>{hero?.eyebrow || copy.heroEyebrow}</p>
          <h1 id="home-title" style={{ whiteSpace: "pre-line" }}>{hero?.heading ?? ''}</h1>
          <p className={styles.description}>{hero?.description ?? ''}</p>
          <div className={styles.actions}>
            {hero?.primaryCtaLabel && hero.primaryCtaHref && <Link href={hero.primaryCtaHref} className={styles.primary}>{hero.primaryCtaLabel} <ArrowRight size={17} aria-hidden="true" /></Link>}
            {hero?.secondaryCtaLabel && hero.secondaryCtaHref && <Link href={hero.secondaryCtaHref} className={styles.secondary}>{hero.secondaryCtaLabel} <ArrowRight size={17} aria-hidden="true" /></Link>}
          </div>
          <div className={`${styles.activity} ${activityPlaying ? "" : styles.activityPaused}`} aria-label={copy.activityAriaLabel}>
            <div className={`${styles.activityCard} ${styles.cardFront}`}><span className={styles.cardIcon}><CalendarDays size={19} /></span><span><strong>{copy.activityOneTitle}</strong><small>{copy.activityOneMeta}</small></span><span className={styles.cardCheck}><Check size={15} /></span></div>
            <div className={`${styles.activityCard} ${styles.cardMiddle}`}><span className={styles.cardIcon}><Clock3 size={18} /></span><span><strong>{copy.activityTwoTitle}</strong><small>{copy.activityTwoMeta}</small></span></div>
            <div className={`${styles.activityCard} ${styles.cardBack}`}><span className={styles.cardIcon}><WalletCards size={18} /></span><span><strong>{copy.activityThreeTitle}</strong><small>{copy.activityThreeMeta}</small></span></div>
            <button className={styles.activityControl} type="button" onClick={() => setActivityPlaying((playing) => !playing)} aria-label={activityPlaying ? copy.pauseActivityLabel : copy.playActivityLabel}>
              {activityPlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            </button>
          </div>
        </div>
        {hero?.imageUrl && <div className={styles.heroMedia}><img src={hero.imageUrl} alt={hero.imageAlt ?? ''} /></div>}
      </div>
      <div className={styles.featureStrip} aria-label={copy.featureStripAriaLabel}>
        <span>{copy.featureStripHeading}</span>
        <div><Users size={18} aria-hidden="true" /> {copy.featurePeopleLabel}</div>
        <div><Clock3 size={18} aria-hidden="true" /> {copy.featureTimeLabel}</div>
        <div><WalletCards size={18} aria-hidden="true" /> {copy.featurePayrollLabel}</div>
        <div><BarChart3 size={18} aria-hidden="true" /> {copy.featureInsightsLabel}</div>
      </div>
    </section>
  )
}
