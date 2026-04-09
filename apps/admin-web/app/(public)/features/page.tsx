"use client"

import { useEffect } from "react"
import Link from "next/link"
import {
  ArrowRight,
  Users,
  Clock,
  DollarSign,
  FolderKanban,
  Globe,
  Zap,
  FileText,
  BarChart3,
  Settings,
  Calendar,
  Shield,
  Bell,
  Download,
  PieChart,
  CheckSquare,
  UserPlus,
} from "lucide-react"

const modules = [
  {
    icon: Users,
    badge: "Core Module",
    title: "Employee Management",
    desc: "Complete employee lifecycle management — from onboarding to offboarding — with rich profiles, org charts, and granular access control.",
    cards: [
      { icon: FileText,   title: "Employee Profiles",    desc: "Full records including personal details, job roles, documents, emergency contacts, and employment history." },
      { icon: BarChart3,  title: "Org Chart",            desc: "Live visual hierarchy with reporting lines, department structure, and headcount analytics." },
      { icon: Settings,   title: "Role-Based Access",    desc: "Flexible RBAC for Admin, HR, Manager, and Employee — granular permissions down to individual fields." },
    ],
    alt: false,
  },
  {
    icon: Clock,
    badge: "Time & Attendance",
    title: "Attendance Tracking",
    desc: "Real-time workforce visibility with flexible check-in methods, automated overtime calculation, and export-ready reports.",
    cards: [
      { icon: Zap,        title: "Real-Time Check-In",   desc: "One-tap check-in/out via web or mobile. GPS-verified for remote and hybrid teams." },
      { icon: Calendar,   title: "Calendar View",        desc: "Monthly and weekly views showing present, absent, late, and on-leave employees at a glance." },
      { icon: Download,   title: "Export Reports",       desc: "One-click export to CSV or PDF. Auto-generate reports for payroll processing each cycle." },
    ],
    alt: true,
  },
  {
    icon: DollarSign,
    badge: "Finance & Payroll",
    title: "Payroll Management",
    desc: "Automated, compliance-ready payroll with flexible salary structures, tax calculations, and professional payslip generation.",
    cards: [
      { icon: Settings,   title: "Salary Configuration", desc: "Build any salary structure — base, allowances, deductions, bonuses — with formula-based rules." },
      { icon: Zap,        title: "1-Click Processing",   desc: "Automatic payroll run with attendance integration, tax deductions, and variance alerts." },
      { icon: FileText,   title: "Payslip Generation",   desc: "Branded, itemized payslips delivered to employees instantly with secure download." },
    ],
    alt: false,
  },
  {
    icon: FolderKanban,
    badge: "Collaboration",
    title: "Project Management",
    desc: "ClickUp-inspired workspace for tracking projects, tasks, and team progress — built directly into your HR platform.",
    cards: [
      { icon: CheckSquare, title: "Kanban Boards",       desc: "Drag-and-drop task boards with custom columns, labels, priorities, and due dates." },
      { icon: Calendar,    title: "Timeline / Gantt",    desc: "Visual project timelines with dependency tracking and milestone management." },
      { icon: Users,       title: "Team Collaboration",  desc: "Assign members, set deadlines, leave comments, and get notified on progress updates." },
    ],
    alt: true,
  },
  {
    icon: Globe,
    badge: "Recruitment",
    title: "Job Listing Management",
    desc: "End-to-end recruitment workflow — from posting jobs to tracking candidates — without switching to a separate ATS.",
    cards: [
      { icon: UserPlus,   title: "Job Postings",         desc: "Create branded job listings with rich descriptions, requirements, and application forms." },
      { icon: BarChart3,  title: "Applicant Pipeline",   desc: "Kanban-style pipeline tracking every candidate from apply to offer." },
      { icon: Bell,       title: "Automated Workflows",  desc: "Auto-send acknowledgements, rejection emails, and interview invites based on pipeline stage." },
    ],
    alt: false,
  },
  {
    icon: Zap,
    badge: "Time Off",
    title: "Leave Management",
    desc: "Streamlined leave requests with multi-level approval chains, accrual rules, and real-time balance tracking.",
    cards: [
      { icon: FileText,   title: "Leave Requests",       desc: "Employees request any leave type in seconds. Managers approve with one click." },
      { icon: Shield,     title: "Approval Workflows",   desc: "Configure multi-level approval chains with delegation and escalation rules." },
      { icon: PieChart,   title: "Balance Tracking",     desc: "Live leave balances per employee, with accrual history and carry-forward rules." },
    ],
    alt: true,
  },
]

