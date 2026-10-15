"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, Bell, CalendarDays, Check, ChevronDown, Clock3, LayoutDashboard, Pause, Play, RotateCcw, Users, WalletCards } from "lucide-react"
import { OrbitaMark } from "@/components/orbita-mark"
import styles from "./home-hero.module.css"

const people = [
  { initials: "AK", name: "Aisha Khan", team: "Design", time: "09:02", color: "lilac" },
  { initials: "JC", name: "James Carter", team: "Engineering", time: "08:54", color: "peach" },
  { initials: "PM", name: "Priya Mehta", team: "People operations", time: "09:00", color: "sage" },
]

export function HomeHero() {
  const scene = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [visible, setVisible] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const syncMotion = () => { setReducedMotion(media.matches); if (media.matches) setPlaying(false) }
    syncMotion()
    media.addEventListener("change", syncMotion)
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .25 })
    if (scene.current) observer.observe(scene.current)
    const onVisibility = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener("visibilitychange", onVisibility)
    return () => { observer.disconnect(); media.removeEventListener("change", syncMotion); document.removeEventListener("visibilitychange", onVisibility) }
  }, [])

  useEffect(() => {
    if (!playing || !visible || reducedMotion) return
    const timer = window.setTimeout(() => setStep((current) => (current + 1) % 3), step === 0 ? 3200 : step === 1 ? 1800 : 4500)
    return () => window.clearTimeout(timer)
  }, [playing, visible, reducedMotion, step])

  const approved = step > 0
  return (
    <section className={styles.hero} aria-labelledby="home-title">
      <div className={styles.layout}>
        <div className={styles.copy}>
          <div className={styles.titleBlock}>
          <p className={styles.eyebrow}>People management, made easier.</p>
          <h1 id="home-title">Your people. Your time.<br />{" "}Everything in one place.</h1>
          </div>
          <div className={styles.support}>
          <p className={styles.description}>From a new hire’s first day to the next payroll run, OrbitaHR keeps your team’s records, requests and everyday work together.</p>
          <div className={styles.actions}>
            <Link className={styles.primary} href="/demo">Book a demo <ArrowRight size={17} /></Link>
            <Link className={styles.secondary} href="#platform">Explore OrbitaHR <ArrowRight size={17} /></Link>
          </div>
          </div>
        </div>

        <div className={styles.visual} ref={scene} data-hero-step={step}>
          
          <div className={styles.scene}>
            <div className={styles.window}>
              <div className={styles.appHeader}><span className={styles.brand}><OrbitaMark /> OrbitaHR</span><span className={styles.workspace}>Workspace <ChevronDown size={12} /></span><span className={styles.appBreadcrumb}>Time <span>/</span> Leave</span><Bell size={15} /></div>
              <div className={styles.appBody}>
                <div className={styles.rail} aria-hidden="true">
                  <span className={styles.navLabel}>WORKSPACE</span><span><LayoutDashboard />Dashboard</span>
                  <span className={styles.navLabel}>PEOPLE</span><span><Users />Employees</span><span><Users />Team</span>
                  <span className={styles.navLabel}>TIME</span><span><Clock3 />Attendance</span><span className={styles.navActive}><CalendarDays />Leave</span>
                  <span className={styles.navLabel}>COMPENSATION</span><span><WalletCards />Payroll</span>
                  <span className={styles.navProfile}><b>PM</b>Priya Mehta</span>
                </div>
                <div className={styles.dashboard}>
                  <div className={styles.greeting}><div><h2>Leave</h2><span>Requests, balances and time away. All together.</span></div><span className={styles.date}>October 2026</span></div>
                  <div className={styles.metrics}><div><span>Pending requests</span><strong>{approved ? "02" : "03"}</strong></div><div><span>Approved this month</span><strong>{approved ? "18" : "17"}</strong></div><div><span>Average leave balance</span><strong>12.5 <span>days</span></strong></div></div>
                  <div className={styles.productTabs}><span>Requests</span><span>Leave balances</span><span>Policies</span><span>Holidays</span></div>
                  <div className={styles.contentGrid}>
                    <div className={styles.requestList}>
                      <div className={styles.teamTitle}><h3>Leave requests</h3><span>October</span></div>
                      <div className={styles.tableHead}><span>Employee</span><span>Status</span></div>
                      <div className={styles.people}>{people.map((person, index) => <div className={`${styles.person} ${index === 0 ? styles.selectedPerson : ""}`} key={person.name}><span className={`${styles.avatar} ${styles[person.color]}`}>{person.initials}</span><span className={styles.personName}><b>{person.name}</b><small>{index === 0 ? "Annual leave · Oct 19" : index === 1 ? "Annual leave · Oct 22–23" : "Annual leave · Oct 26"}</small></span><span className={`${styles.status} ${index === 0 && !approved ? styles.pending : ""}`}>{index === 0 && !approved ? "Awaiting HR" : "Approved"}</span></div>)}</div>
                      <div className={styles.schedule}><CalendarDays size={15} /><span>{step === 2 ? "Aisha’s leave has been added to the calendar." : "Review requests with your team’s time in mind."}</span>{step === 2 && <Check size={15} />}</div>
                    </div>
                    <div className={`${styles.request} ${approved ? styles.approved : ""}`}>
                      <div className={styles.requestTop}><span>REQUEST DETAILS</span><span className={styles.requestDot} /></div>
                      <div className={styles.requestPerson}><span className={`${styles.avatar} ${styles.lilac}`}>AK</span><div><strong>Aisha Khan</strong><span>Design · Full time</span></div></div>
                      <dl className={styles.details}><div><dt>Leave type</dt><dd>Annual leave</dd></div><div><dt>Dates</dt><dd>19 Oct 2026</dd></div><div><dt>Duration</dt><dd>1 day</dd></div><div><dt>Remaining balance</dt><dd>{approved ? "7" : "8"} days</dd></div></dl>
                      <button type="button" className={styles.approveButton} disabled={approved} onClick={() => { setStep(2); setPlaying(false) }}>{approved ? <><Check size={16} /> Approved</> : <>Approve request <ArrowRight size={16} /></>}</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className={styles.visualFoot}><span>OrbitaHR leave management · Interactive example with sample data</span><div><button type="button" aria-label="Replay workflow" onClick={() => { setStep(0); setPlaying(!reducedMotion) }}><RotateCcw size={13} /></button><button type="button" aria-label={playing && !reducedMotion ? "Pause workflow animation" : "Play workflow animation"} disabled={reducedMotion} onClick={() => setPlaying((current) => !current)}>{playing && !reducedMotion ? <Pause size={13} /> : <Play size={13} />}</button></div></div>
        </div>
      </div>

    </section>
  )
}
