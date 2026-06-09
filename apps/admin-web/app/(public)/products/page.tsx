"use client"

import {
  Activity, ArrowRight, Award, BarChart3, Briefcase, Calendar,
  Check, CheckCircle2, Clock, CreditCard, FileText, Globe, LayoutDashboard,
  LogOut, Megaphone, MessageSquare, Scan, Settings, Shield, Star,
  Target, TrendingUp, UserPlus, Users, Zap, Heart, Layers
} from "lucide-react"

import Link from "next/link"
import { useEffect } from "react"
import type { Metadata } from "next"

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

/* ── Module data ───────────────────────────────────────────── */
const MODULES = [
  {
    id: "core-hr",
    label: "Core HR",
    icon: Users,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 12%, transparent)",
    headline: "One source of truth for your entire workforce",
    sub: "Maintain rich employee records, visualize your org structure, and store every document securely — all from a single, unified database.",
    features: [
      { icon: Activity,      name: "Live Dashboard",       desc: "Real-time metrics on headcount, attendance, and payroll at a glance." },
      { icon: Users,         name: "Employee Directory",    desc: "Searchable, filterable profiles with custom fields and role history." },
      { icon: LayoutDashboard,name: "Organization Chart",  desc: "Interactive hierarchy map that auto-updates as your team changes." },
      { icon: UserPlus,      name: "Employee Self-Service", desc: "Employees update their own profiles, download docs, and view history." },
      { icon: Users,         name: "Team View",             desc: "Managers see their department's schedule, leave, and performance in one pane." },
      { icon: FileText,      name: "Document Vault",        desc: "Encrypted storage for contracts, NDAs, and policies with e-signature support." },
      { icon: Settings,      name: "Asset Management",      desc: "Track company equipment assignments from laptops to access cards." },
      { icon: Globe,         name: "Global Compliance & Visas", desc: "Manage legal entities, track visa expirations, and audit GDPR rights requests." },
    ],
  },
  {
    id: "time-leave",
    label: "Time & Leave",
    icon: Clock,
    color: "#3b82f6",
    colorMix: "color-mix(in srgb, #3b82f6 12%, transparent)",
    headline: "Time tracking that works in the real world",
    sub: "Whether your team is on-site, hybrid, or fully remote — WorkSyncPro captures every clock-in accurately and manages leave without the spreadsheets.",
    features: [
      { icon: Clock,    name: "GPS Attendance",    desc: "Geofenced mobile clock-in/out. Know who's on site — always." },
      { icon: Scan,     name: "QR & Biometric",    desc: "Touch-free clock-in via QR code or biometric device integration." },
      { icon: Calendar, name: "Leave Management",  desc: "Multi-policy leave engine with auto-accruals, carry-overs, and approval chains." },
      { icon: FileText, name: "Timesheets",         desc: "Project-level hour logging with manager review and export to payroll." },
      { icon: Clock,    name: "Shift Scheduling",   desc: "Drag-and-drop roster builder with conflict detection and SMS notifications." },
      { icon: Clock,    name: "Overtime Approval",  desc: "Configurable OT rules with one-click approval workflows." },
    ],
  },
  {
    id: "payroll",
    label: "Payroll",
    icon: CreditCard,
    color: "#22c55e",
    colorMix: "color-mix(in srgb, #22c55e 12%, transparent)",
    headline: "Payroll that runs itself — accurately, every time",
    sub: "Stop manually computing payroll. WorkSyncPro pulls attendance, leave, and expense data automatically, applies your tax rules, and generates payslips in one click.",
    features: [
      { icon: CreditCard, name: "Payroll Processing",     desc: "Salary, allowances, deductions, and net-pay computed in seconds." },
      { icon: FileText,   name: "Payslip Generation",     desc: "Branded, itemized payslips delivered to employees automatically." },
      { icon: Globe,      name: "Multi-Currency Support",  desc: "Pay local and international employees in their native currencies." },
      { icon: Shield,     name: "Tax Compliance",          desc: "Configurable tax tables for local compliance. Always up to date." },
      { icon: Award,      name: "Benefits Administration", desc: "Health, retirement, and custom benefit tracking with cost reports." },
      { icon: FileText,   name: "Expense Management",      desc: "Employee expense submissions with receipt OCR and approval routing." },
      { icon: CreditCard, name: "Leave Encashment",        desc: "Auto-calculate and pay out unused leave balances on termination." },
    ],
  },
  {
    id: "talent",
    label: "Talent & Performance",
    icon: Target,
    color: "#a855f7",
    colorMix: "color-mix(in srgb, #a855f7 12%, transparent)",
    headline: "Build a high-performance culture, systematically",
    sub: "From OKR-setting to 360° reviews and pulse surveys — WorkSyncPro gives managers and HR the tools to develop people, not just measure them.",
    features: [
      { icon: Target,      name: "Performance Reviews",   desc: "Structured appraisal cycles with self-assessment and manager scoring." },
      { icon: TrendingUp,  name: "OKR / Goal Tracking",   desc: "Cascading objectives from company to individual with real-time progress." },
      { icon: Activity,    name: "Pulse Surveys",          desc: "Anonymous micro-surveys to measure engagement and catch issues early." },
      { icon: TrendingUp,  name: "Succession Planning",    desc: "Identify and develop high-potential employees for key roles." },
      { icon: Layers,      name: "Workforce Planning",     desc: "Model organizational structures in sandbox scenarios and manage headcount budgets." },
      { icon: Heart,       name: "Wellness & Engagement",  desc: "Manage health initiatives, track wellness goals, and aggregate wellness surveys." },
      { icon: Shield,      name: "Disciplinary Actions",   desc: "Formal warning management with digital sign-off and audit trail." },
      { icon: Award,       name: "Recognition & Badges",   desc: "Peer-to-peer recognition that feeds into performance records." },
    ],
  },
  {
    id: "recruitment",
    label: "Recruitment",
    icon: Briefcase,
    color: "#f59e0b",
    colorMix: "color-mix(in srgb, #f59e0b 12%, transparent)",
    headline: "Hire faster without losing quality",
    sub: "A full ATS built into your HRMS — post jobs, track candidates, schedule interviews, and transition new hires into HR with zero data re-entry.",
    features: [
      { icon: Briefcase,  name: "Job Board Publishing",   desc: "Post to your branded careers page and external boards simultaneously." },
      { icon: Users,      name: "Applicant Tracking",     desc: "Kanban pipeline from applied to hired — with stage-specific automations." },
      { icon: Calendar,   name: "Interview Scheduling",   desc: "Calendar integration for Google/Outlook with automated candidate reminders." },
      { icon: FileText,   name: "Offer Letter Automation",desc: "Generate, customise, and e-sign offer letters inside the platform." },
      { icon: UserPlus,   name: "Onboarding Tasks",       desc: "Automated checklists for IT setup, paperwork, and team introductions." },
      { icon: LogOut,     name: "Employee Offboarding",   desc: "Structured exit workflows with knowledge transfer and clearance tracking." },
    ],
  },
  {
    id: "productivity",
    label: "Productivity",
    icon: MessageSquare,
    color: "#ec4899",
    colorMix: "color-mix(in srgb, #ec4899 12%, transparent)",
    headline: "Built-in collaboration — no Slack required",
    sub: "Give your team a place to communicate, collaborate, and stay aligned — right inside the HRMS they're already using every day.",
    features: [
      { icon: Briefcase,    name: "Project Management",      desc: "Assign projects, set deadlines, and track completion rates by team." },
      { icon: CheckCircle2, name: "Task Management",          desc: "Personal and shared task lists with priority flags and due dates." },
      { icon: MessageSquare,name: "Internal Messaging",       desc: "Direct messages and group channels for departments and teams." },
      { icon: Megaphone,    name: "Company Announcements",   desc: "Broadcast news to all staff or specific groups with read receipts." },
      { icon: BookOpen,     name: "Knowledge Base (soon)",   desc: "Internal wiki for policies, SOPs, and company documentation." },
    ],
  },
  {
    id: "analytics",
    label: "Analytics & Admin",
    icon: BarChart3,
    color: "#f97316",
    colorMix: "color-mix(in srgb, #f97316 12%, transparent)",
    headline: "Data-driven decisions, not gut feelings",
    sub: "Every action in WorkSyncPro generates data. Our analytics layer turns that data into dashboards, exports, and insights that help you run HR more strategically.",
    features: [
      { icon: BarChart3, name: "HR Analytics Dashboard", desc: "Headcount, turnover, cost-per-hire, and 40+ more metrics visualized." },
      { icon: FileText,  name: "Custom Report Builder",  desc: "Drag-and-drop report editor with scheduled email delivery." },
      { icon: Shield,    name: "Audit Logs",              desc: "Immutable trail of every action for compliance and security reviews." },
      { icon: Settings,  name: "System Configuration",   desc: "Role-based access control, custom fields, and workflow configurator." },
      { icon: Globe,     name: "Multi-tenancy",           desc: "Each company gets an isolated DB — your data never touches another tenant." },
      { icon: Zap,       name: "Webhooks & API",          desc: "Connect any external tool via REST API or real-time webhooks." },
    ],
  },
] as const