export default function FeaturesPage() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal")
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("visible") }),
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <>
      {/* ── HERO ── */}
      <section className="relative overflow-hidden bg-slate-950 pt-24 pb-24 lg:pt-32 lg:pb-28">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-500 opacity-[0.08] blur-3xl" />
        <div className="pointer-events-none absolute right-0 bottom-0 h-64 w-64 rounded-full bg-teal-400 opacity-[0.05] blur-3xl" />

        <div className="container relative z-10 text-center">
          <div className="hero-badge mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-1.5 text-sm font-medium text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Complete Feature Set
          </div>
          <h1 className="hero-title mx-auto max-w-4xl font-serif text-5xl font-bold leading-tight text-white lg:text-6xl">
            The complete HR toolkit,{" "}
            <span className="bg-linear-to-r from-emerald-300 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              in one platform
            </span>
          </h1>
          <p className="hero-sub mx-auto mt-6 max-w-2xl text-xl leading-relaxed text-slate-400">
            Every module your HR team needs — deeply integrated, beautifully designed, and built to scale from 5 to 5,000 employees.
          </p>

          {/* Module pills */}
          <div className="hero-cta mt-10 flex flex-wrap justify-center gap-2">
            {modules.map((m) => (
              <span
                key={m.title}
                className="rounded-full border border-slate-700 bg-slate-800/60 px-3 py-1 text-xs font-medium text-slate-300"
              >
                {m.title}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── MODULE SECTIONS ── */}
      {modules.map((mod, mi) => (
        <section
          key={mod.title}
          className={`py-24 ${mod.alt ? "bg-gray-50" : "bg-white"}`}
        >
          <div className="container">
            {/* Section header */}
            <div className="reveal mb-14 text-center">
              <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
                {mod.badge}
              </span>
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100">
                <mod.icon className="h-8 w-8 text-emerald-600" />
              </div>
              <h2 className="font-serif text-4xl font-bold text-gray-900 lg:text-5xl">{mod.title}</h2>
              <p className="mx-auto mt-4 max-w-2xl text-xl text-gray-500">{mod.desc}</p>
            </div>

            {/* Sub-feature cards */}
            <div className="grid gap-6 md:grid-cols-3">
              {mod.cards.map((card, ci) => (
                <div
                  key={card.title}
                  className="reveal group cursor-default rounded-2xl border border-gray-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-xl hover:shadow-emerald-50"
                  style={{ transitionDelay: `${ci * 80}ms` }}
                >
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 transition-all duration-300 group-hover:scale-110 group-hover:bg-emerald-100">
                    <card.icon className="h-5 w-5 text-emerald-600" />
                  </div>
                  <h3 className="mb-2 font-semibold text-gray-900">{card.title}</h3>
                  <p className="text-sm leading-relaxed text-gray-500">{card.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}

      {/* ── PLATFORM HIGHLIGHTS ── */}
      <section className="bg-white py-24">
        <div className="container">
          <div className="reveal mb-16 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
              Platform
            </span>
            <h2 className="font-serif text-4xl font-bold text-gray-900 lg:text-5xl">
              Built for reliability &amp; scale
            </h2>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              { icon: Shield,  title: "Enterprise Security",   desc: "JWT auth, RBAC, data encryption at rest and in transit. SOC 2 Type II certified." },
              { icon: Zap,     title: "99.9% Uptime SLA",      desc: "Built on redundant infrastructure with automatic failover and real-time monitoring." },
              { icon: BarChart3, title: "Advanced Analytics",  desc: "Real-time dashboards and exportable reports for every module on the platform." },
            ].map((item, i) => (
              <div
                key={item.title}
                className="reveal group rounded-2xl border border-gray-200 bg-white p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-xl hover:shadow-emerald-50"
                style={{ transitionDelay: `${i * 100}ms` }}
              >
                <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 transition-all duration-300 group-hover:scale-110 group-hover:bg-emerald-100">
                  <item.icon className="h-6 w-6 text-emerald-600" />
                </div>
                <h3 className="mb-2 font-semibold text-gray-900">{item.title}</h3>
                <p className="text-sm leading-relaxed text-gray-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="relative overflow-hidden bg-slate-950 py-24">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.12)_0%,transparent_70%)]" />
        <div className="container relative z-10">
          <div className="reveal mx-auto max-w-2xl text-center">
            <h2 className="font-serif text-4xl font-bold text-white lg:text-5xl">
              Experience every feature, live
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-xl text-slate-400">
              Get a personalized walkthrough of the features most relevant to your team.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/demo"
                className="group inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-8 py-4 text-lg font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-400 hover:shadow-2xl hover:shadow-emerald-500/30"
              >
                Request a Demo
                <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 text-lg font-semibold text-slate-400 transition-colors hover:text-white"
              >
                View pricing
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
