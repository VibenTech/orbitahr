"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronRight,
  Clock,
  Globe,
  Shield,
  Star,
  Users,
  Zap,
  Mail,
  Phone,
  MapPin,
} from "lucide-react"

/* ─── Data ──────────────────────────────────────────────── */

const features = [
  {
    icon: Users,
    title: "Employee Management",
    desc: "Complete employee lifecycle with profiles, org charts, department structure, and role-based access control.",
  },
  {
    icon: Clock,
    title: "Attendance Tracking",
    desc: "Real-time check-in/out, GPS tracking, calendar views, and automated attendance reports.",
  },
  {
    icon: BarChart3,
    title: "Project Management",
    desc: "Kanban boards, task assignments, milestone tracking, and team collaboration — all in one place.",
  },
  {
    icon: Shield,
    title: "Payroll & Benefits",
    desc: "Automated payroll processing, flexible salary structures, tax calculations, and payslip generation.",
  },
  {
    icon: Globe,
    title: "Job Listing Management",
    desc: "Post jobs, manage applicants, track hiring pipelines, and automate your recruitment workflow.",
  },
  {
    icon: Zap,
    title: "Leave Management",
    desc: "Streamlined leave requests, multi-level approval workflows, and real-time balance tracking.",
  },
]

const stats = [
  { value: "10k+", label: "Organizations" },
  { value: "500k+", label: "Employees Managed" },
  { value: "99.9%", label: "Uptime SLA" },
  { value: "4.9★", label: "Customer Rating" },
]

const steps = [
  {
    num: "01",
    title: "Set Up Your Workspace",
    desc: "Create your organization in minutes. Import employees, define departments, and configure roles.",
  },
  {
    num: "02",
    title: "Configure HR Workflows",
    desc: "Set attendance rules, payroll settings, leave policies, and approval chains to match your company.",
  },
  {
    num: "03",
    title: "Empower Your Team",
    desc: "Employees self-serve on attendance, leaves, and payslips. Managers get real-time insights.",
  },
]

const testimonials = [
  {
    name: "Sarah Chen",
    role: "HR Director, TechFlow Inc.",
    quote:
      "WorkSyncPro transformed our HR operations completely. What used to take days now takes minutes. The payroll automation alone saves us 40+ hours per month.",
    stars: 5,
  },
  {
    name: "Marcus Rodriguez",
    role: "COO, BuildRight Solutions",
    quote:
      "We evaluated 12 HRMS tools before choosing WorkSyncPro. Nothing else comes close to this level of functionality and ease of use. ROI was immediate.",
    stars: 5,
  },
  {
    name: "Priya Nair",
    role: "People Ops, ScaleUp Corp",
    quote:
      "Best HR platform we've ever used. Clean interface, powerful features, and the customer support is exceptional. Highly recommended for any growing team.",
    stars: 5,
  },
]

const pricingPlans = [
  {
    name: "Starter",
    monthly: 29,
    annual: 23,
    description: "Perfect for small teams getting started",
    features: [
      "Up to 25 employees",
      "Basic attendance tracking",
      "Employee directory",
      "Leave management",
      "Email support",
    ],
    popular: false,
    cta: "demo",
  },
  {
    name: "Professional",
    monthly: 79,
    annual: 63,
    description: "Ideal for growing businesses",
    features: [
      "Up to 100 employees",
      "Advanced attendance & time tracking",
      "Project management",
      "Full payroll processing",
      "Job listing management",
      "Custom reports & API access",
      "Priority support",
    ],
    popular: true,
    cta: "demo",
  },
  {
    name: "Enterprise",
    monthly: null,
    annual: null,
    description: "For large organizations with custom needs",
    features: [
      "Unlimited employees",
      "Advanced analytics & insights",
      "Custom integrations & SSO",
      "Dedicated account manager",
      "24/7 phone support",
      "SLA guarantee",
      "White-label options",
    ],
    popular: false,
    cta: "contact",
  },
]

/* ─── Component ─────────────────────────────────────────── */