/* ── Fake icon for BookOpen ─────────────────────────────────── */
function BookOpen(props: React.ComponentProps<typeof FileText>) {
  return <FileText {...props} />
}

function getFeatureSlug(name: string): string {
  const n = name.toLowerCase().trim()
  if (n.includes("directory")) return "employee-directory"
  if (n.includes("org chart") || n.includes("organization chart")) return "org-chart"
  if (n.includes("document vault") || n.includes("document management")) return "document-vault"
  if (n.includes("asset management")) return "asset-management"
  if (n.includes("global compliance")) return "global-compliance"
  if (n.includes("attendance")) return "attendance"
  if (n.includes("leave management")) return "leave-management"
  if (n.includes("scheduling")) return "shift-scheduling"
  if (n.includes("timesheets")) return "timesheets"
  if (n.includes("payroll")) return "payroll"
  if (n.includes("expense")) return "expense-management"
  if (n.includes("benefits")) return "benefits"
  if (n.includes("encashment")) return "leave-encashment"
  if (n.includes("performance reviews")) return "performance-reviews"
  if (n.includes("okr") || n.includes("goal tracking")) return "okr-tracking"
  if (n.includes("succession")) return "succession-planning"
  if (n.includes("workforce planning")) return "workforce-planning"
  if (n.includes("wellness")) return "wellness"
  if (n.includes("job postings") || n.includes("job board") || n.includes("ats")) return "job-postings"
  if (n.includes("analytics")) return "hr-analytics"
  
  // default fallback generated slug
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
}

