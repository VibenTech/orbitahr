"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ArrowRight, BarChart3, BriefcaseBusiness, CalendarDays, Check,
  Clock3, FileText, Pause, Play, ShieldCheck, Users, WalletCards,
} from "lucide-react"
import styles from "./home-hero.module.css"

const modules = [
  { label: "Employees", href: "/products/employee-directory", icon: Users, desktop: [265, 180], mobile: [24, 90] },
  { label: "Recruitment", href: "/products/job-postings", icon: BriefcaseBusiness, desktop: [1175, 180], mobile: [366, 90] },
  { label: "Attendance", href: "/products/attendance", icon: Clock3, desktop: [100, 390], mobile: [20, 345] },
  { label: "Payroll", href: "/products/payroll", icon: WalletCards, desktop: [1340, 390], mobile: [370, 345] },
  { label: "Leave", href: "/products/leave-management", icon: CalendarDays, desktop: [385, 490] },
  { label: "Performance", href: "/products/performance-reviews", icon: BarChart3, desktop: [1055, 490] },
  { label: "Documents", href: "/products/document-vault", icon: FileText, desktop: [144, 620] },
  { label: "Security", href: "/security", icon: ShieldCheck, desktop: [1296, 620] },
] as const

function OrbitBadge({ label, href, icon: Icon, x, y, mobile = false }: { label: string; href: string; icon: typeof Users; x: number; y: number; mobile?: boolean }) {
  const size = mobile ? 23 : 26
  return (
    <Link href={href} className={styles.planet} aria-label={`Explore ${label}`}>
      <circle cx={x} cy={y} r={mobile ? 22 : 31} className={styles.planetDisk} />
      <Icon x={x - size / 2} y={y - size / 2} width={size} height={size} strokeWidth={1.8} aria-hidden="true" />
    </Link>
  )
}

function OrbitArtwork({ mobile = false }: { mobile?: boolean }) {
  const cx = mobile ? 195 : 720
  const cy = mobile ? 345 : 390
  const radii = mobile ? [175, 307, 390] : [350, 500, 620, 750]
  return (
    <svg className={mobile ? styles.mobileOrbit : styles.desktopOrbit} viewBox={mobile ? "0 0 390 680" : "0 0 1440 760"} preserveAspectRatio="xMidYMid meet" aria-label="OrbitaHR product areas arranged along orbital paths">
      <g aria-hidden="true">
        {radii.map((r) => <circle key={r} cx={cx} cy={cy} r={r} className={styles.orbitLine} />)}
        {radii.slice(0, mobile ? 2 : 3).map((r, i) => <circle key={r} cx={cx} cy={cy} r={r} pathLength={100} strokeDasharray="3 97" className={`${styles.orbitAccent} ${i === 1 ? styles.accentReverse : ""}`} />)}
      </g>
      {modules.filter((module) => !mobile || "mobile" in module).map(({ label, href, icon, desktop, ...rest }) => {
        const [x, y] = mobile && "mobile" in rest ? rest.mobile : desktop
        return <OrbitBadge key={label} label={label} href={href} icon={icon} x={x} y={y} mobile={mobile} />
      })}
    </svg>
  )
}

export function HomeHero() {
  const [activityPlaying, setActivityPlaying] = useState(true)

  return (
    <section className={styles.hero} aria-labelledby="home-title">
      <OrbitArtwork />
      <OrbitArtwork mobile />
      <div className={styles.content}>
        <p className={styles.eyebrow}>ONE WORKSPACE FOR EVERY PART OF HR</p>
        <h1 id="home-title">Your people, time and payroll.<br />{" "}All moving together.</h1>
        <p className={styles.description}>Keep employee records, attendance, leave and payroll connected, so your team can focus on the people behind the work.</p>
        <div className={styles.actions}>
          <Link href="/demo" className={styles.primary}>Book a demo <ArrowRight size={17} aria-hidden="true" /></Link>
          <Link href="#platform" className={styles.secondary}>Explore the platform <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        <div className={`${styles.activity} ${activityPlaying ? "" : styles.activityPaused}`} aria-label="Example OrbitaHR activity">
          <div className={`${styles.activityCard} ${styles.cardFront}`}><span className={styles.cardIcon}><CalendarDays size={19} /></span><span><strong>Leave request approved</strong><small>Time off · Sample activity</small></span><span className={styles.cardCheck}><Check size={15} /></span></div>
          <div className={`${styles.activityCard} ${styles.cardMiddle}`}><span className={styles.cardIcon}><Clock3 size={18} /></span><span><strong>Today’s attendance is in view</strong><small>Time & attendance · Sample activity</small></span></div>
          <div className={`${styles.activityCard} ${styles.cardBack}`}><span className={styles.cardIcon}><WalletCards size={18} /></span><span><strong>Payroll inputs ready to review</strong><small>Compensation · Sample activity</small></span></div>
          <button className={styles.activityControl} type="button" onClick={() => setActivityPlaying((playing) => !playing)} aria-label={activityPlaying ? "Pause activity animation" : "Play activity animation"}>
            {activityPlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          </button>
        </div>
      </div>
      <div className={styles.featureStrip} aria-label="OrbitaHR product areas">
        <span>Connected across your workday</span>
        <div><Users size={18} aria-hidden="true" /> People</div>
        <div><Clock3 size={18} aria-hidden="true" /> Time & leave</div>
        <div><WalletCards size={18} aria-hidden="true" /> Payroll</div>
        <div><BarChart3 size={18} aria-hidden="true" /> Insights</div>
      </div>
    </section>
  )
}