export default function WorkSyncProLanding() {
  const [annual, setAnnual] = useState(true)

  /* Scroll reveal */
  useEffect(() => {
    const els = document.querySelectorAll(".reveal")
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add("visible")
        }),
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <>
      {/* ═══════════════════════════════════════════════════
          HERO
      ═══════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden bg-slate-950 pt-24 pb-28 lg:pt-36 lg:pb-36">
        {/* Background orbs */}
        <div className="animate-pulse-glow pointer-events-none absolute -top-32 left-1/2 h-150 w-175 -translate-x-1/2 rounded-full bg-emerald-500 blur-3xl opacity-[0.08]" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-75 w-100 rounded-full bg-emerald-400 blur-3xl opacity-[0.04]" />
        <div className="pointer-events-none absolute right-0 top-1/3 h-62.5 w-75 rounded-full bg-teal-500 blur-3xl opacity-[0.04]" />

        {/* Subtle grid overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="container relative z-10">
          <div className="mx-auto max-w-4xl text-center">
            {/* Badge */}
            <div className="hero-badge mb-8 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-1.5 text-sm font-medium text-emerald-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Trusted by 10,000+ organizations worldwide
            </div>

            {/* Headline */}
            <h1 className="hero-title mb-6 font-serif text-5xl font-bold leading-tight text-white lg:text-7xl">
              HR Management
              <br />
              <span className="animate-gradient-x bg-linear-to-r from-emerald-300 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
                Built for Scale
              </span>
            </h1>

            {/* Sub */}
            <p className="hero-sub mx-auto mb-10 max-w-2xl text-xl leading-relaxed text-slate-400">
              Comprehensive HRMS for modern businesses. Automate payroll, track attendance, manage projects, and empower your team — all in one powerful platform.
            </p>

            {/* CTAs */}
            <div className="hero-cta flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/demo"
                className="group inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-8 py-4 text-lg font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-400 hover:shadow-2xl hover:shadow-emerald-500/30"
              >
                Request a Demo
                <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/features"
                className="inline-flex items-center gap-1.5 text-lg font-semibold text-slate-400 transition-colors hover:text-white"
              >
                See all features
                <ChevronRight className="h-5 w-5" />
              </Link>
            </div>

            {/* Trust */}
            <p className="hero-trust mt-10 text-sm text-slate-600">
              No credit card required &nbsp;·&nbsp; Free 14-day trial &nbsp;·&nbsp; Cancel anytime
            </p>
          </div>

          {/* Dashboard preview card */}
          <div className="hero-visual mx-auto mt-20 max-w-5xl">
            <div className="relative rounded-2xl border border-slate-800 bg-slate-900 p-1 shadow-2xl shadow-black/50">
              {/* Fake browser bar */}
              <div className="flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-3">
                <span className="h-3 w-3 rounded-full bg-red-500/70" />
                <span className="h-3 w-3 rounded-full bg-yellow-500/70" />
                <span className="h-3 w-3 rounded-full bg-emerald-500/70" />
                <div className="ml-3 flex-1 rounded-md bg-slate-700 px-3 py-1 text-xs text-slate-400">
                  app.worksyncpro.com/dashboard
                </div>
              </div>

              {/* Dashboard mockup */}
              <div className="mt-1 rounded-xl bg-slate-900 p-6">
                {/* Stat cards row */}
                <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {[
                    { label: "Total Employees", val: "248", change: "+12%", up: true },
                    { label: "Present Today", val: "211", change: "85.1%", up: true },
                    { label: "On Leave", val: "18", change: "-3", up: false },
                    { label: "Open Positions", val: "7", change: "+2", up: true },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl border border-slate-800 bg-slate-800/60 p-4">
                      <p className="text-xs text-slate-500">{s.label}</p>
                      <p className="mt-1 text-2xl font-bold text-white">{s.val}</p>
                      <p className={`mt-1 text-xs font-medium ${s.up ? "text-emerald-400" : "text-red-400"}`}>
                        {s.change}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Table skeleton */}
                <div className="rounded-xl border border-slate-800 bg-slate-800/40 p-4">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="h-4 w-28 rounded bg-slate-700" />
                    <div className="h-7 w-20 rounded-lg bg-emerald-600/40" />
                  </div>
                  <div className="space-y-3">
                    {[85, 72, 60, 90].map((w, i) => (
                      <div key={i} className="flex items-center gap-4">
                        <div className="h-8 w-8 rounded-full bg-slate-700 shrink-0" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-2.5 rounded bg-slate-700" style={{ width: `${w}%` }} />
                          <div className="h-2 rounded bg-slate-800" style={{ width: `${w - 20}%` }} />
                        </div>
                        <div className="h-6 w-16 shrink-0 rounded-full bg-emerald-900/50 flex items-center justify-center">
                          <span className="text-[10px] font-medium text-emerald-400">Active</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Floating stat badges */}
            <div className="animate-float absolute -left-4 top-1/3 hidden lg:block">
              <div className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 shadow-xl">
                <p className="text-xs text-slate-500">Payroll Processed</p>
                <p className="text-lg font-bold text-white">$1.2M</p>
                <p className="text-xs text-emerald-400">This month</p>
              </div>
            </div>
            <div className="animate-float-slower absolute -right-4 top-1/4 hidden lg:block">
              <div className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 shadow-xl">
                <p className="text-xs text-slate-500">Attendance Rate</p>
                <p className="text-lg font-bold text-white">96.4%</p>
                <p className="text-xs text-emerald-400">↑ 2.1% this week</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          STATS BAR
      ═══════════════════════════════════════════════════ */}
      <section className="border-y border-slate-800 bg-slate-900">
        <div className="container py-10">
          <div className="reveal grid grid-cols-2 gap-8 lg:grid-cols-4">
            {stats.map(({ value, label }) => (
              <div key={label} className="text-center">
                <p className="font-serif text-3xl font-bold text-white lg:text-4xl">{value}</p>
                <p className="mt-1 text-sm text-slate-400">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          FEATURES
      ═══════════════════════════════════════════════════ */}
      <section id="features" className="bg-white py-28">
        <div className="container">
          <div className="reveal mb-16 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
              Features
            </span>
            <h2 className="font-serif text-4xl font-bold text-gray-900 lg:text-5xl">
              Everything HR, in one place
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-xl text-gray-500">
              From hiring to retirement — WorkSyncPro covers the full employee lifecycle without switching tools.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <div key={f.title} className="reveal" style={{ transitionDelay: `${i * 70}ms` }}>
                <div className="group h-full cursor-default rounded-2xl border border-gray-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-xl hover:shadow-emerald-50">
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 transition-all duration-300 group-hover:scale-110 group-hover:bg-emerald-100">
                    <f.icon className="h-6 w-6 text-emerald-600" />
                  </div>
                  <h3 className="mb-2 text-lg font-semibold text-gray-900">{f.title}</h3>
                  <p className="text-sm leading-relaxed text-gray-500">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          HOW IT WORKS
      ═══════════════════════════════════════════════════ */}
      <section className="bg-gray-50 py-28">
        <div className="container">
          <div className="reveal mb-16 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
              How it works
            </span>
            <h2 className="font-serif text-4xl font-bold text-gray-900 lg:text-5xl">
              Up and running in minutes
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-xl text-gray-500">
              No lengthy onboarding. No expensive consultants. Just sign up and go.
            </p>
          </div>

          <div className="relative mx-auto grid max-w-5xl gap-8 md:grid-cols-3">
            {/* Connector line */}
            <div className="absolute left-1/4 right-1/4 top-10 hidden h-px bg-linear-to-r from-transparent via-emerald-300 to-transparent md:block" style={{ left: "calc(16.67% + 40px)", right: "calc(16.67% + 40px)" }} />

            {steps.map((step, i) => (
              <div
                key={step.num}
                className="reveal relative text-center"
                style={{ transitionDelay: `${i * 130}ms` }}
              >
                <div className="relative z-10 mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-emerald-600 shadow-lg shadow-emerald-200">
                  <span className="font-serif text-2xl font-bold text-white">{step.num}</span>
                </div>
                <h3 className="mb-3 text-xl font-semibold text-gray-900">{step.title}</h3>
                <p className="leading-relaxed text-gray-500">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          TESTIMONIALS
      ═══════════════════════════════════════════════════ */}
      <section className="bg-white py-28">
        <div className="container">
          <div className="reveal mb-16 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
              Testimonials
            </span>
            <h2 className="font-serif text-4xl font-bold text-gray-900 lg:text-5xl">
              Loved by HR teams worldwide
            </h2>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            {testimonials.map((t, i) => (
              <div
                key={t.name}
                className="reveal flex flex-col"
                style={{ transitionDelay: `${i * 100}ms` }}
              >
                <div className="flex flex-1 flex-col rounded-2xl border border-gray-200 bg-gray-50 p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-50">
                  <div className="mb-4 flex gap-1">
                    {Array.from({ length: t.stars }).map((_, s) => (
                      <Star key={s} className="h-4 w-4 fill-emerald-400 text-emerald-400" />
                    ))}
                  </div>
                  <p className="mb-6 flex-1 leading-relaxed text-gray-700">&ldquo;{t.quote}&rdquo;</p>
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">
                      {t.name[0]}
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{t.name}</p>
                      <p className="text-sm text-gray-500">{t.role}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          PRICING
      ═══════════════════════════════════════════════════ */}
      <section id="pricing" className="bg-gray-50 py-28">
        <div className="container">
          <div className="reveal mb-12 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
              Pricing
            </span>
            <h2 className="font-serif text-4xl font-bold text-gray-900 lg:text-5xl">
              Simple, transparent pricing
            </h2>
            <p className="mt-4 text-xl text-gray-500">No hidden fees. Cancel anytime.</p>

            {/* Monthly / Annual toggle */}
            <div className="mt-8 inline-flex items-center rounded-xl border border-gray-200 bg-white p-1">
              <button
                onClick={() => setAnnual(false)}
                className={`rounded-lg px-5 py-2 text-sm font-medium transition-all duration-200 ${
                  !annual ? "bg-emerald-600 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setAnnual(true)}
                className={`flex items-center gap-1.5 rounded-lg px-5 py-2 text-sm font-medium transition-all duration-200 ${
                  annual ? "bg-emerald-600 text-white shadow-sm" : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Annual
                <span
                  className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                    annual ? "bg-emerald-500 text-emerald-100" : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  Save 20%
                </span>
              </button>
            </div>
          </div>

          <div className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-3">
            {pricingPlans.map((plan, i) => (
              <div
                key={plan.name}
                className="reveal"
                style={{ transitionDelay: `${i * 100}ms` }}
              >
                <div
                  className={`relative rounded-2xl p-8 transition-all duration-300 ${
                    plan.popular
                      ? "scale-105 bg-emerald-600 shadow-2xl shadow-emerald-200"
                      : "border border-gray-200 bg-white hover:-translate-y-1 hover:shadow-xl hover:shadow-emerald-50"
                  }`}
                >
                  {plan.popular && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                      <span className="rounded-full bg-slate-900 px-4 py-1.5 text-xs font-bold text-white shadow-lg">
                        Most Popular
                      </span>
                    </div>
                  )}

                  {/* Plan header */}
                  <div className="mb-8">
                    <h3
                      className={`mb-1 font-serif text-2xl font-bold ${
                        plan.popular ? "text-white" : "text-gray-900"
                      }`}
                    >
                      {plan.name}
                    </h3>
                    <p
                      className={`mb-5 text-sm ${
                        plan.popular ? "text-emerald-100" : "text-gray-500"
                      }`}
                    >
                      {plan.description}
                    </p>

                    {plan.monthly ? (
                      <div>
                        <div className="flex items-end gap-1">
                          <span
                            className={`font-serif text-5xl font-bold ${
                              plan.popular ? "text-white" : "text-gray-900"
                            }`}
                          >
                            ${annual ? plan.annual : plan.monthly}
                          </span>
                          <span className={`mb-1 text-sm ${plan.popular ? "text-emerald-100" : "text-gray-500"}`}>
                            /mo
                          </span>
                        </div>
                        {annual && (
                          <p className={`mt-1 text-xs ${plan.popular ? "text-emerald-200" : "text-emerald-600"}`}>
                            billed annually
                          </p>
                        )}
                      </div>
                    ) : (
                      <span
                        className={`font-serif text-4xl font-bold ${
                          plan.popular ? "text-white" : "text-gray-900"
                        }`}
                      >
                        Custom
                      </span>
                    )}
                  </div>

                  {/* Features */}
                  <ul className="mb-8 space-y-3">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-3">
                        <Check
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            plan.popular ? "text-emerald-200" : "text-emerald-600"
                          }`}
                        />
                        <span
                          className={`text-sm ${
                            plan.popular ? "text-emerald-50" : "text-gray-600"
                          }`}
                        >
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {/* CTA */}
                  {plan.cta === "contact" ? (
                    <Link
                      href="/contact"
                      className={`block w-full rounded-xl py-3 text-center font-semibold transition-all duration-200 ${
                        plan.popular
                          ? "bg-white text-emerald-600 hover:bg-emerald-50"
                          : "border border-gray-300 text-gray-700 hover:border-emerald-400 hover:text-emerald-700"
                      }`}
                    >
                      Contact Sales
                    </Link>
                  ) : (
                    <Link
                      href="/demo"
                      className={`block w-full rounded-xl py-3 text-center font-semibold transition-all duration-200 ${
                        plan.popular
                          ? "bg-white text-emerald-600 hover:bg-emerald-50"
                          : "bg-emerald-600 text-white hover:bg-emerald-700"
                      }`}
                    >
                      Request a Demo
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          CONTACT STRIP
      ═══════════════════════════════════════════════════ */}
      <section id="contact" className="bg-white py-20">
        <div className="container">
          <div className="mx-auto max-w-5xl">
            <div className="reveal grid gap-12 rounded-2xl border border-gray-200 bg-gray-50 p-10 lg:grid-cols-2">
              <div>
                <h2 className="mb-2 font-serif text-3xl font-bold text-gray-900">Have questions?</h2>
                <p className="mb-8 text-gray-500">
                  Our team is ready to help you find the right plan and get started.
                </p>
                <div className="space-y-5">
                  {[
                    { icon: Mail, label: "Email", value: "hello@worksyncpro.com" },
                    { icon: Phone, label: "Phone", value: "+1 (555) 123-4567" },
                    { icon: MapPin, label: "Office", value: "123 Business Ave, San Francisco, CA 94105" },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-center gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50">
                        <Icon className="h-5 w-5 text-emerald-600" />
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</p>
                        <p className="text-sm font-medium text-gray-700">{value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <form className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">First Name</label>
                    <input
                      type="text"
                      placeholder="Jane"
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700">Last Name</label>
                    <input
                      type="text"
                      placeholder="Smith"
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Work Email</label>
                  <input
                    type="email"
                    placeholder="jane@company.com"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Message</label>
                  <textarea
                    rows={3}
                    placeholder="How can we help you?"
                    className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-emerald-600 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-700"
                >
                  Send Message
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          FINAL CTA
      ═══════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden bg-slate-950 py-28">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.12)_0%,transparent_70%)]" />
        <div className="container relative z-10">
          <div className="reveal mx-auto max-w-3xl text-center">
            <h2 className="mb-6 font-serif text-4xl font-bold text-white lg:text-5xl">
              Ready to transform
              <br />
              your HR operations?
            </h2>
            <p className="mx-auto mb-10 max-w-xl text-xl text-slate-400">
              Join 10,000+ organizations already using WorkSyncPro. Set up in minutes, not months.
            </p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/demo"
                className="group inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-10 py-4 text-lg font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-400 hover:shadow-2xl hover:shadow-emerald-500/30"
              >
                Request a Demo
                <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-lg font-semibold text-slate-400 transition-colors hover:text-white"
              >
                Contact Sales
                <ChevronRight className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════
          FOOTER
      ═══════════════════════════════════════════════════ */}
      <footer className="bg-slate-950 border-t border-slate-800/60">
        <div className="container py-16">
          <div className="grid gap-12 md:grid-cols-4">
            {/* Brand */}
            <div className="md:col-span-2">
              <span className="font-serif text-xl font-bold text-white">WorkSyncPro</span>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
                The most comprehensive HRMS for modern businesses. Streamline your HR operations with a powerful, intuitive platform that scales with you.
              </p>
              <p className="mt-6 text-xs text-slate-600">
                ISO 27001 Certified &nbsp;·&nbsp; SOC 2 Type II &nbsp;·&nbsp; GDPR Compliant
              </p>
            </div>

            {/* Product links */}
            <div>
              <h4 className="mb-5 text-sm font-semibold uppercase tracking-widest text-slate-400">Product</h4>
              <ul className="space-y-3 text-sm">
                {[
                  { label: "Features", href: "/features" },
                  { label: "Pricing", href: "/pricing" },
                  { label: "About", href: "/about" },
                  { label: "Contact", href: "/contact" },
                  { label: "Request a Demo", href: "/demo" },
                ].map(({ label, href }) => (
                  <li key={label}>
                    <Link href={href} className="text-slate-500 transition-colors hover:text-emerald-400">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Legal links */}
            <div>
              <h4 className="mb-5 text-sm font-semibold uppercase tracking-widest text-slate-400">Legal</h4>
              <ul className="space-y-3 text-sm">
                {[
                  { label: "Privacy Policy", href: "/privacy" },
                  { label: "Terms of Service", href: "/terms" },
                ].map(({ label, href }) => (
                  <li key={label}>
                    <Link href={href} className="text-slate-500 transition-colors hover:text-emerald-400">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-800/60 pt-8 sm:flex-row">
            <p className="text-sm text-slate-600">
              &copy; {new Date().getFullYear()} WorkSyncPro. All rights reserved.
            </p>
            <p className="text-sm text-slate-700">Built for modern HR teams</p>
          </div>
        </div>
      </footer>
    </>
  )
}
