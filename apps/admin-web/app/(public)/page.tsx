"use client"

import {
  ArrowRight, BarChart3, Briefcase, Calendar, Check, CheckCircle2,
  ChevronDown, Clock, FileText, Globe, LayoutDashboard, Lock,
  Play, Rocket, Shield, Smartphone, Star, Target, Users, X, Zap,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"

/* ── Hooks ──────────────────────────────────────────────────── */
function useScrollReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal, .reveal-scale")
    const io = new IntersectionObserver(
      entries => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target) }
      }),
      { threshold: 0.1 }
    )
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [])
}

/* ── Animated Counter ───────────────────────────────────────── */
function AnimatedCounter({ to, suffix = "", prefix = "" }: { to: number; suffix?: string; prefix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const started = useRef(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || started.current) return
      started.current = true
      const start = performance.now(), dur = 2000
      const easeOut = (t: number) => 1 - Math.pow(1 - t, 4)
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

/* ── Typewriter ─────────────────────────────────────────────── */
const TW_WORDS = ["Payroll", "Attendance", "Onboarding", "Performance", "Compliance"]
function Typewriter() {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<"in" | "out">("in")
  useEffect(() => {
    const t = setTimeout(
      () => phase === "in"
        ? setPhase("out")
        : (setIdx(i => (i + 1) % TW_WORDS.length), setPhase("in")),
      phase === "in" ? 2500 : 400
    )
    return () => clearTimeout(t)
  }, [phase])
  return (
    <span style={{
      color: "var(--primary)", display: "inline-block",
      animation: phase === "in" ? "tw-in 0.4s var(--ease-spring) both" : "tw-out 0.3s ease both",
      minWidth: "clamp(9ch, 14ch, 15ch)", textAlign: "left", fontWeight: 700,
    }}>{TW_WORDS[idx]}</span>
  )
}

/* ── FAQ Item ───────────────────────────────────────────────── */
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{ borderBottom: "1px solid var(--border)" }}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between py-5 text-left gap-4"
        style={{ color: "var(--text-primary)", background: "none", border: "none", cursor: "pointer" }}
      >
        <span className="font-semibold" style={{ fontSize: "0.9375rem" }}>{q}</span>
        <span style={{
          flexShrink: 0, color: "var(--primary)", display: "flex",
          transition: "transform 0.3s var(--ease-spring)",
          transform: open ? "rotate(180deg)" : "rotate(0deg)",
        }}>
          <ChevronDown size={18} />
        </span>
      </button>
      <div className={`faq-content${open ? " open" : ""}`}>
        <p style={{ paddingBottom: "1.25rem", fontSize: "0.9rem", lineHeight: 1.75, color: "var(--text-muted)" }}>{a}</p>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════
   HOME PAGE
═══════════════════════════════════════════════════════════════ */
export default function HomePage() {
  useScrollReveal()

  const faqs = [
    {
      q: "How long does it take to set up WorkSyncPro?",
      a: "Most teams are fully onboarded in under 48 hours. Our guided setup wizard walks you through importing employee data, configuring payroll rules, and connecting your existing tools. Onboarding specialists are available to help at every step.",
    },
    {
      q: "Can WorkSyncPro handle multi-location or remote teams?",
      a: "Absolutely. WorkSyncPro is built for distributed teams — with geofenced clock-ins, timezone-aware scheduling, and per-location payroll compliance rules. Manage teams across multiple offices from a single dashboard.",
    },
    {
      q: "Is my company's data secure and isolated?",
      a: "Yes. Every company on WorkSyncPro gets its own fully isolated database — your data is never co-mingled with other tenants. We use end-to-end encryption, role-based access controls, and SOC 2-compliant infrastructure.",
    },
    {
      q: "Does WorkSyncPro integrate with our existing tools?",
      a: "WorkSyncPro connects with biometric devices, calendar systems (Google/Outlook), communication tools, and accounting software via webhooks and our open API. Custom integrations are available on enterprise plans.",
    },
    {
      q: "What happens when the free trial ends?",
      a: "At the end of your 14-day free trial you choose a plan that fits your team size. No data is deleted, no features are locked — you'll receive plenty of notice before any billing begins. Cancel anytime, no questions asked.",
    },
    {
      q: "Is there a limit on the number of employees?",
      a: "No artificial limits during the trial. Paid plans are per-employee per-month with flexible tiers for startups (10–50), growing teams (50–500), and enterprise (500+). Volume discounts apply automatically.",
    },
  ]

  return (
    <main style={{ background: "var(--background)", color: "var(--text-primary)", overflowX: "hidden" }}>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          HERO
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{
        minHeight: "100svh",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        paddingTop: "7rem", paddingBottom: "5rem",
        position: "relative", overflow: "hidden",
      }}>
        <div className="dot-grid" />
        <div style={{
          position: "absolute", top: "-5%", left: "50%", transform: "translateX(-50%)",
          width: "min(800px, 140vw)", height: "min(600px, 100vw)",
          background: "radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",
          filter: "blur(40px)", opacity: 0.9, pointerEvents: "none",
        }} />

        <div className="container" style={{ position: "relative", zIndex: 10, textAlign: "center" }}>

          {/* Eyebrow badge */}
          <div className="hero-badge flex justify-center mb-5">
            <span className="section-badge">
              <span className="pulse-dot" />
              AI-Powered HRMS · Now Available
            </span>
          </div>

          {/* H1 */}
          <h1 className="hero-title font-serif" style={{
            fontSize: "clamp(2.4rem, 6.5vw, 5.25rem)",
            lineHeight: 1.06, fontWeight: 500, letterSpacing: "-0.025em",
            maxWidth: "900px", margin: "0 auto 1.5rem",
          }}>
            The HR Platform That{" "}
            <br className="hidden sm:block" />
            <span className="shimmer-text">Actually Gets Work Done</span>
          </h1>

          {/* Sub + typewriter */}
          <p className="hero-sub" style={{
            fontSize: "clamp(1rem, 2.5vw, 1.25rem)", color: "var(--text-muted)",
            maxWidth: "36rem", margin: "0 auto 2rem", lineHeight: 1.75,
          }}>
            Automate <Typewriter /> from one unified platform.
            <br className="hidden sm:block" />
            Built for companies from 10 to 10,000 employees.
          </p>

          {/* CTAs */}
          <div className="hero-cta flex flex-col sm:flex-row justify-center items-center gap-3 mb-7">
            <Link href="/demo" className="btn-primary w-full sm:w-auto text-base" style={{ padding: "0.875rem 2rem" }}>
              Start Free Trial <ArrowRight size={16} />
            </Link>
            <Link href="/demo" className="btn-ghost w-full sm:w-auto text-base flex items-center justify-center gap-2" style={{ padding: "0.875rem 2rem" }}>
              <Play size={14} /> Watch Demo
            </Link>
          </div>

          {/* Trust line */}
          <div className="hero-trust flex flex-wrap justify-center items-center gap-x-5 gap-y-2 mb-8 text-xs" style={{ color: "var(--text-muted)" }}>
            <span className="flex items-center gap-1.5"><Check size={12} className="text-green-400" /> 14-day free trial</span>
            <span className="flex items-center gap-1.5"><Check size={12} className="text-green-400" /> No credit card required</span>
            <span className="flex items-center gap-1.5"><Check size={12} className="text-green-400" /> Cancel anytime</span>
          </div>

          {/* Review badges */}
          <div className="flex flex-wrap justify-center items-center gap-3 mb-12">
            {[
              { platform: "G2",           rating: "4.8★", label: "Leader" },
              { platform: "Capterra",     rating: "4.7★", label: "Top Rated" },
              { platform: "Product Hunt", rating: "#1",   label: "of the Day" },
            ].map(({ platform, rating, label }) => (
              <div key={platform} className="flex items-center gap-2 px-4 py-2 rounded-xl" style={{
                background: "var(--surface)", border: "1px solid var(--border)", fontSize: "0.75rem",
              }}>
                <span style={{ color: "#facc15", fontWeight: 700 }}>{rating}</span>
                <span style={{ color: "var(--text-muted)" }}>{platform} · {label}</span>
              </div>
            ))}
          </div>

          {/* Dashboard preview */}
          <div className="hero-visual" style={{ maxWidth: "880px", margin: "0 auto" }}>
            <div className="dashboard-card" style={{
              background: "var(--surface)", borderRadius: "1.25rem", padding: "0.875rem",
              border: "1px solid var(--border)",
              boxShadow: "0 40px 80px -20px rgba(0,0,0,0.5), 0 0 0 1px color-mix(in srgb, var(--primary) 8%, transparent)",
            }}>
              {/* Chrome */}
              <div className="flex items-center gap-2 mb-4 px-1">
                <div className="w-3 h-3 rounded-full" style={{ background: "#ef4444", opacity: 0.7 }} />
                <div className="w-3 h-3 rounded-full" style={{ background: "#f59e0b", opacity: 0.7 }} />
                <div className="w-3 h-3 rounded-full" style={{ background: "#22c55e", opacity: 0.7 }} />
                <div className="flex-1 mx-3 h-5 rounded-md" style={{ background: "color-mix(in srgb, var(--text-primary) 5%, transparent)" }} />
              </div>

              <div className="flex gap-4">
                {/* Sidebar */}
                <div className="hidden md:flex flex-col gap-1.5 flex-shrink-0 border-r pr-4" style={{ width: "144px", borderColor: "var(--border)" }}>
                  <div className="h-8 rounded-lg w-full mb-3" style={{ background: "color-mix(in srgb, var(--text-primary) 6%, transparent)" }} />
                  {["Dashboard", "Employees", "Payroll", "Attendance", "Leave", "Reports"].map((item, i) => (
                    <div key={item} className="h-7 rounded-lg flex items-center px-2 gap-2" style={{
                      background: i === 0 ? "var(--primary-glow)" : "transparent",
                      borderLeft: i === 0 ? "2px solid var(--primary)" : "2px solid transparent",
                    }}>
                      <div className="w-3 h-3 rounded-sm flex-shrink-0" style={{
                        background: i === 0 ? "var(--primary)" : "color-mix(in srgb, var(--text-primary) 18%, transparent)",
                      }} />
                      <div className="h-2.5 rounded flex-1" style={{
                        background: i === 0 ? "color-mix(in srgb, var(--primary) 28%, transparent)" : "color-mix(in srgb, var(--text-primary) 8%, transparent)",
                      }} />
                    </div>
                  ))}
                </div>

                {/* Main area */}
                <div className="flex-1 flex flex-col gap-3 min-w-0">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                      { label: "Employees", val: "142", color: "var(--primary)" },
                      { label: "On Leave",  val: "8",    color: "#f59e0b" },
                      { label: "Payroll",   val: "$24k",  color: "#22c55e" },
                      { label: "Open Jobs", val: "3",     color: "#a855f7" },
                    ].map(({ label, val, color }) => (
                      <div key={label} className="rounded-xl p-3 flex flex-col gap-2" style={{
                        background: "color-mix(in srgb, var(--text-primary) 2%, transparent)",
                        border: "1px solid var(--border)",
                      }}>
                        <div className="w-5 h-5 rounded-md" style={{ background: `color-mix(in srgb, ${color} 15%, transparent)` }} />
                        <div className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>{val}</div>
                        <div className="h-2 rounded" style={{ background: "color-mix(in srgb, var(--text-primary) 8%, transparent)", width: "65%" }} />
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl p-4 flex flex-col gap-3" style={{
                    background: "color-mix(in srgb, var(--text-primary) 2%, transparent)",
                    border: "1px solid var(--border)",
                  }}>
                    <div className="flex justify-between items-center">
                      <div className="h-3 rounded w-24" style={{ background: "color-mix(in srgb, var(--text-primary) 12%, transparent)" }} />
                      <div className="flex gap-2">
                        <div className="h-5 w-12 rounded-full" style={{ background: "var(--primary-glow)" }} />
                        <div className="h-5 w-16 rounded-full" style={{ background: "color-mix(in srgb, var(--text-primary) 5%, transparent)" }} />
                      </div>
                    </div>
                    <div className="flex items-end gap-1" style={{ height: "80px" }}>
                      {[35, 58, 40, 80, 62, 92, 70, 88, 50, 96, 65, 78].map((h, i) => (
                        <div key={i} className="flex-1 rounded-t-sm" style={{
                          height: `${h}%`,
                          background: i === 9 ? "var(--primary)"
                            : i === 5 ? "color-mix(in srgb, var(--primary) 55%, transparent)"
                            : "color-mix(in srgb, var(--text-primary) 10%, transparent)",
                        }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          LOGO MARQUEE
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{
        background: "var(--surface)",
        borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)",
        padding: "2.5rem 0",
      }}>
        <div className="container mb-5 text-center">
          <p style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--text-muted)" }}>
            Trusted by 5,000+ companies worldwide
          </p>
        </div>
        <div className="marquee-wrap">
          <div className="marquee-track">
            {[...Array(2)].map((_, set) => (
              <div key={set} className="flex items-center gap-16 px-8">
                {["Acme Corp", "Synergy Group", "NexusTech", "GlobalOps", "PulseTech", "BuildCo", "FinEdge", "LogiGroup", "StartBridge", "QuantumHR"].map(name => (
                  <span key={`${set}-${name}`} className="font-bold text-lg whitespace-nowrap" style={{ color: "var(--text-muted)", opacity: 0.45 }}>
                    {name}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          PAIN → SOLUTION
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--background)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "600px", margin: "0 auto 4rem" }}>
            <span className="section-badge mb-4 inline-flex">Why Teams Switch</span>
            <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              HR shouldn&apos;t be this hard
            </h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              Sound familiar? WorkSyncPro was built to eliminate these daily frustrations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {([
              {
                icon: Clock, color: "#f59e0b",
                before: "Chasing employees on WhatsApp for daily attendance updates",
                after:  "GPS-geofenced mobile clock-ins with biometric validation. Zero chasing.",
              },
              {
                icon: FileText, color: "#22c55e",
                before: "Computing payroll manually in Excel every single month-end",
                after:  "One-click payroll with auto-deductions, tax compliance, and instant payslips.",
              },
              {
                icon: LayoutDashboard, color: "var(--primary)",
                before: "HR data scattered across 6 different tools and endless spreadsheets",
                after:  "One source of truth — employees, docs, leaves, performance, and reports.",
              },
            ] as const).map(({ icon: Icon, color, before, after }, i) => (
              <div key={i} className="reveal lift rounded-2xl p-6 flex flex-col gap-5" style={{
                background: "var(--surface)", border: "1px solid var(--border)",
                transitionDelay: `${i * 80}ms`,
              }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{
                  background: `color-mix(in srgb, ${color} 14%, transparent)`, color,
                }}>
                  <Icon size={20} />
                </div>
                <div className="flex flex-col gap-3">
                  <div className="flex items-start gap-2 p-3 rounded-xl" style={{
                    background: "color-mix(in srgb, #ef4444 7%, transparent)",
                    border: "1px solid color-mix(in srgb, #ef4444 15%, transparent)",
                  }}>
                    <X size={13} className="text-red-400 flex-shrink-0 mt-0.5" />
                    <p style={{ fontSize: "0.8125rem", color: "var(--text-muted)", lineHeight: 1.6 }}>{before}</p>
                  </div>
                  <div className="flex items-start gap-2 p-3 rounded-xl" style={{
                    background: "color-mix(in srgb, #22c55e 7%, transparent)",
                    border: "1px solid color-mix(in srgb, #22c55e 15%, transparent)",
                  }}>
                    <Check size={13} className="text-green-400 flex-shrink-0 mt-0.5" />
                    <p style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--text-primary)", lineHeight: 1.6 }}>{after}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FEATURES BENTO
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--surface)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "640px", margin: "0 auto 4rem" }}>
            <span className="section-badge mb-4 inline-flex">Platform Overview</span>
            <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              Everything your HR team needs
            </h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              Say goodbye to fragmented tools. WorkSyncPro unifies HR, Payroll, Talent, and Operations in one beautifully designed platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

            {/* Core HR — 2 cols */}
            <div className="reveal lift col-span-1 md:col-span-2 rounded-2xl p-8 relative overflow-hidden" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <div className="absolute top-0 right-0 rounded-full pointer-events-none" style={{
                width: "280px", height: "280px", marginRight: "-80px", marginTop: "-80px",
                background: "var(--primary)", filter: "blur(80px)", opacity: 0.07,
              }} />
              <Users size={34} className="mb-5" style={{ color: "var(--primary)" }} />
              <h3 className="font-semibold mb-2" style={{ fontSize: "1.1875rem" }}>Core HR Database</h3>
              <p className="mb-6" style={{ fontSize: "0.875rem", color: "var(--text-muted)", maxWidth: "32rem", lineHeight: 1.7 }}>
                A single source of truth for all employee data — profiles, org charts, digital documents, and lifecycle milestones from hire to exit.
              </p>
              <ul className="flex flex-col gap-2.5">
                {[
                  "Customizable employee profiles & org charts",
                  "Secure document vault with e-signatures",
                  "Automated onboarding & offboarding checklists",
                ].map(item => (
                  <li key={item} className="flex items-center gap-2" style={{ fontSize: "0.8125rem" }}>
                    <CheckCircle2 size={14} style={{ color: "var(--primary)", flexShrink: 0 }} /> {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Payroll */}
            <div className="reveal lift rounded-2xl p-7 relative overflow-hidden" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <div className="absolute top-0 right-0 rounded-full pointer-events-none" style={{
                width: "160px", height: "160px", marginRight: "-40px", marginTop: "-40px",
                background: "#22c55e", filter: "blur(60px)", opacity: 0.08,
              }} />
              <FileText size={34} className="mb-5 text-green-400" />
              <h3 className="font-semibold mb-2" style={{ fontSize: "1.1875rem" }}>Automated Payroll</h3>
              <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
                Error-free payroll in one click. Compliant with local tax laws, multi-currency payouts, and instant payslips.
              </p>
            </div>

            {/* Time & Leave */}
            <div className="reveal lift rounded-2xl p-7" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <Clock size={34} className="mb-5 text-blue-400" />
              <h3 className="font-semibold mb-2" style={{ fontSize: "1.1875rem" }}>Time &amp; Leave</h3>
              <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
                GPS geofencing, biometric sync, shift scheduling, and automated leave balance accruals — all in one place.
              </p>
            </div>

            {/* Performance — 2 cols */}
            <div className="reveal lift col-span-1 md:col-span-2 rounded-2xl p-7" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <Target size={34} className="mb-5 text-purple-400" />
              <h3 className="font-semibold mb-2" style={{ fontSize: "1.1875rem" }}>Talent &amp; Performance</h3>
              <p className="mb-5" style={{ fontSize: "0.875rem", color: "var(--text-muted)", maxWidth: "34rem", lineHeight: 1.7 }}>
                360° reviews, OKR tracking, and pulse surveys. Build a culture of continuous growth and high performance.
              </p>
              <div className="flex flex-wrap gap-2">
                {["Appraisals", "Goal Tracking", "Pulse Surveys", "360° Reviews", "Succession Planning"].map(tag => (
                  <span key={tag} className="px-3 py-1 rounded-full" style={{
                    fontSize: "0.75rem", fontWeight: 500,
                    background: "color-mix(in srgb, var(--primary) 8%, transparent)",
                    color: "var(--primary)",
                    border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
                  }}>{tag}</span>
                ))}
              </div>
            </div>

            {/* ATS */}
            <div className="reveal lift rounded-2xl p-7" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
              <Briefcase size={34} className="mb-5 text-amber-400" />
              <h3 className="font-semibold mb-2" style={{ fontSize: "1.1875rem" }}>Recruitment (ATS)</h3>
              <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
                Post jobs, track candidates, schedule interviews, and onboard new hires — seamlessly connected to your HR data.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          HOW IT WORKS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--background)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "580px", margin: "0 auto 4rem" }}>
            <span className="section-badge mb-4 inline-flex">Get Started</span>
            <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              Up and running in 3 steps
            </h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              No lengthy implementation. No consultants required. Most teams are fully set up in under 48 hours.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {([
              {
                icon: Users,
                title: "Import your team",
                desc: "Upload employee data via CSV or connect your existing HR tools. Our migration wizard handles the rest in minutes.",
              },
              {
                icon: LayoutDashboard,
                title: "Configure workflows",
                desc: "Set up payroll rules, leave policies, attendance settings, and approval chains — no coding needed.",
              },
              {
                icon: Rocket,
                title: "Go live & grow",
                desc: "Invite your team, launch self-service, and watch HR overhead shrink. Real-time dashboards keep you in control.",
              },
            ] as const).map(({ icon: Icon, title, desc }, i) => (
              <div key={i} className="reveal flex flex-col items-center text-center gap-5" style={{ transitionDelay: `${i * 120}ms` }}>
                <div className="relative">
                  <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{
                    background: "var(--primary-glow)",
                    border: "1px solid color-mix(in srgb, var(--primary) 22%, transparent)",
                  }}>
                    <Icon size={26} style={{ color: "var(--primary)" }} />
                  </div>
                  <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full flex items-center justify-center font-bold" style={{
                    fontSize: "0.625rem", background: "var(--primary)", color: "var(--background)",
                  }}>{i + 1}</span>
                </div>
                <div>
                  <p className="font-semibold mb-2" style={{ fontSize: "1rem" }}>{title}</p>
                  <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.7 }}>{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-center mt-12 reveal">
            <Link href="/demo" className="btn-primary">
              Start for free — no card needed <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FEATURE DEEP DIVE — MOBILE APP
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="grid-feature-row gap-16">

            {/* Text */}
            <div className="reveal">
              <span className="section-badge mb-5 inline-flex"><Smartphone size={11} /> Mobile App</span>
              <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.75rem, 3.5vw, 2.75rem)", fontWeight: 500, lineHeight: 1.1 }}>
                HR in your team&apos;s pocket
              </h2>
              <p className="mb-7" style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
                Give employees the power to manage their own HR needs on the go. From GPS-geofenced clock-ins to payslip downloads — the WorkSyncPro app cuts admin overhead by 40%.
              </p>
              <ul className="flex flex-col gap-5 mb-8">
                {[
                  { title: "One-tap Clock In/Out",   desc: "Biometric verification + geofencing. Always accurate, never disputed." },
                  { title: "Instant Leave Requests", desc: "Check balances and submit requests from anywhere. Get instant approvals." },
                  { title: "Payslip Downloads",      desc: "Employees access payslips, tax docs, and employment letters anytime." },
                ].map(({ title, desc }) => (
                  <li key={title} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "var(--primary-glow)" }}>
                      <Check size={12} style={{ color: "var(--primary)" }} />
                    </div>
                    <div>
                      <p className="font-semibold" style={{ fontSize: "0.9rem" }}>{title}</p>
                      <p className="mt-0.5" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <Link href="/demo" className="btn-primary">
                Explore Mobile App <ArrowRight size={15} />
              </Link>
            </div>

            {/* Phone mockup */}
            <div className="reveal flex justify-center relative">
              <div className="absolute inset-0 rounded-full pointer-events-none" style={{
                background: "var(--primary)", filter: "blur(120px)", opacity: 0.1,
              }} />
              <div className="relative flex flex-col" style={{
                width: "260px", height: "548px", borderRadius: "38px",
                background: "var(--background)",
                border: "8px solid color-mix(in srgb, var(--text-primary) 12%, var(--background))",
                boxShadow: "0 40px 80px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.04)",
                overflow: "hidden",
              }}>
                {/* Notch */}
                <div className="flex justify-center pt-2 flex-shrink-0" style={{
                  height: "24px",
                  background: "color-mix(in srgb, var(--text-primary) 8%, var(--background))",
                }}>
                  <div className="rounded-b-xl" style={{
                    width: "80px", height: "14px",
                    background: "color-mix(in srgb, var(--text-primary) 16%, var(--background))",
                  }} />
                </div>
                {/* App UI */}
                <div className="flex-1 flex flex-col gap-3 p-4" style={{ overflowY: "hidden" }}>
                  <div className="flex justify-between items-center">
                    <div>
                      <p style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>Good morning,</p>
                      <p className="font-bold" style={{ fontSize: "0.875rem" }}>Sarah Chen</p>
                    </div>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold" style={{
                      fontSize: "0.75rem", background: "var(--primary-glow)", color: "var(--primary)",
                    }}>SC</div>
                  </div>
                  <div className="rounded-2xl p-4 text-center" style={{
                    background: "var(--primary)", boxShadow: "0 10px 28px -8px var(--primary)",
                  }}>
                    <p style={{ fontSize: "0.6875rem", color: "rgba(255,255,255,0.7)", marginBottom: "4px" }}>Shift starts at</p>
                    <p className="font-bold text-white" style={{ fontSize: "1.5rem", marginBottom: "12px" }}>09:00 AM</p>
                    <div className="w-full rounded-xl flex items-center justify-center gap-2 font-bold text-white" style={{
                      padding: "10px", background: "rgba(255,255,255,0.18)", fontSize: "0.8125rem",
                    }}>
                      <Clock size={14} /> Clock In Now
                    </div>
                  </div>
                  <p className="font-semibold mt-1" style={{ fontSize: "0.75rem" }}>Quick Actions</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { icon: Calendar,  label: "Leave",   color: "text-blue-400" },
                      { icon: FileText,  label: "Payslips",color: "text-green-400" },
                      { icon: Users,     label: "Team",    color: "text-purple-400" },
                      { icon: BarChart3, label: "Reports", color: "text-amber-400" },
                    ].map(({ icon: Icon, label, color }) => (
                      <div key={label} className="rounded-xl p-3 text-center" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                        <Icon size={17} className={`${color} mx-auto mb-1.5`} />
                        <p style={{ fontSize: "0.6875rem", fontWeight: 500 }}>{label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FEATURE DEEP DIVE — ATS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--background)" }}>
        <div className="container">
          <div className="grid-feature-row gap-16">

            {/* ATS mockup */}
            <div className="reveal relative">
              <div className="absolute inset-0 rounded-full pointer-events-none" style={{ background: "#3b82f6", filter: "blur(100px)", opacity: 0.06 }} />
              <div className="relative rounded-2xl p-6" style={{
                background: "var(--surface)", border: "1px solid var(--border)",
                boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
              }}>
                <div className="flex justify-between items-center mb-5">
                  <h3 className="font-bold" style={{ fontSize: "0.875rem" }}>Active Positions</h3>
                  <span className="px-3 py-1 rounded-full font-semibold" style={{
                    fontSize: "0.75rem", background: "var(--primary-glow)", color: "var(--primary)",
                  }}>+ New Job</span>
                </div>
                <div className="flex flex-col gap-3">
                  {[
                    { role: "Senior Frontend Engineer", candidates: 42,  status: "Interviewing", progress: 72 },
                    { role: "Product Designer",          candidates: 18,  status: "Sourcing",     progress: 28 },
                    { role: "HR Generalist",             candidates: 105, status: "Reviewing",    progress: 55 },
                  ].map(({ role, candidates, status, progress }) => (
                    <div key={role} className="p-4 rounded-xl" style={{ background: "var(--background)", border: "1px solid var(--border)" }}>
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="font-semibold" style={{ fontSize: "0.875rem" }}>{role}</p>
                          <p className="mt-0.5" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{candidates} applicants</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full" style={{
                          fontSize: "0.6875rem",
                          background: "color-mix(in srgb, var(--primary) 10%, transparent)",
                          color: "var(--primary)",
                        }}>{status}</span>
                      </div>
                      <div className="admin-progress-track">
                        <div className="admin-progress-fill" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Text */}
            <div className="reveal">
              <span className="section-badge mb-5 inline-flex"><Briefcase size={11} /> Recruitment</span>
              <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.75rem, 3.5vw, 2.75rem)", fontWeight: 500, lineHeight: 1.1 }}>
                Hire faster with a built-in ATS
              </h2>
              <p className="mb-7" style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
                From job posting to signed offer letter — all in one place. Track applicants, schedule interviews, gather feedback, and transition new hires with zero data re-entry.
              </p>
              <ul className="flex flex-col gap-5 mb-8">
                {[
                  { title: "Multi-board job publishing", desc: "Post to your careers page and job boards with one click." },
                  { title: "Kanban applicant pipeline",  desc: "Visual drag-and-drop board to move candidates through stages." },
                  { title: "Automated offer letters",    desc: "Generate and e-sign offer letters directly inside the platform." },
                ].map(({ title, desc }) => (
                  <li key={title} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, #3b82f6 12%, transparent)" }}>
                      <Check size={12} className="text-blue-400" />
                    </div>
                    <div>
                      <p className="font-semibold" style={{ fontSize: "0.9rem" }}>{title}</p>
                      <p className="mt-0.5" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>{desc}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <Link href="/demo" className="btn-ghost inline-flex">
                Explore Recruitment <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          METRICS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{ padding: "5rem 0", background: "var(--surface)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {[
              { to: 40,  suffix: "%", label: "Reduction in HR admin time", color: "var(--primary)" },
              { to: 100, suffix: "%", label: "Payroll accuracy guarantee",  color: "#22c55e" },
              { to: 3,   suffix: "x", label: "Faster employee onboarding",  color: "#a855f7" },
              { to: 98,  suffix: "%", label: "Customer satisfaction rate",   color: "#f59e0b" },
            ].map(({ to, suffix, label, color }) => (
              <div key={label} className="reveal flex flex-col items-center gap-2">
                <h3 className="font-serif" style={{ fontSize: "clamp(2.25rem, 4vw, 3.5rem)", fontWeight: 500, color }}>
                  <AnimatedCounter to={to} suffix={suffix} />
                </h3>
                <p style={{ fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)" }}>
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          TESTIMONIALS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--background)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "520px", margin: "0 auto 4rem" }}>
            <span className="section-badge mb-4 inline-flex">Testimonials</span>
            <h2 className="font-serif mt-4" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              What HR leaders are saying
            </h2>
          </div>

          <div className="grid-testimonials gap-5">
            {[
              {
                quote: "WorkSyncPro replaced 4 separate tools we were juggling. Payroll alone saves us 2 full days every month-end. The mobile app is genuinely loved by our field team.",
                name: "Aisha Rahman", role: "Head of HR", company: "BuildCo Pakistan",
                initials: "AR", color: "var(--primary)",
              },
              {
                quote: "The tenant isolation architecture gave our CTO full confidence to sign off immediately. Enterprise-grade data security without the enterprise price tag. We onboarded 200 employees in a single weekend.",
                name: "James Liu", role: "COO", company: "FinEdge Solutions",
                initials: "JL", color: "#22c55e",
              },
              {
                quote: "Our HR team used to dread month-end. Now payroll just runs. The performance module has also transformed our appraisals — managers actually complete reviews on time.",
                name: "Priya Kapoor", role: "People Ops Manager", company: "QuantumHR",
                initials: "PK", color: "#a855f7",
              },
            ].map(({ quote, name, role, company, initials, color }) => (
              <div key={name} className="reveal reveal-scale lift rounded-2xl p-7 flex flex-col gap-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                <div className="flex gap-0.5">
                  {[...Array(5)].map((_, i) => <Star key={i} size={13} className="fill-yellow-400 text-yellow-400" />)}
                </div>
                <p className="flex-1" style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
                  &ldquo;{quote}&rdquo;
                </p>
                <div className="flex items-center gap-3 pt-4" style={{ borderTop: "1px solid var(--border)" }}>
                  <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold flex-shrink-0" style={{
                    fontSize: "0.7rem",
                    background: `color-mix(in srgb, ${color} 14%, transparent)`, color,
                  }}>{initials}</div>
                  <div>
                    <p className="font-semibold" style={{ fontSize: "0.875rem" }}>{name}</p>
                    <p style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{role} · {company}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          INTEGRATIONS
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{ padding: "5rem 0", background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "460px", margin: "0 auto 3rem" }}>
            <span className="section-badge mb-4 inline-flex"><Zap size={11} /> Integrations</span>
            <h2 className="font-serif mt-4 mb-3" style={{ fontSize: "clamp(1.5rem, 3vw, 2.25rem)", fontWeight: 500, lineHeight: 1.15 }}>
              Works with your existing stack
            </h2>
            <p style={{ fontSize: "1rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              Connect WorkSyncPro with the tools your team already uses.
            </p>
          </div>

          <div className="reveal" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: "0.75rem", maxWidth: "720px", margin: "0 auto" }}>
            {["Slack", "Google", "Outlook", "Xero", "QuickBooks", "Zapier", "Biometric+", "Stripe", "WhatsApp", "AWS", "Twilio", "REST API"].map(name => (
              <div key={name} className="lift flex flex-col items-center justify-center gap-2 py-4 px-2 rounded-xl" style={{
                background: "var(--background)", border: "1px solid var(--border)",
              }}>
                <div className="w-8 h-8 rounded-lg" style={{ background: "color-mix(in srgb, var(--primary) 10%, transparent)" }} />
                <span className="text-center" style={{ fontSize: "0.6875rem", fontWeight: 500, color: "var(--text-muted)" }}>{name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FAQ
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="section-responsive" style={{ padding: "6rem 0", background: "var(--background)" }}>
        <div className="container" style={{ maxWidth: "700px" }}>
          <div className="text-center reveal mb-12">
            <span className="section-badge mb-4 inline-flex">FAQ</span>
            <h2 className="font-serif mt-4" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              Frequently asked questions
            </h2>
          </div>

          <div className="reveal">
            {faqs.map(({ q, a }) => <FaqItem key={q} q={q} a={a} />)}
          </div>

          <div className="text-center mt-12 reveal">
            <p className="mb-4" style={{ fontSize: "0.875rem", color: "var(--text-muted)" }}>Still have questions?</p>
            <Link href="/demo" className="btn-ghost">
              Talk to our team <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          FINAL CTA
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{
        padding: "7rem 0", background: "var(--surface)",
        borderTop: "1px solid var(--border)",
        position: "relative", overflow: "hidden",
      }}>
        <div className="dot-grid" style={{ opacity: 0.04 }} />
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background: "radial-gradient(ellipse 70% 60% at 50% 50%, color-mix(in srgb, var(--primary) 10%, transparent), transparent 70%)",
        }} />

        <div className="container relative z-10 text-center" style={{ maxWidth: "800px" }}>
          <span className="section-badge mb-6 inline-flex">Get Started Today</span>
          <h2 className="font-serif mt-4 mb-6" style={{ fontSize: "clamp(2rem, 5vw, 4rem)", fontWeight: 500, lineHeight: 1.08 }}>
            Ready to transform your HR?
          </h2>
          <p className="mb-10 mx-auto" style={{
            fontSize: "1.125rem", color: "var(--text-muted)", lineHeight: 1.75, maxWidth: "34rem",
          }}>
            Join thousands of companies using WorkSyncPro to automate HR, run payroll on time, and give employees a self-service experience they love.
          </p>

          <div className="flex flex-col sm:flex-row justify-center items-center gap-4 mb-8">
            <Link href="/demo" className="btn-primary w-full sm:w-auto" style={{ fontSize: "1rem", padding: "1rem 2.25rem" }}>
              Start 14-Day Free Trial <ArrowRight size={16} />
            </Link>
            <Link href="/demo" className="btn-ghost w-full sm:w-auto flex items-center justify-center gap-2" style={{ fontSize: "1rem", padding: "1rem 2.25rem" }}>
              Book a Personalized Demo
            </Link>
          </div>

          <div className="flex flex-wrap justify-center items-center gap-x-6 gap-y-2" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
            <span className="flex items-center gap-1.5"><Shield size={13} /> SOC 2 Compliant</span>
            <span className="flex items-center gap-1.5"><Lock size={13} /> End-to-end Encrypted</span>
            <span className="flex items-center gap-1.5"><Globe size={13} /> GDPR Ready</span>
            <span className="flex items-center gap-1.5"><Check size={13} className="text-green-400" /> No credit card needed</span>
          </div>
        </div>
      </section>

    </main>
  )
}