/* ════════════════════════════════════════════════════════════
   PAGE
════════════════════════════════════════════════════════════ */
export default function ProductsPage() {
  useScrollReveal()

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

        <div className="container" style={{ position: "relative", zIndex: 10, maxWidth: "760px" }}>
          <div className="hero-badge flex justify-center mb-5">
            <span className="section-badge"><span className="pulse-dot" /> Full Platform Overview</span>
          </div>
          <h1 className="hero-title font-serif" style={{
            fontSize: "clamp(2.25rem, 5.5vw, 4.25rem)",
            lineHeight: 1.07, fontWeight: 500, letterSpacing: "-0.025em",
            margin: "0 auto 1.25rem",
          }}>
            Every HR workflow,{" "}
            <span className="shimmer-text">one platform</span>
          </h1>
          <p className="hero-sub" style={{
            fontSize: "clamp(1rem, 2vw, 1.2rem)", color: "var(--text-muted)",
            maxWidth: "34rem", margin: "0 auto 2.5rem", lineHeight: 1.75,
          }}>
            7 integrated modules. 40+ features. Zero context-switching. Explore everything WorkSyncPro can do for your team.
          </p>

          {/* Module jump-links */}
          <div className="hero-cta flex flex-wrap justify-center gap-2">
            {MODULES.map(({ id, label, icon: Icon, color, colorMix }) => (
              <a
                key={id}
                href={`#${id}`}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all hover:scale-105"
                style={{
                  background: colorMix, color,
                  border: `1px solid ${color}30`,
                  textDecoration: "none",
                }}
              >
                <Icon size={13} />
                {label}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stats strip ───────────────────────────────────────── */}
      <div style={{ background: "var(--surface)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)", padding: "1.5rem 0" }}>
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            {[
              { val: "7",   label: "Integrated Modules" },
              { val: "40+", label: "Features & Tools" },
              { val: "1",   label: "Unified Platform" },
              { val: "∞",   label: "Scalability" },
            ].map(({ val, label }) => (
              <div key={label}>
                <p className="font-serif" style={{ fontSize: "1.75rem", fontWeight: 500, color: "var(--primary)" }}>{val}</p>
                <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 600 }}>{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Module Sections ───────────────────────────────────── */}
      {MODULES.map(({ id, label, icon: Icon, color, colorMix, headline, sub, features }, mi) => (
        <section
          key={id}
          id={id}
          style={{
            padding: "6rem 0",
            background: mi % 2 === 0 ? "var(--background)" : "var(--surface)",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <div className="container">

            {/* Module header */}
            <div className="reveal flex flex-col items-start gap-4 mb-12" style={{ maxWidth: "680px" }}>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: colorMix, color }}>
                  <Icon size={22} />
                </div>
                <span className="section-badge" style={{ background: colorMix, color, borderColor: `${color}30` }}>
                  {label}
                </span>
              </div>
              <h2 className="font-serif" style={{
                fontSize: "clamp(1.75rem, 3.5vw, 2.75rem)",
                fontWeight: 500, lineHeight: 1.1, letterSpacing: "-0.02em",
              }}>
                {headline}
              </h2>
              <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.75 }}>{sub}</p>
            </div>

            {/* Feature grid */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))",
              gap: "1rem",
            }}>
              {features.map(({ icon: FIcon, name, desc }, fi) => {
                const slug = getFeatureSlug(name)
                return (
                  <Link
                    key={name}
                    href={`/products/${slug}`}
                    className="reveal lift group"
                    style={{
                      background: mi % 2 === 0 ? "var(--surface)" : "var(--background)",
                      border: "1px solid var(--border)",
                      borderRadius: "1rem",
                      padding: "1.375rem 1.25rem",
                      display: "flex", flexDirection: "column", gap: "0.75rem",
                      transitionDelay: `${(fi % 4) * 60}ms`,
                      textDecoration: "none",
                      color: "inherit",
                    }}
                  >
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: colorMix, color }}>
                      <FIcon size={17} />
                    </div>
                    <div>
                      <p className="font-semibold mb-1 group-hover:text-primary transition-colors" style={{ fontSize: "0.9375rem" }}>{name}</p>
                      <p style={{ fontSize: "0.8125rem", color: "var(--text-muted)", lineHeight: 1.65 }}>{desc}</p>
                    </div>
                    <div className="flex items-center gap-1.5 mt-auto pt-2" style={{ borderTop: "1px solid var(--border)" }}>
                      <CheckCircle2 size={12} style={{ color: "var(--primary)", flexShrink: 0 }} />
                      <span className="flex items-center gap-1 hover:text-primary transition-colors" style={{ fontSize: "0.6875rem", color: "var(--text-muted)", fontFamily: "'JetBrains Mono', monospace" }}>
                        View Details <ArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>

          </div>
        </section>
      ))}


      {/* ── Compare table teaser ──────────────────────────────── */}
      <section style={{ padding: "5rem 0", background: "var(--surface)" }}>
        <div className="container reveal" style={{ maxWidth: "680px", textAlign: "center" }}>
          <span className="section-badge mb-4 inline-flex"><Star size={11} /> All Plans Include</span>
          <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.5rem, 3vw, 2.5rem)", fontWeight: 500 }}>
            Everything, on every plan
          </h2>
          <p className="mb-8" style={{ fontSize: "1rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
            Unlike competitors that gate core features behind premium tiers, every WorkSyncPro plan includes all 7 modules. You scale on employee count, not feature access.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-10 text-left">
            {[
              "All 7 modules included", "Unlimited admins", "Mobile app access",
              "API & webhooks",         "Email support",    "SOC 2 compliant",
              "99.9% uptime SLA",       "Data export anytime", "No setup fees",
            ].map(item => (
              <div key={item} className="flex items-center gap-2" style={{ fontSize: "0.875rem" }}>
                <Check size={14} className="text-green-400 flex-shrink-0" /> {item}
              </div>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link href="/pricing" className="btn-primary">View Pricing Plans <ArrowRight size={15} /></Link>
            <Link href="/demo" className="btn-ghost">Book a Demo</Link>
          </div>
        </div>
      </section>

    </main>
  )
}
