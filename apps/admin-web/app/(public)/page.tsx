"use client"

import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  FileText,
  Globe,
  Play,
  Shield,
  Star,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"

/* ── #1 Scroll reveal hook ──────────────────────────────────── */
function useScrollReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal,.reveal-scale")
    const io = new IntersectionObserver(
      entries => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target) }
      }),
      { threshold: 0.1 }
    )
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  })
}

/* ── #3 Animated counter ────────────────────────────────────── */
function AnimatedCounter({ to, suffix = "", prefix = "" }: { to: number; suffix?: string; prefix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const started = useRef(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || started.current) return
      started.current = true
      const start = performance.now()
      const dur = 1800
      const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
      const tick = (now: number) => {
        const p = Math.min((now - start) / dur, 1)
        el.textContent = prefix + Math.round(easeOut(p) * to).toLocaleString() + suffix
        if (p < 1) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => io.disconnect()
  }, [to, suffix, prefix])
  return <span ref={ref}>{prefix}0{suffix}</span>
}

/* ── #6 Parallax on scroll ──────────────────────────────────── */
function useParallax() {
  useEffect(() => {
    const orb1 = document.getElementById("orb1")
    const orb2 = document.getElementById("orb2")
    const glow = document.getElementById("hero-glow")
    const onScroll = () => {
      const y = window.scrollY
      if (orb1) orb1.style.transform = `translateY(${y * 0.3}px)`
      if (orb2) orb2.style.transform = `translateY(${y * 0.5}px)`
      if (glow) glow.style.transform = `translateY(${y * 0.2}px)`
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])
}

/* ── #5 Magnetic buttons ────────────────────────────────────── */
function useMagneticButtons() {
  useEffect(() => {
    const btns = document.querySelectorAll<HTMLElement>(".btn-primary,.btn-magnetic")
    const cleanups: (() => void)[] = []
    btns.forEach(el => {
      const onMove = (e: MouseEvent) => {
        const r = el.getBoundingClientRect()
        const x = (e.clientX - r.left - r.width / 2) * 0.15
        const y = (e.clientY - r.top - r.height / 2) * 0.10
        el.style.transform = `translate(${x}px,${y}px)`
      }
      const onLeave = () => { el.style.transform = "" }
      el.addEventListener("mousemove", onMove)
      el.addEventListener("mouseleave", onLeave)
      cleanups.push(() => { el.removeEventListener("mousemove", onMove); el.removeEventListener("mouseleave", onLeave) })
    })
    return () => cleanups.forEach(fn => fn())
  }, [])
}

/* ── #13 Spotlight cursor ───────────────────────────────────── */
function useSpotlight(sectionId: string) {
  useEffect(() => {
    const section = document.getElementById(sectionId)
    const spot = section?.querySelector<HTMLElement>(".spotlight")
    if (!section || !spot) return
    const onMove = (e: MouseEvent) => {
      const r = section.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      spot.style.background = `radial-gradient(600px circle at ${x}px ${y}px, var(--spotlight-color), transparent 70%)`
    }
    section.addEventListener("mousemove", onMove)
    return () => section.removeEventListener("mousemove", onMove)
  }, [sectionId])
}

/* ── #9 Typewriter ──────────────────────────────────────────── */
const TW_WORDS = ["Payroll", "Attendance", "Hiring", "Leave", "Compliance"]
function Typewriter() {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<"in" | "out">("in")
  useEffect(() => {
    if (phase === "in") {
      const t = setTimeout(() => setPhase("out"), 2200)
      return () => clearTimeout(t)
    } else {
      const t = setTimeout(() => { setIdx(i => (i + 1) % TW_WORDS.length); setPhase("in") }, 350)
      return () => clearTimeout(t)
    }
  }, [phase])
  return (
    <span
      style={{
        color: "var(--primary)",
        display: "inline-block",
        animation: phase === "in" ? "tw-in 0.35s var(--ease-spring) both" : "tw-out 0.3s ease both",
        minWidth: "8ch",
        textAlign: "left",
      }}
    >
      {TW_WORDS[idx]}
    </span>
  )
}

/* ── Testimonial card ───────────────────────────────────────── */
function TestimonialCard({ quote, name, role, company, delay }: { quote: string; name: string; role: string; company: string; delay: string }) {
  return (
    <div
      className="reveal card-glow"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "1rem",
        padding: "1.5rem",
        transitionDelay: delay,
      }}
    >
      <div style={{ display: "flex", gap: "2px", marginBottom: "0.75rem" }}>
        {Array.from({ length: 5 }).map((_, i) => <Star key={i} size={14} fill="var(--primary)" stroke="none" />)}
      </div>
      <p style={{ color: "var(--text-primary)", fontSize: "0.9375rem", lineHeight: 1.65, marginBottom: "1.25rem" }}>
        "{quote}"
      </p>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <div style={{
          width: "2.25rem", height: "2.25rem", borderRadius: "50%",
          background: "var(--primary-glow)", border: "1px solid color-mix(in srgb, var(--primary) 30%, transparent)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "0.875rem", fontWeight: 600, color: "var(--primary)",
        }}>
          {name[0]}
        </div>
        <div>
          <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--text-primary)" }}>{name}</p>
          <p style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{role} · {company}</p>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════ */
