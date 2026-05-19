"use client"

import {
  ArrowRight, BarChart3, Briefcase, Building2, Check, CheckCircle2,
  Clock, FileText, Globe, Laptop, MapPin, Rocket, Shield, Star,
  Target, TrendingUp, Users, Wrench, Zap,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

function useScrollReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal, .reveal-scale")
    const io = new IntersectionObserver(
      entries => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target) }
      }),
      { threshold: 0.08 }
    )
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [])
}

/* ── Data ──────────────────────────────────────────────────── */
const SIZES = [
  {
    name: "Startup",
    range: "1 – 50 employees",
    icon: Rocket,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 12%, transparent)",
    tagline: "Move fast without the HR headaches",
    desc: "Set up in hours, not weeks. WorkSyncPro gives early-stage teams the HR infrastructure of an enterprise — at a price that makes sense for a growing company.",
    wins: [
      "Launch payroll in under an hour",
      "Digital offer letters & e-sign onboarding",
      "Leave policies that don't need an HR manager",
      "Org chart that actually updates itself",
    ],
  },
  {
    name: "Small Business",
    range: "51 – 200 employees",
    icon: Building2,
    color: "#3b82f6",
    colorMix: "color-mix(in srgb, #3b82f6 12%, transparent)",
    tagline: "Stop being your own HR department",
    desc: "You've outgrown spreadsheets but don't need a full HR team. WorkSyncPro automates the repetitive work so your managers can focus on growing the business.",
    wins: [
      "Attendance automation with biometric & mobile",
      "Manager self-service for approvals",
      "Payroll compliance without a payroll expert",
      "Performance reviews that actually get completed",
    ],
  },
  {
    name: "Mid-Market",
    range: "201 – 1,000 employees",
    icon: TrendingUp,
    color: "#a855f7",
    colorMix: "color-mix(in srgb, #a855f7 12%, transparent)",
    tagline: "Consolidate your HR stack",
    desc: "At this scale you're managing 4–6 different tools. WorkSyncPro replaces them all — giving your HR team a single login, single database, and single source of truth.",
    wins: [
      "Replace your ATS, payroll, and HR tools in one move",
      "Multi-department role-based access control",
      "Advanced reporting for leadership dashboards",
      "OKR tracking across teams and departments",
    ],
  },
  {
    name: "Enterprise",
    range: "1,000+ employees",
    icon: Globe,
    color: "#f59e0b",
    colorMix: "color-mix(in srgb, #f59e0b 12%, transparent)",
    tagline: "Enterprise power. SaaS simplicity.",
    desc: "Full tenant isolation, SSO, custom workflows, API-first integrations, and a dedicated success team. WorkSyncPro scales with you — without the enterprise price shock.",
    wins: [
      "Fully isolated database per company",
      "SSO & advanced RBAC",
      "Dedicated onboarding & success manager",
      "Custom integrations via REST API & webhooks",
    ],
  },
]

const INDUSTRIES = [
  { icon: Laptop,    name: "Tech & SaaS",       desc: "Remote-friendly HR for engineering-led companies." },
  { icon: Briefcase, name: "E-commerce",          desc: "Manage seasonal headcount and shift workers at scale." },
  { icon: Wrench,    name: "Construction",        desc: "GPS attendance for distributed field crews." },
  { icon: Star,      name: "Hospitality",         desc: "Shift scheduling and tips management for hotels and restaurants." },
  { icon: FileText,  name: "Education",            desc: "Faculty contracts, leaves, and performance reviews." },
  { icon: Shield,    name: "Healthcare",           desc: "Credential tracking and compliance for clinical staff." },
  { icon: Zap,       name: "Manufacturing",        desc: "Factory floor attendance and safety training records." },
  { icon: BarChart3, name: "Financial Services",   desc: "Audit-ready records and strict access control." },
  { icon: Globe,     name: "Non-Profit / NGO",     desc: "Donor-funded payroll management and volunteer tracking." },
  { icon: TrendingUp,name: "IT & Consulting",      desc: "Utilization tracking and project-based timesheets." },
  { icon: Building2, name: "Pharmaceuticals",      desc: "SOC 2 compliant data handling and training records." },
  { icon: Users,     name: "Staffing & Recruiting",desc: "Manage high-volume hiring pipelines with the built-in ATS." },
]

