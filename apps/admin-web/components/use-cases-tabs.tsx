"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import {
  Rocket, Building2, TrendingUp, Globe, Laptop, Users, MapPin, ArrowRight, Check
} from "lucide-react"

const SIZES = [
  {
    id: "startup",
    name: "Startup",
    groupLabel: "startups",
    range: "1 – 50 employees",
    icon: Rocket,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 12%, transparent)",
    tagline: "Move fast without the HR headaches",
    desc: "Set up in hours, not weeks. OrbitaHR gives early-stage teams the HR infrastructure of an enterprise — at a price that makes sense for a growing company.",
    wins: [
      "Launch payroll in under an hour",
      "Digital offer letters & e-sign onboarding",
      "Leave policies that don't need an HR manager",
      "Org chart that actually updates itself",
    ],
  },
  {
    id: "small-business",
    name: "Small Business",
    groupLabel: "small businesses",
    range: "51 – 200 employees",
    icon: Building2,
    color: "#3b82f6",
    colorMix: "color-mix(in srgb, #3b82f6 12%, transparent)",
    tagline: "Stop being your own HR department",
    desc: "You've outgrown spreadsheets but don't need a full HR team. OrbitaHR automates the repetitive work so your managers can focus on growing the business.",
    wins: [
      "Attendance automation with biometric & mobile",
      "Manager self-service for approvals",
      "Payroll compliance without a payroll expert",
      "Performance reviews that actually get completed",
    ],
  },
  {
    id: "mid-market",
    name: "Mid-Market",
    groupLabel: "mid-market teams",
    range: "201 – 1,000 employees",
    icon: TrendingUp,
    color: "#a855f7",
    colorMix: "color-mix(in srgb, #a855f7 12%, transparent)",
    tagline: "Consolidate your HR stack",
    desc: "At this scale you're managing 4–6 different tools. OrbitaHR replaces them all — giving your HR team a single login, single database, and single source of truth.",
    wins: [
      "Replace your ATS, payroll, and HR tools in one move",
      "Multi-department role-based access control",
      "Advanced reporting for leadership dashboards",
      "OKR tracking across teams and departments",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    groupLabel: "enterprise teams",
    range: "1,000+ employees",
    icon: Globe,
    color: "#f59e0b",
    colorMix: "color-mix(in srgb, #f59e0b 12%, transparent)",
    tagline: "Enterprise power. SaaS simplicity.",
    desc: "Full tenant isolation, SSO, custom workflows, API-first integrations, and a dedicated success team. OrbitaHR scales with you — without the enterprise price shock.",
    wins: [
      "Fully isolated database per company",
      "SSO & advanced RBAC",
      "Dedicated onboarding & success manager",
      "Custom integrations via REST API & webhooks",
    ],
  },
]

const WORKFORCE_TYPES = [
  {
    id: "remote-teams",
    icon: Laptop,
    type: "Remote Teams",
    desc: "Manage distributed employees across time zones with timezone-aware scheduling, digital attendance, and async approvals.",
    highlights: ["Digital clock-in from anywhere", "Timezone-aware shift planning", "Async leave approval workflows", "Virtual onboarding checklists"],
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 12%, transparent)",
  },
  {
    id: "hybrid-teams",
    icon: Users,
    type: "Hybrid Teams",
    desc: "Track on-site vs remote days, manage hot-desking, and give employees flexibility while keeping HR data consistent.",
    highlights: ["Office day tracking", "Flexible work policy engine", "Blended attendance reports", "Self-service schedule requests"],
    color: "#3b82f6",
    colorMix: "color-mix(in srgb, #3b82f6 12%, transparent)",
  },
  {
    id: "on-site",
    icon: MapPin,
    type: "On-Site Workforce",
    desc: "Biometric devices, QR code stations, and GPS geofencing ensure accurate attendance for your office and factory floor employees.",
    highlights: ["Biometric device integration", "QR code clock-in stations", "GPS geofencing for sites", "Auto-calculated overtime"],
    color: "#22c55e",
    colorMix: "color-mix(in srgb, #22c55e 12%, transparent)",
  },
  {
    id: "global-teams",
    icon: Globe,
    type: "Global Teams",
    desc: "Pay employees in multiple currencies, comply with local tax laws, and manage cross-border hiring from a single platform.",
    highlights: ["Multi-currency payroll", "Per-country tax tables", "EOR & contractor support", "Localized leave policies"],
    color: "#f59e0b",
    colorMix: "color-mix(in srgb, #f59e0b 12%, transparent)",
  },
]