export default function HomePage() {
  useScrollReveal()
  useParallax()
  useMagneticButtons()
  useSpotlight("hero")
  useSpotlight("final-cta")

  /* #2 Pricing toggle + interactive headcount */
  const [annual, setAnnual] = useState(false)
  const [headcount, setHeadcount] = useState(50)

  /* Dashboard tilt on scroll */
  useEffect(() => {
    const card = document.querySelector<HTMLElement>(".dashboard-card")
    if (!card) return
    const onScroll = () => {
      const section = document.getElementById("hero")
      if (!section) return
      const rect = section.getBoundingClientRect()
      const progress = Math.max(0, Math.min(1, -rect.top / (rect.height * 0.4)))
      const angle = 8 - progress * 8
      card.style.transform = `perspective(1200px) rotateX(${angle}deg) scale(${0.96 + progress * 0.04})`
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return (
    <>
      {/* ══════════════════════════════════════════════════════
          HERO
      ══════════════════════════════════════════════════════ */}
      <section
        id="hero"
        className="relative overflow-hidden noise"
        style={{
          minHeight: "100vh",
          background: "var(--background)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          paddingTop: "8rem",
          paddingBottom: "4rem",
        }}
      >
        {/* #13 Spotlight */}
        <div className="spotlight" />

        {/* #6 Radial glow */}
        <div
          id="hero-glow"
          style={{
            position: "absolute", top: "10%", left: "50%",
            transform: "translateX(-50%)",
            width: "700px", height: "400px",
            background: "radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",
            filter: "blur(40px)", pointerEvents: "none",
          }}
        />

        {/* #6 Orb 1 */}
        <div
          id="orb1"
          className="orb"
          style={{
            width: 350, height: 350,
            background: "var(--primary-glow)",
            bottom: "10%", left: "-80px",
          }}
        />

        {/* #6 Orb 2 */}
        <div
          id="orb2"
          className="orb"
          style={{
            width: 260, height: 260,
            background: "var(--primary-glow)",
            top: "20%", right: "-60px",
            animationDelay: "2s",
          }}
        />

        {/* #5 Dot grid */}
        <div className="dot-grid" />

        {/* #10 Beam */}
        <div className="beam" style={{ top: "38%", zIndex: 3 }} />

        {/* Content */}
        <div className="container" style={{ position: "relative", zIndex: 10, textAlign: "center" }}>
          {/* Badge */}
          <div className="hero-badge" style={{ marginBottom: "1.5rem", display: "flex", justifyContent: "center" }}>
            <span className="section-badge shimmer-badge">
              <span className="pulse-dot" />
              Now with AI-powered insights →
            </span>
          </div>

          {/* Eyebrow */}
          <p
            className="hero-eyebrow font-mono"
            style={{ fontSize: "0.75rem", letterSpacing: "0.15em", color: "var(--text-muted)", marginBottom: "1rem", textTransform: "uppercase" }}
          >
            HRMS for modern teams
          </p>

          {/* H1 */}
          <h1
            className="hero-title font-serif"
            style={{
              fontSize: "clamp(2.5rem, 6vw, 5rem)",
              lineHeight: 1.1,
              fontWeight: 400,
              marginBottom: "0.75rem",
              color: "var(--text-primary)",
            }}
          >
            The Operating System
            <br />
            <span className="shimmer-text">for Your People</span>
          </h1>

          {/* #9 Typewriter */}
          <p
            className="hero-tw"
            style={{ fontSize: "clamp(1.1rem, 2.5vw, 1.5rem)", color: "var(--text-muted)", marginBottom: "1.25rem" }}
          >
            Automate <Typewriter /> without the spreadsheet chaos.
          </p>

          {/* Subtext */}
          <p
            className="hero-sub"
            style={{ fontSize: "1rem", color: "var(--text-muted)", maxWidth: "36rem", margin: "0 auto 2rem", lineHeight: 1.7 }}
          >
            WorkSyncPro brings every people operation — from onboarding to offboarding — into one beautifully designed platform. Trusted by 10,000+ HR teams worldwide.
          </p>

          {/* CTAs */}
          <div
            className="hero-cta"
            style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap", marginBottom: "1.25rem" }}
          >
            <Link href="/demo" className="btn-primary">
              Request a Demo <ArrowRight size={16} />
            </Link>
            <button
              className="btn-ghost"
              style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}
            >
              <div
                style={{
                  width: "2rem", height: "2rem", borderRadius: "50%",
                  background: "color-mix(in srgb, var(--primary) 15%, transparent)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}
              >
                <Play size={10} fill="var(--primary)" stroke="none" />
              </div>
              Watch 2-min overview
            </button>
          </div>


          {/* ── Dashboard mockup ────────────────────────────── */}
          <div
            className="hero-visual"
            style={{ position: "relative", marginTop: "3.5rem", maxWidth: "900px", margin: "3.5rem auto 0" }}
          >
            {/* Glow ring behind card */}
            <div style={{
              position: "absolute", inset: "-2rem",
              background: "radial-gradient(ellipse, var(--primary-glow) 0%, transparent 65%)",
              filter: "blur(30px)", pointerEvents: "none",
            }} />

            {/* #15 Blob morph behind card */}
            <div
              className="blob-morph"
              style={{
                position: "absolute", top: "10%", left: "10%", right: "10%", bottom: "10%",
                background: "var(--primary-glow)", filter: "blur(40px)",
                pointerEvents: "none", opacity: 0.6,
              }}
            />

            {/* Card */}
            <div
              className="dashboard-card"
              style={{
                position: "relative",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: "1rem",
                overflow: "hidden",
                boxShadow: "0 40px 100px rgba(0,0,0,0.5)",
              }}
            >
              {/* Browser bar */}
              <div style={{
                display: "flex", alignItems: "center", gap: "0.5rem",
                padding: "0.75rem 1rem",
                borderBottom: "1px solid var(--border)",
                background: "var(--surface-raised)",
              }}>
                <div style={{ display: "flex", gap: "5px" }}>
                  {["#ef4444", "#f59e0b", "#4ade80"].map(c => (
                    <div key={c} style={{ width: 10, height: 10, borderRadius: "50%", background: c, opacity: 0.7 }} />
                  ))}
                </div>
                <div style={{
                  flex: 1, maxWidth: 220, height: "1.375rem", borderRadius: "0.375rem",
                  background: "var(--border)", display: "flex", alignItems: "center",
                  paddingLeft: "0.5rem", marginLeft: "0.5rem",
                }}>
                  <span style={{ fontSize: "0.625rem", color: "var(--text-muted)", fontFamily: "monospace" }}>
                    app.worksyncpro.com/dashboard
                  </span>
                </div>
              </div>

              {/* Dashboard body */}
              <div style={{ padding: "1.25rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
                {/* Stat cards row */}
                <div className="grid-stats" style={{ gap: "0.75rem" }}>
                  {[
                    { label: "Total Employees", value: "1,284", trend: "+12", icon: Users },
                    { label: "On Leave Today", value: "23", trend: "+3", icon: Calendar },
                    { label: "Pending Payroll", value: "$284K", trend: "Due Fri", icon: FileText },
                    { label: "Open Positions", value: "16", trend: "+5 new", icon: Briefcase },
                  ].map(({ label, value, trend, icon: Icon }, i) => (
                    <div
                      key={i}
                      className={`anim-delay-${i + 1}`}
                      style={{
                        background: "var(--background)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.625rem",
                        padding: "0.875rem",
                        animation: "scale-in 0.5s var(--ease-spring) both",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <p style={{ fontSize: "0.6875rem", color: "var(--text-muted)", marginBottom: "0.375rem" }}>{label}</p>
                        <Icon size={12} color="var(--primary)" style={{ opacity: 0.7 }} />
                      </div>
                      <p style={{ fontSize: "1.25rem", fontWeight: 700, color: "var(--text-primary)", lineHeight: 1 }}>{value}</p>
                      <p style={{ fontSize: "0.6875rem", color: "var(--primary)", marginTop: "0.25rem" }}>{trend}</p>
                    </div>
                  ))}
                </div>

                {/* Chart + table row */}
                <div className="grid-chart-table" style={{ gap: "0.75rem" }}>
                  {/* Mini bar chart */}
                  <div style={{
                    background: "var(--background)", border: "1px solid var(--border)",
                    borderRadius: "0.625rem", padding: "0.875rem",
                  }}>
                    <p style={{ fontSize: "0.6875rem", color: "var(--text-muted)", marginBottom: "0.75rem" }}>Attendance this week</p>
                    <div style={{ display: "flex", alignItems: "flex-end", gap: "5px", height: "48px" }}>
                      {[0.7, 0.9, 0.85, 1, 0.92, 0.88, 0.75].map((h, i) => (
                        <div
                          key={i}
                          style={{
                            flex: 1,
                            height: `${h * 100}%`,
                            background: i === 3
                              ? "var(--primary)"
                              : "color-mix(in srgb, var(--primary) 30%, transparent)",
                            borderRadius: "2px 2px 0 0",
                            animation: `bar-grow 0.6s var(--ease-spring) ${i * 80}ms both`,
                            transformOrigin: "bottom",
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Employee table */}
                  <div style={{
                    background: "var(--background)", border: "1px solid var(--border)",
                    borderRadius: "0.625rem", padding: "0.875rem",
                  }}>
                    <p style={{ fontSize: "0.6875rem", color: "var(--text-muted)", marginBottom: "0.75rem" }}>Recent activity</p>
                    {[
                      { name: "Sarah Chen", dept: "Engineering", status: "Active" },
                      { name: "James Okafor", dept: "Product", status: "On Leave" },
                      { name: "Maria Santos", dept: "HR", status: "Active" },
                    ].map(({ name, dept, status }, i) => (
                      <div
                        key={i}
                        style={{
                          display: "flex", alignItems: "center", gap: "0.625rem",
                          padding: "0.375rem 0",
                          borderBottom: i < 2 ? "1px solid var(--border)" : "none",
                        }}
                      >
                        <div style={{
                          width: "1.5rem", height: "1.5rem", borderRadius: "50%",
                          background: "var(--primary-glow)", border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: "0.5625rem", fontWeight: 600, color: "var(--primary)", flexShrink: 0,
                        }}>
                          {name[0]}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: "0.6875rem", fontWeight: 500, color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</p>
                          <p style={{ fontSize: "0.5625rem", color: "var(--text-muted)" }}>{dept}</p>
                        </div>
                        <span style={{
                          fontSize: "0.5625rem", fontWeight: 500, padding: "1px 6px", borderRadius: "999px",
                          background: status === "Active" ? "color-mix(in srgb, var(--primary) 15%, transparent)" : "color-mix(in srgb, var(--text-muted) 15%, transparent)",
                          color: status === "Active" ? "var(--primary)" : "var(--text-muted)",
                        }}>
                          {status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* #8 Floating badge 1 */}
            <div
              className="hero-badge1 float-1"
              style={{
                position: "absolute", left: "-2rem", top: "30%",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: "0.75rem",
                padding: "0.75rem 1rem",
                boxShadow: "0 12px 40px rgba(0,0,0,0.3)",
                display: "flex", alignItems: "center", gap: "0.625rem",
                whiteSpace: "nowrap",
              }}
            >
              <div style={{ width: "2rem", height: "2rem", borderRadius: "0.5rem", background: "color-mix(in srgb, var(--primary) 15%, transparent)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <TrendingUp size={14} color="var(--primary)" />
              </div>
              <div>
                <p style={{ fontSize: "0.6875rem", color: "var(--text-muted)" }}>Payroll processed</p>
                <p style={{ fontSize: "0.9375rem", fontWeight: 700, color: "var(--text-primary)" }}>$1.2M <span style={{ fontSize: "0.6875rem", color: "var(--primary)" }}>↑12%</span></p>
              </div>
            </div>

            {/* #8 Floating badge 2 */}
            <div
              className="hero-badge2 float-2"
              style={{
                position: "absolute", right: "-2rem", top: "40%",
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: "0.75rem",
                padding: "0.75rem 1rem",
                boxShadow: "0 12px 40px rgba(0,0,0,0.3)",
                display: "flex", alignItems: "center", gap: "0.625rem",
                whiteSpace: "nowrap",
              }}
            >
              <div style={{ width: "2rem", height: "2rem", borderRadius: "0.5rem", background: "color-mix(in srgb, var(--primary) 15%, transparent)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Clock size={14} color="var(--primary)" />
              </div>
              <div>
                <p style={{ fontSize: "0.6875rem", color: "var(--text-muted)" }}>Attendance rate</p>
                <p style={{ fontSize: "0.9375rem", fontWeight: 700, color: "var(--text-primary)" }}>96.4% <span style={{ fontSize: "0.6875rem", color: "var(--primary)" }}>↑2.1%</span></p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════
          #14 TRUST MARQUEE
      ══════════════════════════════════════════════════════ */}
      <section style={{ background: "var(--surface)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", padding: "1.75rem 0" }}>
        <div className="marquee-wrap">
          <div className="marquee-track">
            {[...Array(2)].flatMap(() =>
              ["Notion", "Shopify", "Stripe", "Vercel", "Linear", "Figma", "Loom", "Segment", "Intercom", "PostHog", "Retool", "Databricks"].map((name) => (
                <span
                  key={name + Math.random()}
                  className="font-mono"
                  style={{
                    padding: "0 2.5rem",
                    fontSize: "0.875rem",
                    color: "var(--text-muted)",
                    letterSpacing: "0.04em",
                    fontWeight: 500,
                    whiteSpace: "nowrap",
                  }}
                >
                  {name}
                </span>
              ))
            )}
          </div>
        </div>

        {/* Stats row */}
        <div
          className="container grid-stats"
          style={{ gap: "1rem", marginTop: "2.5rem", textAlign: "center" }}
        >
          {[
            { label: "HR teams worldwide", value: 10000, suffix: "+" },
            { label: "Employees managed", value: 500, suffix: "K+" },
            { label: "Payroll processed", value: 2.8, suffix: "B", prefix: "$" },
            { label: "Customer satisfaction", value: 98, suffix: "%" },
          ].map(({ label, value, suffix, prefix }, i) => (
            <div key={i} className={`reveal delay-${i + 1}`}>
              <p className="font-serif" style={{ fontSize: "clamp(1.75rem, 3vw, 2.5rem)", color: "var(--primary)", lineHeight: 1, marginBottom: "0.375rem" }}>
                <AnimatedCounter to={value} suffix={suffix} prefix={prefix} />
              </p>
              <p style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════
          FEATURES — Alternating rows
      ══════════════════════════════════════════════════════ */}
      <section className="section-responsive" style={{ background: "var(--background)", padding: "6rem 0" }}>
        <div className="container">
          <div className="reveal" style={{ textAlign: "center", marginBottom: "4rem" }}>
            <span className="section-badge" style={{ marginBottom: "1rem" }}>Platform features</span>
            <h2 className="font-serif" style={{ fontSize: "clamp(2rem, 4vw, 3rem)", color: "var(--text-primary)", marginBottom: "1rem" }}>
              Every HR workflow,{" "}
              <span style={{ color: "var(--primary)" }}>beautifully handled</span>
            </h2>
            <p style={{ color: "var(--text-muted)", maxWidth: "36rem", margin: "0 auto", lineHeight: 1.7 }}>
              From the first offer letter to the final payslip, WorkSyncPro gives your HR team the tools to move fast without breaking things.
            </p>
          </div>

          {/* Alternating feature rows */}
          {[
            {
              icon: Users,
              title: "People Management",
              desc: "A single source of truth for every employee. Rich profiles, org charts, document storage, and custom fields — all in one place.",
              bullets: ["Custom employee fields & org structure", "Document vault with e-signature", "Role-based access for every department"],
              mockupType: "employees",
              flip: false,
            },
            {
              icon: Clock,
              title: "Smart Attendance",
              desc: "Real-time attendance tracking with geofencing, biometric sync, and automatic exception alerts. Zero spreadsheets required.",
              bullets: ["GPS & biometric clock-in/out", "Automated leave balance calculation", "Shift scheduling with conflict detection"],
              mockupType: "attendance",
              flip: true,
            },
            {
              icon: BarChart3,
              title: "Payroll & Benefits",
              desc: "Process payroll in minutes, not days. Automated tax calculations, multi-currency support, and direct deposit built in.",
              bullets: ["One-click payroll with tax compliance", "Multi-currency & statutory deductions", "Instant payslip generation & email delivery"],
              mockupType: "payroll",
              flip: false,
            },
          ].map(({ icon: Icon, title, desc, bullets, mockupType, flip }, i) => (
            <div
              key={i}
              className="reveal grid-feature-row"
              style={{
                gap: "4rem",
                marginBottom: "5rem",
                direction: flip ? "rtl" : "ltr",
              }}
            >
              <div style={{ direction: "ltr" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.25rem" }}>
                  <div style={{
                    width: "2.5rem", height: "2.5rem", borderRadius: "0.75rem",
                    background: "var(--primary-glow)",
                    border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    <Icon size={18} color="var(--primary)" />
                  </div>
                  <span className="font-mono" style={{ fontSize: "0.75rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                    {["Core HR", "Attendance", "Payroll"][i]}
                  </span>
                </div>
                <h3 className="font-serif" style={{ fontSize: "clamp(1.5rem, 3vw, 2rem)", color: "var(--text-primary)", marginBottom: "0.875rem", lineHeight: 1.2 }}>
                  {title}
                </h3>
                <p style={{ color: "var(--text-muted)", lineHeight: 1.75, marginBottom: "1.5rem" }}>{desc}</p>
                <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: "0.625rem", marginBottom: "1.75rem" }}>
                  {bullets.map((b, bi) => (
                    <li key={bi} style={{ display: "flex", alignItems: "flex-start", gap: "0.625rem" }}>
                      <div style={{
                        width: "1.125rem", height: "1.125rem", borderRadius: "50%",
                        background: "var(--primary-glow)",
                        border: "1px solid color-mix(in srgb, var(--primary) 30%, transparent)",
                        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "2px",
                      }}>
                        <Check size={9} color="var(--primary)" strokeWidth={3} />
                      </div>
                      <span style={{ fontSize: "0.9375rem", color: "var(--text-muted)", lineHeight: 1.6 }}>{b}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/features"
                  style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", color: "var(--primary)", fontSize: "0.9375rem", fontWeight: 500, textDecoration: "none" }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.gap = "0.625rem" }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.gap = "0.375rem" }}
                >
                  Explore feature <ChevronRight size={16} />
                </Link>
              </div>

              {/* CSS mockups */}
              <div style={{ direction: "ltr" }}>
                {mockupType === "employees" && (
                  <div className="card-glow" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "1rem", padding: "1.25rem" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem" }}>
                      <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--text-primary)" }}>People</p>
                      <span className="section-badge" style={{ fontSize: "0.6875rem" }}>1,284 employees</span>
                    </div>
                    {[
                      { name: "Sarah Chen", role: "Senior Engineer", dept: "Engineering", img: "SC" },
                      { name: "James Okafor", role: "Product Manager", dept: "Product", img: "JO" },
                      { name: "Maria Santos", role: "HR Director", dept: "HR", img: "MS" },
                      { name: "Alex Kim", role: "Designer", dept: "Design", img: "AK" },
                    ].map(({ name, role, dept, img }, ri) => (
                      <div key={ri} style={{
                        display: "flex", alignItems: "center", gap: "0.75rem",
                        padding: "0.625rem 0",
                        borderBottom: ri < 3 ? "1px solid var(--border)" : "none",
                      }}>
                        <div style={{
                          width: "2rem", height: "2rem", borderRadius: "50%",
                          background: "var(--primary-glow)", border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: "0.625rem", fontWeight: 700, color: "var(--primary)", flexShrink: 0,
                        }}>{img}</div>
                        <div style={{ flex: 1 }}>
                          <p style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--text-primary)" }}>{name}</p>
                          <p style={{ fontSize: "0.6875rem", color: "var(--text-muted)" }}>{role}</p>
                        </div>
                        <span style={{
                          fontSize: "0.625rem", padding: "2px 8px", borderRadius: "999px",
                          background: "color-mix(in srgb, var(--primary) 10%, transparent)",
                          color: "var(--primary)",
                        }}>{dept}</span>
                      </div>
                    ))}
                  </div>
                )}

                {mockupType === "attendance" && (
                  <div className="card-glow" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "1rem", padding: "1.25rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                      <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--text-primary)" }}>March 2025</p>
                      <span style={{ fontSize: "0.75rem", color: "var(--primary)", fontFamily: "monospace" }}>96.4% avg</span>
                    </div>
                    {/* Calendar heatmap */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px" }}>
                      {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                        <div key={i} style={{ textAlign: "center", fontSize: "0.5625rem", color: "var(--text-muted)", paddingBottom: "4px" }}>{d}</div>
                      ))}
                      {Array.from({ length: 28 }).map((_, i) => {
                        const intensity = [0.2, 0.8, 0.9, 1, 0.7, 0.3, 0.1, 0.9, 1, 0.95, 0.8, 0.7, 0.2, 0.15, 1, 1, 0.9, 0.85, 0.6, 0.25, 0.2, 0.75, 0.9, 1, 0.85, 0.7, 0.3, 0.2][i] ?? 0.5
                        return (
                          <div key={i} style={{
                            height: "1.5rem", borderRadius: "3px",
                            background: `color-mix(in srgb, var(--primary) ${Math.round(intensity * 80)}%, var(--border))`,
                          }} />
                        )
                      })}
                    </div>
                  </div>
                )}

                {mockupType === "payroll" && (
                  <div className="card-glow" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "1rem", padding: "1.25rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.25rem" }}>
                      <div>
                        <p style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>March Payroll</p>
                        <p className="font-serif" style={{ fontSize: "1.75rem", color: "var(--text-primary)", lineHeight: 1 }}>$284,320</p>
                      </div>
                      <span style={{
                        padding: "0.375rem 0.75rem", borderRadius: "0.5rem", fontSize: "0.75rem", fontWeight: 600,
                        background: "color-mix(in srgb, var(--primary) 15%, transparent)", color: "var(--primary)",
                        alignSelf: "flex-start",
                      }}>Processed</span>
                    </div>
                    {[
                      { label: "Base salaries", val: "$241,200", pct: 85 },
                      { label: "Bonuses & commissions", val: "$28,400", pct: 10 },
                      { label: "Benefits & deductions", val: "$14,720", pct: 5 },
                    ].map(({ label, val, pct }, ri) => (
                      <div key={ri} style={{ marginBottom: "0.75rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                          <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{label}</span>
                          <span style={{ fontSize: "0.75rem", color: "var(--text-primary)", fontWeight: 500 }}>{val}</span>
                        </div>
                        <div style={{ height: "4px", background: "var(--border)", borderRadius: "2px" }}>
                          <div style={{
                            height: "100%", borderRadius: "2px",
                            background: "var(--primary)",
                            width: `${pct}%`,
                            animation: "progress-fill 1s var(--ease-spring) both",
                          }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Feature card grid */}
          <div className="grid-3col" style={{ gap: "1rem", marginTop: "2rem" }}>
            {[
              { icon: Shield, title: "Enterprise Security", desc: "SOC 2 Type II certified. Role-based access, SSO, audit logs, and zero-trust architecture." },
              { icon: Globe, title: "Multi-Country Payroll", desc: "Handle statutory requirements, tax tables, and compliance across 50+ countries out of the box." },
              { icon: Zap, title: "AI-Powered Insights", desc: "Predictive attrition alerts, headcount planning suggestions, and anomaly detection — powered by GPT-4." },
            ].map(({ icon: Icon, title, desc }, i) => (
              <div
                key={i}
                className={`reveal card-glow delay-${i + 1}`}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "1rem",
                  padding: "1.5rem",
                }}
              >
                <div style={{
                  width: "2.5rem", height: "2.5rem", borderRadius: "0.75rem",
                  background: "var(--primary-glow)",
                  border: "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  marginBottom: "1rem",
                  transition: "transform 0.3s var(--ease-spring)",
                }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = "scale(1.15) rotate(-5deg)" }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = "" }}
                >
                  <Icon size={18} color="var(--primary)" />
                </div>
                <h4 style={{ fontSize: "1rem", fontWeight: 600, color: "var(--text-primary)", marginBottom: "0.5rem" }}>{title}</h4>
                <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.65 }}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════
          HOW IT WORKS — 3-step timeline
      ══════════════════════════════════════════════════════ */}
      <section className="section-responsive" style={{ background: "var(--surface)", padding: "6rem 0", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="reveal" style={{ textAlign: "center", marginBottom: "4rem" }}>
            <span className="section-badge" style={{ marginBottom: "1rem" }}>How it works</span>
            <h2 className="font-serif" style={{ fontSize: "clamp(2rem, 4vw, 3rem)", color: "var(--text-primary)" }}>
              Up and running in{" "}
              <span style={{ color: "var(--primary)" }}>48 hours</span>
            </h2>
          </div>

          <div className="grid-3col" style={{ gap: "2rem", position: "relative" }}>
            {/* Connecting line */}
            <div className="steps-connector" style={{
              position: "absolute", top: "1.75rem", left: "calc(16.67% + 1rem)", right: "calc(16.67% + 1rem)",
              height: "2px",
              background: `linear-gradient(90deg, var(--primary) 0%, var(--primary) var(--progress, 0%), var(--border) var(--progress, 0%), var(--border) 100%)`,
              transition: "background 0.5s ease",
            }} />

            {[
              { n: "01", title: "Create your workspace", desc: "Sign up, configure your company details, and import your employee list via CSV or our guided onboarding wizard. Done in under an hour." },
              { n: "02", title: "Configure your workflows", desc: "Set up attendance rules, payroll cycles, leave policies, and approval chains. Everything adapts to your organization's exact structure." },
              { n: "03", title: "Empower your team", desc: "Invite employees, managers, and HR staff. Each role gets a tailored view with exactly the permissions they need — nothing more." },
            ].map(({ n, title, desc }, i) => (
              <div key={i} className={`reveal delay-${i + 1}`} style={{ textAlign: "center" }}>
                {/* Node */}
                <div style={{ display: "flex", justifyContent: "center", marginBottom: "1.5rem", position: "relative" }}>
                  <div style={{
                    width: "3.5rem", height: "3.5rem", borderRadius: "50%",
                    background: "var(--primary)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: "1.125rem", fontWeight: 700, color: "var(--background)",
                    fontFamily: "'JetBrains Mono', monospace",
                    boxShadow: "var(--glow-hover)",
                    animation: `ripple 2s ease-out ${i * 0.4}s infinite`,
                  }}>
                    {n}
                  </div>
                </div>
                <h3 style={{ fontSize: "1.125rem", fontWeight: 600, color: "var(--text-primary)", marginBottom: "0.625rem" }}>{title}</h3>
                <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.75 }}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════
          TESTIMONIALS
      ══════════════════════════════════════════════════════ */}
      <section className="section-responsive" style={{ background: "var(--background)", padding: "6rem 0", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="reveal" style={{ textAlign: "center", marginBottom: "4rem" }}>
            <span className="section-badge" style={{ marginBottom: "1rem" }}>Loved by HR teams</span>
            <h2 className="font-serif" style={{ fontSize: "clamp(2rem, 4vw, 3rem)", color: "var(--text-primary)" }}>
              10,000+ teams can't be wrong
            </h2>
          </div>

          <div className="grid-testimonials" style={{ gap: "1.25rem" }}>
            <TestimonialCard
              quote="We cut our monthly payroll processing time from two days to under two hours. WorkSyncPro just works — no consultants, no custom dev, no drama."
              name="Rachel Kim" role="Head of People" company="Axiom Labs"
              delay="0ms"
            />
            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
              <TestimonialCard
                quote="The attendance heatmap alone saved us countless hours of back-and-forth with managers. Every HR leader needs this."
                name="David Osei" role="HR Director" company="Nexus Fintech"
                delay="60ms"
              />
              <TestimonialCard
                quote="Switching from our legacy system was painless. The migration team was exceptional and the product speaks for itself."
                name="Priya Sharma" role="VP Operations" company="CloudStack Inc"
                delay="120ms"
              />
            </div>
            <TestimonialCard
              quote="Our managers actually like using it. That's the highest praise I can give any HR tool. The self-service features have completely transformed how we work."
              name="Marcus Webb" role="Chief People Officer" company="Petal Health"
              delay="180ms"
            />
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════
          PRICING — interactive headcount + segmented toggle
      ══════════════════════════════════════════════════════ */}
      <section
        className="section-responsive aurora aurora-soft"
        style={{
          background: "var(--background)",
          padding: "6rem 0",
          borderTop: "1px solid var(--border)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div className="dot-grid" style={{ opacity: 0.5 }} />

        <div className="container" style={{ position: "relative", zIndex: 5 }}>
          {/* Header */}
          <div className="reveal" style={{ textAlign: "center", marginBottom: "2.5rem", maxWidth: "44rem", marginLeft: "auto", marginRight: "auto" }}>
            <span className="section-badge shimmer-badge" style={{ marginBottom: "1rem" }}>
              <span className="pulse-dot" />
              Transparent pricing
            </span>
            <h2 className="font-serif" style={{ fontSize: "clamp(2rem, 4vw, 3rem)", color: "var(--text-primary)", marginBottom: "1rem", lineHeight: 1.15 }}>
              Pricing that scales with{" "}
              <span className="shimmer-text">your team</span>
            </h2>
            <p style={{ color: "var(--text-muted)", lineHeight: 1.7, fontSize: "1rem" }}>
              Per-employee pricing. No setup fees, no surprise charges. Slide to see your team's monthly cost.
            </p>
          </div>

          {/* Controls — segmented toggle + headcount slider */}
          <div className="reveal" style={{ maxWidth: "36rem", margin: "0 auto 3rem", display: "flex", flexDirection: "column", gap: "1.25rem", alignItems: "center" }}>
            {/* Segmented toggle */}
            <div
              role="group"
              aria-label="Billing period"
              style={{
                position: "relative",
                display: "inline-flex",
                padding: "4px",
                borderRadius: "999px",
                border: "1px solid var(--border)",
                background: "var(--surface)",
                boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: "4px",
                  bottom: "4px",
                  left: annual ? "calc(50%)" : "4px",
                  width: "calc(50% - 4px)",
                  borderRadius: "999px",
                  background: "linear-gradient(135deg, var(--primary), var(--accent-secondary, var(--primary-hover)))",
                  boxShadow: "0 4px 14px var(--primary-glow)",
                  transition: "left 0.35s var(--ease-spring)",
                }}
              />
              <button
                onClick={() => setAnnual(false)}
                aria-pressed={!annual}
                style={{
                  position: "relative",
                  zIndex: 1,
                  padding: "0.5rem 1.5rem",
                  border: "none",
                  background: "transparent",
                  color: !annual ? "var(--background)" : "var(--text-muted)",
                  fontWeight: 600,
                  fontSize: "0.875rem",
                  cursor: "pointer",
                  transition: "color 0.3s",
                  fontFamily: "inherit",
                }}
              >
                Monthly
              </button>
              <button
                onClick={() => setAnnual(true)}
                aria-pressed={annual}
                style={{
                  position: "relative",
                  zIndex: 1,
                  padding: "0.5rem 1.5rem",
                  border: "none",
                  background: "transparent",
                  color: annual ? "var(--background)" : "var(--text-muted)",
                  fontWeight: 600,
                  fontSize: "0.875rem",
                  cursor: "pointer",
                  transition: "color 0.3s",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  fontFamily: "inherit",
                }}
              >
                Annual
                <span
                  style={{
                    fontSize: "0.625rem",
                    fontWeight: 700,
                    padding: "2px 6px",
                    borderRadius: "4px",
                    background: annual ? "rgba(255,255,255,0.22)" : "var(--primary-glow)",
                    color: annual ? "var(--background)" : "var(--primary)",
                    transition: "background 0.3s, color 0.3s",
                  }}
                >
                  −20%
                </span>
              </button>
            </div>

            {/* Headcount slider card */}
            <div
              className="sheen"
              style={{
                width: "100%",
                padding: "1.25rem 1.5rem",
                borderRadius: "1rem",
                background: "var(--surface)",
                border: "1px solid var(--border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.875rem" }}>
                <span
                  className="font-mono"
                  style={{
                    fontSize: "0.6875rem",
                    color: "var(--text-muted)",
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                  }}
                >
                  <Users size={11} style={{ display: "inline", marginRight: "6px", verticalAlign: "-1px" }} />
                  Team size
                </span>
                <span style={{ display: "flex", alignItems: "baseline", gap: "0.25rem" }}>
                  <span
                    className="font-serif"
                    style={{ fontSize: "1.625rem", color: "var(--primary)", lineHeight: 1, fontWeight: 400 }}
                  >
                    {headcount}{headcount >= 500 ? "+" : ""}
                  </span>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    employee{headcount === 1 ? "" : "s"}
                  </span>
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={500}
                step={5}
                value={headcount}
                onChange={(e) => setHeadcount(Number(e.target.value))}
                aria-label="Team size"
                className="pricing-range"
                style={{
                  width: "100%",
                  // dynamic fill via custom property
                  // @ts-ignore
                  "--fill": `${((headcount - 5) / (500 - 5)) * 100}%`,
                } as React.CSSProperties}
              />
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.5rem", fontSize: "0.6875rem", color: "var(--text-faint)", fontFamily: "monospace" }}>
                <span>5</span><span>50</span><span>200</span><span>500+</span>
              </div>
            </div>
          </div>

          {/* 3 plan cards */}
          <div className="grid-pricing" style={{ gap: "1.25rem", maxWidth: "62rem", margin: "0 auto" }}>
            {[
              {
                name: "Starter",
                tag: "For small teams",
                perMo: 9,
                perAnnualMo: 7,
                maxSeats: 50,
                features: ["Core HR & employee profiles", "Basic attendance tracking", "Standard payroll (1 country)", "Email support", "50GB document storage"],
                cta: "Start free trial",
                href: "/demo",
                featured: false,
              },
              {
                name: "Professional",
                tag: "Most popular",
                perMo: 25,
                perAnnualMo: 20,
                maxSeats: 500,
                features: ["Everything in Starter", "Advanced payroll (10 countries)", "GPS & biometric attendance", "AI-powered insights", "Priority support & 99.9% SLA", "Slack & Teams integrations"],
                cta: "Start free trial",
                href: "/demo",
                featured: true,
              },
              {
                name: "Enterprise",
                tag: "For large orgs",
                perMo: null,
                perAnnualMo: null,
                maxSeats: Infinity,
                features: ["Everything in Professional", "Unlimited employees", "Multi-currency payroll (50+)", "SSO (SAML/OIDC) + audit logs", "Dedicated CSM & onboarding", "Custom integrations & SLAs"],
                cta: "Contact sales",
                href: "/contact",
                featured: false,
              },
            ].map(({ name, tag, perMo, perAnnualMo, maxSeats, features, cta, href, featured }, i) => {
              const per = annual ? perAnnualMo : perMo
              const seats = Math.min(headcount, maxSeats === Infinity ? headcount : maxSeats)
              const fits = headcount <= maxSeats
              const monthlyTotal = per !== null ? seats * per : null
              return (
                <div
                  key={name}
                  className={`reveal sheen delay-${i + 1} ${featured ? "" : "lift card-glow"}`}
                  style={{
                    background: featured
                      ? "linear-gradient(160deg, var(--primary) 0%, var(--accent-secondary, var(--primary-hover)) 100%)"
                      : "var(--surface)",
                    border: featured ? "none" : "1px solid var(--border)",
                    borderRadius: "1.25rem",
                    padding: "2rem 1.75rem",
                    position: "relative",
                    transform: featured ? "translateY(-8px)" : undefined,
                    boxShadow: featured
                      ? "0 24px 60px -16px var(--primary-glow), 0 0 0 1px color-mix(in srgb, var(--primary) 20%, transparent)"
                      : undefined,
                    color: featured ? "#ffffff" : undefined,
                    overflow: "hidden",
                    isolation: "isolate",
                  }}
                >
                  {/* Featured: animated mesh accent */}
                  {featured && (
                    <>
                      <div
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          top: "-50%",
                          right: "-20%",
                          width: "70%",
                          height: "100%",
                          background: "radial-gradient(circle, rgba(255,255,255,0.18) 0%, transparent 60%)",
                          pointerEvents: "none",
                          filter: "blur(20px)",
                          zIndex: 0,
                        }}
                      />
                      <div
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          bottom: "-60%",
                          left: "-10%",
                          width: "80%",
                          height: "100%",
                          background: "radial-gradient(circle, rgba(255,255,255,0.12) 0%, transparent 60%)",
                          pointerEvents: "none",
                          filter: "blur(24px)",
                          zIndex: 0,
                        }}
                      />
                      {/* Top beam */}
                      <div
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          right: 0,
                          height: "1.5px",
                          background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)",
                          backgroundSize: "200% 100%",
                          animation: "color-flow 4s ease-in-out infinite",
                          pointerEvents: "none",
                          zIndex: 1,
                        }}
                      />
                    </>
                  )}

                  <div style={{ position: "relative", zIndex: 2 }}>
                    {/* Badge */}
                    {featured && (
                      <span
                        className="shimmer-badge"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.375rem",
                          padding: "0.25rem 0.75rem",
                          background: "rgba(255,255,255,0.18)",
                          border: "1px solid rgba(255,255,255,0.3)",
                          borderRadius: "999px",
                          fontSize: "0.6875rem",
                          fontWeight: 700,
                          color: "#ffffff",
                          fontFamily: "'JetBrains Mono', monospace",
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                          marginBottom: "1rem",
                          backdropFilter: "blur(8px)",
                        }}
                      >
                        <Star size={10} fill="#ffffff" stroke="none" />
                        Most popular
                      </span>
                    )}
                    {!featured && (
                      <p
                        style={{
                          fontSize: "0.6875rem",
                          color: "var(--text-muted)",
                          fontFamily: "'JetBrains Mono', monospace",
                          marginBottom: "0.625rem",
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                        }}
                      >
                        {tag}
                      </p>
                    )}

                    {/* Name */}
                    <p
                      className="font-serif"
                      style={{
                        fontSize: "1.625rem",
                        fontWeight: 400,
                        color: featured ? "#ffffff" : "var(--text-primary)",
                        marginBottom: "0.25rem",
                        letterSpacing: "-0.01em",
                      }}
                    >
                      {name}
                    </p>
                    <p
                      style={{
                        fontSize: "0.8125rem",
                        color: featured ? "rgba(255,255,255,0.8)" : "var(--text-muted)",
                        marginBottom: "1.25rem",
                        lineHeight: 1.5,
                      }}
                    >
                      {features[0]}
                    </p>

                    {/* Price */}
                    <div
                      style={{
                        marginBottom: "1.25rem",
                        paddingBottom: "1.25rem",
                        borderBottom: featured ? "1px solid rgba(255,255,255,0.18)" : "1px solid var(--border)",
                      }}
                    >
                      {per !== null ? (
                        <>
                          <div style={{ display: "flex", alignItems: "baseline", gap: "0.25rem" }}>
                            <span style={{ fontSize: "0.9375rem", color: featured ? "rgba(255,255,255,0.7)" : "var(--text-muted)" }}>$</span>
                            <span
                              className="font-serif"
                              style={{
                                fontSize: "3.25rem",
                                lineHeight: 1,
                                fontWeight: 400,
                                color: featured ? "#ffffff" : "var(--text-primary)",
                                letterSpacing: "-0.02em",
                                transition: "color 0.3s",
                              }}
                            >
                              {per}
                            </span>
                            <span style={{ fontSize: "0.8125rem", color: featured ? "rgba(255,255,255,0.7)" : "var(--text-muted)" }}>
                              /emp/mo
                            </span>
                          </div>
                          {/* Live total */}
                          <p
                            style={{
                              marginTop: "0.5rem",
                              fontSize: "0.8125rem",
                              fontFamily: "'JetBrains Mono', monospace",
                              color: featured ? "rgba(255,255,255,0.85)" : "var(--text-primary)",
                              fontWeight: 500,
                            }}
                          >
                            {fits ? (
                              <>
                                <span style={{ color: featured ? "rgba(255,255,255,0.6)" : "var(--text-muted)" }}>
                                  Your team:
                                </span>{" "}
                                ${(monthlyTotal ?? 0).toLocaleString()}/mo
                                {annual && (
                                  <span style={{ color: featured ? "rgba(255,255,255,0.6)" : "var(--text-muted)" }}>
                                    {" "}· billed yearly
                                  </span>
                                )}
                              </>
                            ) : (
                              <span style={{ color: featured ? "rgba(255,255,255,0.65)" : "var(--text-muted)" }}>
                                Beyond {maxSeats} seats — see Enterprise →
                              </span>
                            )}
                          </p>
                        </>
                      ) : (
                        <>
                          <p
                            className="font-serif"
                            style={{
                              fontSize: "2.5rem",
                              lineHeight: 1,
                              color: "var(--text-primary)",
                              fontWeight: 400,
                              letterSpacing: "-0.02em",
                            }}
                          >
                            Custom
                          </p>
                          <p
                            style={{
                              marginTop: "0.5rem",
                              fontSize: "0.8125rem",
                              fontFamily: "'JetBrains Mono', monospace",
                              color: "var(--text-muted)",
                            }}
                          >
                            Volume pricing & custom terms
                          </p>
                        </>
                      )}
                    </div>

                    {/* Features (skip first since shown as subtitle) */}
                    <ul
                      style={{
                        listStyle: "none",
                        padding: 0,
                        margin: 0,
                        marginBottom: "1.5rem",
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.625rem",
                      }}
                    >
                      {features.slice(1).map((f, fi) => (
                        <li key={fi} style={{ display: "flex", gap: "0.625rem", alignItems: "flex-start" }}>
                          <span
                            style={{
                              width: "1rem",
                              height: "1rem",
                              borderRadius: "50%",
                              background: featured
                                ? "rgba(255,255,255,0.22)"
                                : "var(--primary-glow)",
                              border: featured
                                ? "1px solid rgba(255,255,255,0.3)"
                                : "1px solid color-mix(in srgb, var(--primary) 25%, transparent)",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                              marginTop: "2px",
                            }}
                          >
                            <Check
                              size={9}
                              color={featured ? "#ffffff" : "var(--primary)"}
                              strokeWidth={3}
                            />
                          </span>
                          <span
                            style={{
                              fontSize: "0.875rem",
                              color: featured ? "rgba(255,255,255,0.92)" : "var(--text-muted)",
                              lineHeight: 1.55,
                            }}
                          >
                            {f}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {/* CTA */}
                    <Link
                      href={href}
                      className={featured ? "" : "btn-ghost"}
                      style={{
                        width: "100%",
                        justifyContent: "center",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        padding: "0.875rem 1.25rem",
                        borderRadius: "0.625rem",
                        fontWeight: 600,
                        fontSize: "0.9375rem",
                        textDecoration: "none",
                        transition: "all 0.25s var(--ease-spring)",
                        ...(featured
                          ? {
                              background: "#ffffff",
                              color: "var(--primary-dark)",
                              boxShadow: "0 8px 22px -6px rgba(0,0,0,0.18)",
                            }
                          : {}),
                      }}
                      onMouseEnter={featured ? (e) => {
                        const el = e.currentTarget as HTMLElement
                        el.style.transform = "translateY(-2px)"
                        el.style.boxShadow = "0 12px 28px -6px rgba(0,0,0,0.25)"
                      } : undefined}
                      onMouseLeave={featured ? (e) => {
                        const el = e.currentTarget as HTMLElement
                        el.style.transform = ""
                        el.style.boxShadow = "0 8px 22px -6px rgba(0,0,0,0.18)"
                      } : undefined}
                    >
                      {cta} <ArrowRight size={15} />
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Trust strip */}
          <div
            className="reveal"
            style={{
              marginTop: "2.5rem",
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              alignItems: "center",
              gap: "1.75rem",
              fontSize: "0.8125rem",
              color: "var(--text-muted)",
            }}
          >
            {[
              { icon: Check, label: "14-day free trial" },
              { icon: Shield, label: "No credit card required" },
              { icon: Zap, label: "Setup in 48 hours" },
              { icon: TrendingUp, label: "Cancel anytime" },
            ].map(({ icon: Icon, label }, i) => (
              <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                <Icon size={13} color="var(--primary)" />
                {label}
              </span>
            ))}
          </div>

          {/* Compare link */}
          <div className="reveal" style={{ textAlign: "center", marginTop: "1.5rem" }}>
            <Link
              href="/pricing"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
                color: "var(--primary)",
                fontSize: "0.875rem",
                fontWeight: 500,
                textDecoration: "none",
                transition: "gap 0.2s",
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.gap = "0.625rem" }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.gap = "0.375rem" }}
            >
              Compare full feature matrix <ChevronRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════
          FINAL CTA — star field
      ══════════════════════════════════════════════════════ */}
      <section
        id="final-cta"
        className="noise"
        style={{
          background: "var(--background)",
          padding: "8rem 0",
          position: "relative",
          overflow: "hidden",
          borderTop: "1px solid var(--border)",
          textAlign: "center",
        }}
      >
        <div className="spotlight" />

        {/* Star field */}
        {Array.from({ length: 40 }).map((_, i) => (
          <div
            key={i}
            className="star"
            style={{
              left: `${(i * 37 + 13) % 100}%`,
              top: `${(i * 53 + 7) % 100}%`,
              // @ts-ignore
              "--dur": `${2 + (i % 5) * 0.6}s`,
              "--delay": `${(i % 8) * 0.25}s`,
            } as React.CSSProperties}
          />
        ))}

        {/* Radial glow */}
        <div style={{
          position: "absolute", top: "50%", left: "50%",
          transform: "translate(-50%,-50%)",
          width: "600px", height: "400px",
          background: "radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",
          filter: "blur(40px)", pointerEvents: "none",
        }} />

        <div className="container" style={{ position: "relative", zIndex: 5 }}>
          <div className="reveal">
            <span className="section-badge" style={{ marginBottom: "1.5rem" }}>Get started today</span>
            <h2 className="font-serif" style={{ fontSize: "clamp(2.5rem, 5vw, 3.75rem)", color: "var(--text-primary)", marginBottom: "1.25rem", lineHeight: 1.15 }}>
              Ready to modernize
              <br />
              <span style={{ color: "var(--primary)" }}>your people operations?</span>
            </h2>
            <p style={{ color: "var(--text-muted)", maxWidth: "36rem", margin: "0 auto 2.5rem", lineHeight: 1.75 }}>
              Join 10,000+ HR teams who ditched the spreadsheets and built something better. Start your free trial — no credit card, no commitment.
            </p>
            <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/demo" className="btn-primary">
                Start free trial <ArrowRight size={16} />
              </Link>
              <Link href="/features" className="btn-ghost">
                Explore all features
              </Link>
            </div>
            <p style={{ marginTop: "1.5rem", fontSize: "0.8125rem", color: "var(--text-muted)" }}>
              Free 14-day trial · No credit card · SOC 2 certified
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