const WORKFORCE_TYPES = [
  {
    icon: Laptop,
    type: "Remote Teams",
    desc: "Manage distributed employees across time zones with timezone-aware scheduling, digital attendance, and async approvals.",
    highlights: ["Digital clock-in from anywhere", "Timezone-aware shift planning", "Async leave approval workflows", "Virtual onboarding checklists"],
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 12%, transparent)",
  },
  {
    icon: Users,
    type: "Hybrid Teams",
    desc: "Track on-site vs remote days, manage hot-desking, and give employees flexibility while keeping HR data consistent.",
    highlights: ["Office day tracking", "Flexible work policy engine", "Blended attendance reports", "Self-service schedule requests"],
    color: "#3b82f6",
    colorMix: "color-mix(in srgb, #3b82f6 12%, transparent)",
  },
  {
    icon: MapPin,
    type: "On-Site Workforce",
    desc: "Biometric devices, QR code stations, and GPS geofencing ensure accurate attendance for your office and factory floor employees.",
    highlights: ["Biometric device integration", "QR code clock-in stations", "GPS geofencing for sites", "Auto-calculated overtime"],
    color: "#22c55e",
    colorMix: "color-mix(in srgb, #22c55e 12%, transparent)",
  },
  {
    icon: Globe,
    type: "Global Teams",
    desc: "Pay employees in multiple currencies, comply with local tax laws, and manage cross-border hiring from a single platform.",
    highlights: ["Multi-currency payroll", "Per-country tax tables", "EOR & contractor support", "Localized leave policies"],
    color: "#f59e0b",
    colorMix: "color-mix(in srgb, #f59e0b 12%, transparent)",
  },
]