export function CompanySizeTabs() {
  const [activeSize, setActiveSize] = useState(0)

  /* Activate the right tab when page loads with a size hash */
  useEffect(() => {
    const hash = window.location.hash.replace("#", "")
    const idx = SIZES.findIndex(s => s.id === hash)
    if (idx >= 0) {
      setActiveSize(idx)
      setTimeout(() => {
        document.getElementById("size")?.scrollIntoView({ behavior: "smooth", block: "start" })
      }, 150)
    }
  }, [])

  return (
    <>
      {/* Tab buttons */}
      <div className="flex flex-wrap justify-center gap-2 mb-10 reveal">
        {SIZES.map(({ id, name, icon: Icon, color, colorMix }, i) => (
          <button
            key={id}
            onClick={() => setActiveSize(i)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all"
            style={{
              background: activeSize === i ? colorMix : "var(--background)",
              color: activeSize === i ? color : "var(--text-muted)",
              border: `1px solid ${activeSize === i ? `${color}40` : "var(--border)"}`,
              cursor: "pointer",
              transform: activeSize === i ? "scale(1.05)" : "scale(1)",
            }}
          >
            <Icon size={14} />
            {name}
          </button>
        ))}
      </div>

      {/* Active card — only one shown at a time */}
      {SIZES.map(({ id, name, groupLabel, range, icon: Icon, color, colorMix, tagline, desc, wins }, i) =>
        i !== activeSize ? null : (
          <div key={id} style={{
            maxWidth: "860px", margin: "0 auto",
            background: "var(--background)", border: "1px solid var(--border)",
            borderLeft: `4px solid ${color}`,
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
                    <p style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>{range}</p>
                  </div>
                </div>
                <p className="font-semibold mb-3" style={{ fontSize: "1.25rem", lineHeight: 1.3 }}>{tagline}</p>
                <p className="mb-6" style={{ fontSize: "0.9375rem", color: "var(--text-muted)", lineHeight: 1.75 }}>{desc}</p>
                <div className="flex flex-wrap gap-3">
                  <Link href="/demo" className="btn-primary" style={{ fontSize: "0.875rem", padding: "0.625rem 1.25rem" }}>
                    Book a Demo <ArrowRight size={14} />
                  </Link>
                  <Link href="/pricing" className="btn-ghost" style={{ fontSize: "0.875rem", padding: "0.625rem 1.25rem" }}>
                    View Pricing
                  </Link>
                </div>
              </div>

              {/* Right — wins checklist */}
              <div style={{ background: colorMix, borderRadius: "1rem", padding: "1.5rem", border: `1px solid ${color}20` }}>
                <p className="font-semibold mb-4" style={{ fontSize: "0.8125rem", color, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  Why {groupLabel} choose OrbitaHR
                </p>
                <ul className="flex flex-col gap-3">
                  {wins.map(w => (
                    <li key={w} className="flex items-start gap-3">
                      <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: `${color}25`, color }}>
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
      )}
    </>
  )
}

export function WorkforceTypeTabs() {
  const [activeWorkforce, setActiveWorkforce] = useState(0)

  return (
    <>
      {/* Tab buttons */}
      <div className="flex flex-wrap justify-center gap-2 mb-10 reveal">
        {WORKFORCE_TYPES.map(({ id, type, icon: Icon, color, colorMix }, i) => (
          <button
            key={id}
            onClick={() => setActiveWorkforce(i)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all"
            style={{
              background: activeWorkforce === i ? colorMix : "var(--background)",
              color: activeWorkforce === i ? color : "var(--text-muted)",
              border: `1px solid ${activeWorkforce === i ? `${color}40` : "var(--border)"}`,
              cursor: "pointer",
              transform: activeWorkforce === i ? "scale(1.05)" : "scale(1)",
            }}
          >
            <Icon size={14} />
            {type}
          </button>
        ))}
      </div>

      {/* Active card — only one shown at a time */}
      {WORKFORCE_TYPES.map(({ id, icon: Icon, type, desc, highlights, color, colorMix }, i) =>
        i !== activeWorkforce ? null : (
          <div key={id} style={{
            maxWidth: "860px", margin: "0 auto",
            background: "var(--background)", border: "1px solid var(--border)",
            borderLeft: `4px solid ${color}`,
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
                  <p className="font-bold" style={{ fontSize: "1.25rem", color: "var(--text-primary)" }}>{type}</p>
                </div>
                <p className="mb-6" style={{ fontSize: "0.9375rem", color: "var(--text-muted)", lineHeight: 1.75 }}>{desc}</p>
                <div className="flex flex-wrap gap-3">
                  <Link href="/demo" className="btn-primary" style={{ fontSize: "0.875rem", padding: "0.625rem 1.25rem" }}>
                    Book a Demo <ArrowRight size={14} />
                  </Link>
                  <Link href="/pricing" className="btn-ghost" style={{ fontSize: "0.875rem", padding: "0.625rem 1.25rem" }}>
                    View Pricing
                  </Link>
                </div>
              </div>

              {/* Right — highlights checklist */}
              <div style={{ background: colorMix, borderRadius: "1rem", padding: "1.5rem", border: `1px solid ${color}20` }}>
                <p className="font-semibold mb-4" style={{ fontSize: "0.8125rem", color, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  Key features for {type}
                </p>
                <ul className="flex flex-col gap-3">
                  {highlights.map(h => (
                    <li key={h} className="flex items-start gap-3">
                      <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: `${color}25`, color }}>
                        <Check size={11} />
                      </div>
                      <span style={{ fontSize: "0.9rem", color: "var(--text-primary)", lineHeight: 1.6 }}>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )
      )}
    </>
  )
}