/* ════════════════════════════════════════════════════════════
   PAGE
════════════════════════════════════════════════════════════ */
export default function UseCasesPage() {
  useScrollReveal()
  const [activeSize, setActiveSize] = useState(0)

  return (
    <main style={{ background: "var(--background)", color: "var(--text-primary)", overflowX: "hidden" }}>

      {/* ── Hero ──────────────────────────────────────────────── */}
      <section style={{
        paddingTop: "8rem", paddingBottom: "5rem",
        position: "relative", overflow: "hidden", textAlign: "center",
      }}>
        <div className="dot-grid" />
        <div style={{
          position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)",
          width: "min(700px, 120vw)", height: "400px",
          background: "radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",
          filter: "blur(40px)", opacity: 0.8, pointerEvents: "none",
        }} />

        <div className="container" style={{ position: "relative", zIndex: 10, maxWidth: "740px" }}>
          <div className="hero-badge flex justify-center mb-5">
            <span className="section-badge"><span className="pulse-dot" /> Built for Every Team</span>
          </div>
          <h1 className="hero-title font-serif" style={{
            fontSize: "clamp(2.25rem, 5.5vw, 4.25rem)",
            lineHeight: 1.07, fontWeight: 500, letterSpacing: "-0.025em",
            margin: "0 auto 1.25rem",
          }}>
            WorkSyncPro works for{" "}
            <span className="shimmer-text">your kind of team</span>
          </h1>
          <p className="hero-sub" style={{
            fontSize: "clamp(1rem, 2vw, 1.2rem)", color: "var(--text-muted)",
            maxWidth: "34rem", margin: "0 auto 2.5rem", lineHeight: 1.75,
          }}>
            Whether you&apos;re a 10-person startup or a 10,000-person enterprise — in tech, construction, healthcare, or retail — WorkSyncPro adapts to how you work.
          </p>
          <div className="hero-cta flex flex-wrap justify-center gap-3">
            {["By Company Size", "By Industry", "By Workforce Type"].map((label, i) => (
              <a key={label} href={`#${["size", "industry", "workforce"][i]}`}
                className="btn-ghost text-sm"
                style={{ padding: "0.5rem 1.25rem", textDecoration: "none" }}>
                {label}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          BY COMPANY SIZE
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="size" style={{ padding: "6rem 0", background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "560px", margin: "0 auto 3.5rem" }}>
            <span className="section-badge mb-4 inline-flex"><Building2 size={11} /> By Company Size</span>
            <h2 className="font-serif mt-4 mb-3" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              Scales with you from day one
            </h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              The same platform powers a 12-person startup and a 5,000-employee enterprise. Pick your stage below.
            </p>
          </div>

          {/* Size tabs */}
          <div className="flex flex-wrap justify-center gap-2 mb-10 reveal">
            {SIZES.map(({ name, icon: Icon, color, colorMix }, i) => (
              <button
                key={name}
                onClick={() => setActiveSize(i)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all"
                style={{
                  background: activeSize === i ? colorMix : "var(--background)",
                  color: activeSize === i ? color : "var(--text-muted)",
                  border: `1px solid ${activeSize === i ? `${color}40` : "var(--border)"}`,
                  cursor: "pointer",
                  transform: activeSize === i ? "scale(1.04)" : "scale(1)",
                }}
              >
                <Icon size={14} />
                {name}
              </button>
            ))}
          </div>

          {/* Active size card */}
          {SIZES.map(({ name, range, icon: Icon, color, colorMix, tagline, desc, wins }, i) => (
            i !== activeSize ? null : (
              <div key={name} className="reveal" style={{
                maxWidth: "860px", margin: "0 auto",
                background: "var(--background)", border: "1px solid var(--border)",
                borderRadius: "1.5rem", padding: "2.5rem",
                boxShadow: `0 20px 60px -12px ${color}20`,
              }}>
                <div className="grid-feature-row gap-12">
                  {/* Left */}
                  <div>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: colorMix, color }}>
                        <Icon size={24} />
                      </div>
                      <div>
                        <p className="font-bold" style={{ fontSize: "1.25rem", color: "var(--text-primary)" }}>{name}</p>
                        <p style={{ fontSize: "0.8125rem", color: "var(--text-muted)", fontFamily: "'JetBrains Mono', monospace" }}>{range}</p>
                      </div>
                    </div>
                    <p className="font-semibold mb-3" style={{ fontSize: "1.25rem", lineHeight: 1.3 }}>{tagline}</p>
                    <p className="mb-6" style={{ fontSize: "0.9375rem", color: "var(--text-muted)", lineHeight: 1.75 }}>{desc}</p>
                    <div className="flex gap-3">
                      <Link href="/demo" className="btn-primary" style={{ fontSize: "0.875rem", padding: "0.625rem 1.25rem" }}>
                        Get Started <ArrowRight size={14} />
                      </Link>
                      <Link href="/pricing" className="btn-ghost" style={{ fontSize: "0.875rem", padding: "0.625rem 1.25rem" }}>
                        View Pricing
                      </Link>
                    </div>
                  </div>

                  {/* Right — wins */}
                  <div style={{
                    background: colorMix,
                    borderRadius: "1rem", padding: "1.5rem",
                    border: `1px solid ${color}20`,
                  }}>
                    <p className="font-semibold mb-4" style={{ fontSize: "0.875rem", color }}>What makes WorkSyncPro perfect for {name}s</p>
                    <ul className="flex flex-col gap-3">
                      {wins.map(w => (
                        <li key={w} className="flex items-start gap-3">
                          <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: `${color}20`, color }}>
                            <Check size={11} />
                          </div>
                          <span style={{ fontSize: "0.9rem", color: "var(--text-primary)", lineHeight: 1.6 }}>{w}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )
          ))}
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          BY INDUSTRY
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="industry" style={{ padding: "6rem 0", background: "var(--background)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "560px", margin: "0 auto 3.5rem" }}>
            <span className="section-badge mb-4 inline-flex"><Briefcase size={11} /> By Industry</span>
            <h2 className="font-serif mt-4 mb-3" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              Built for your sector
            </h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              WorkSyncPro ships with pre-configured templates, compliance rules, and workflows for 12+ industries.
            </p>
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 240px), 1fr))",
            gap: "1rem",
          }}>
            {INDUSTRIES.map(({ icon: Icon, name, desc }, i) => (
              <div
                key={name}
                className="reveal lift rounded-2xl p-5 flex flex-col gap-3"
                style={{
                  background: "var(--surface)", border: "1px solid var(--border)",
                  transitionDelay: `${(i % 4) * 60}ms`,
                }}
              >
                <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{
                  background: "var(--primary-glow)", color: "var(--primary)",
                }}>
                  <Icon size={17} />
                </div>
                <div>
                  <p className="font-semibold mb-1" style={{ fontSize: "0.9375rem" }}>{name}</p>
                  <p style={{ fontSize: "0.8125rem", color: "var(--text-muted)", lineHeight: 1.65 }}>{desc}</p>
                </div>
                <Link
                  href="/demo"
                  className="flex items-center gap-1 text-xs font-medium mt-auto transition-all hover:gap-2"
                  style={{ color: "var(--primary)", textDecoration: "none" }}
                >
                  Learn more <ArrowRight size={11} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          BY WORKFORCE TYPE
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="workforce" style={{ padding: "6rem 0", background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "560px", margin: "0 auto 3.5rem" }}>
            <span className="section-badge mb-4 inline-flex"><Users size={11} /> By Workforce Type</span>
            <h2 className="font-serif mt-4 mb-3" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              Wherever your people work
            </h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              Remote, hybrid, on-site, or global — WorkSyncPro adapts to how your team is structured, not the other way around.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {WORKFORCE_TYPES.map(({ icon: Icon, type, desc, highlights, color, colorMix }, i) => (
              <div
                key={type}
                className="reveal lift rounded-2xl p-7 flex flex-col gap-5"
                style={{
                  background: "var(--background)", border: "1px solid var(--border)",
                  transitionDelay: `${(i % 2) * 100}ms`,
                }}
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: colorMix, color }}>
                    <Icon size={22} />
                  </div>
                  <h3 className="font-semibold" style={{ fontSize: "1.125rem" }}>{type}</h3>
                </div>
                <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", lineHeight: 1.75 }}>{desc}</p>
                <ul className="flex flex-col gap-2.5">
                  {highlights.map(h => (
                    <li key={h} className="flex items-center gap-2.5">
                      <CheckCircle2 size={14} style={{ color, flexShrink: 0 }} />
                      <span style={{ fontSize: "0.875rem" }}>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          CUSTOMER PROOF STRIP
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{ padding: "4rem 0", background: "var(--background)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              { val: "5,000+", label: "Companies worldwide" },
              { val: "12+",    label: "Industries served" },
              { val: "165+",   label: "Countries supported" },
              { val: "4.8★",   label: "Average rating" },
            ].map(({ val, label }) => (
              <div key={label} className="reveal">
                <p className="font-serif mb-1" style={{ fontSize: "clamp(1.75rem, 3vw, 2.5rem)", fontWeight: 500, color: "var(--primary)" }}>{val}</p>
                <p style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700, color: "var(--text-muted)" }}>{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────── */}
      <section style={{
        padding: "6rem 0", background: "var(--surface)",
        borderTop: "1px solid var(--border)",
        position: "relative", overflow: "hidden",
      }}>
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          background: "radial-gradient(ellipse 60% 55% at 50% 50%, color-mix(in srgb, var(--primary) 9%, transparent), transparent 70%)",
        }} />
        <div className="dot-grid" style={{ opacity: 0.04 }} />
        <div className="container relative z-10 text-center reveal" style={{ maxWidth: "680px" }}>
          <span className="section-badge mb-5 inline-flex">Not sure where to start?</span>
          <h2 className="font-serif mt-4 mb-5" style={{ fontSize: "clamp(1.875rem, 4vw, 3.25rem)", fontWeight: 500, lineHeight: 1.1 }}>
            Let us find the right fit for your team
          </h2>
          <p className="mb-8" style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
            Tell us about your team size and industry — we&apos;ll walk you through a personalised demo of the features that matter most to you.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link href="/demo" className="btn-primary w-full sm:w-auto" style={{ fontSize: "1rem", padding: "0.9375rem 2rem" }}>
              Book a Personalised Demo <ArrowRight size={15} />
            </Link>
            <Link href="/pricing" className="btn-ghost w-full sm:w-auto flex items-center justify-center gap-2" style={{ fontSize: "1rem", padding: "0.9375rem 2rem" }}>
              View Pricing Plans
            </Link>
          </div>
          <p className="mt-6 flex flex-wrap justify-center items-center gap-4" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
            <span className="flex items-center gap-1.5"><Check size={13} className="text-green-400" /> 14-day free trial</span>
            <span className="flex items-center gap-1.5"><Shield size={13} /> No credit card required</span>
            <span className="flex items-center gap-1.5"><Zap size={13} /> Set up in under 48 hours</span>
          </p>
        </div>
      </section>

    </main>
  )
}
