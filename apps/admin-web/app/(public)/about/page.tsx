"use client"

import { useEffect } from "react"
import Link from "next/link"
import { ArrowRight, Users, Target, Heart, Award, Globe, Zap } from "lucide-react"

const milestones = [
  {
    year: "2020",
    title: "The Beginning",
    desc: "WorkSyncPro was founded by a team of HR professionals and engineers frustrated by outdated workforce tools. We set out to build something fundamentally better — powerful yet intuitive.",
  },
  {
    year: "2021–22",
    title: "Rapid Growth",
    desc: "Crossed 1,000 organizations. Launched payroll automation, project management, and job listing modules based on real customer feedback. Raised our Series A.",
  },
  {
    year: "2023",
    title: "Global Scale",
    desc: "Expanded to 50+ countries. Reached 10,000 organizations and 500,000 employees managed on the platform. Launched enterprise SSO and advanced analytics.",
  },
  {
    year: "2024+",
    title: "The Future",
    desc: "Building AI-powered HR insights, predictive workforce analytics, and deeper integrations. Always with our users' success at the center of every decision.",
  },
]

const values = [
  {
    icon: Users,
    title: "People First",
    desc: "Technology should enhance human connection — not replace it. Every feature we build starts with the people who will use it.",
  },
  {
    icon: Target,
    title: "Relentless Innovation",
    desc: "We push boundaries to deliver solutions that solve real HR challenges before customers even know they need them.",
  },
  {
    icon: Heart,
    title: "Integrity",
    desc: "We operate with full transparency. No hidden fees, no dark patterns, no compromises on data privacy.",
  },
  {
    icon: Award,
    title: "Excellence",
    desc: "We hold ourselves to the highest standard — from UI polish to uptime SLAs to response times on support tickets.",
  },
]

const companyStats = [
  { value: "2020", label: "Founded" },
  { value: "10k+", label: "Organizations" },
  { value: "500k+", label: "Employees Managed" },
  { value: "50+", label: "Countries" },
]

export default function AboutPage() {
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
        <div className="pointer-events-none absolute right-0 bottom-0 h-64 w-64 rounded-full bg-teal-500 opacity-[0.05] blur-3xl" />

        <div className="container relative z-10 text-center">
          <div className="hero-badge mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-1.5 text-sm font-medium text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Our Story
          </div>
          <h1 className="hero-title mx-auto max-w-4xl font-serif text-5xl font-bold leading-tight text-white lg:text-6xl">
            People at the heart of{" "}
            <span className="bg-linear-to-r from-emerald-300 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              everything we build
            </span>
          </h1>
          <p className="hero-sub mx-auto mt-6 max-w-2xl text-xl leading-relaxed text-slate-400">
            WorkSyncPro was built on a simple belief — that great companies are made by empowering their people, not drowning them in HR admin.
          </p>
        </div>
      </section>

      {/* ── STATS STRIP ── */}
      <section className="border-y border-slate-800 bg-slate-900">
        <div className="container py-10">
          <div className="reveal grid grid-cols-2 gap-8 lg:grid-cols-4">
            {companyStats.map(({ value, label }) => (
              <div key={label} className="text-center">
                <p className="font-serif text-3xl font-bold text-white lg:text-4xl">{value}</p>
                <p className="mt-1 text-sm text-slate-400">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── MISSION & VISION ── */}
      <section className="bg-white py-24">
        <div className="container">
          <div className="reveal mb-14 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
              Why we exist
            </span>
            <h2 className="font-serif text-4xl font-bold text-gray-900 lg:text-5xl">Mission &amp; Vision</h2>
          </div>
          <div className="grid gap-8 md:grid-cols-2">
            {[
              {
                icon: Target,
                title: "Our Mission",
                body: "To democratize HR technology — giving organizations of every size the same powerful tools that used to be reserved for Fortune 500 companies. We eliminate administrative burden so HR teams can focus on what actually matters: their people.",
              },
              {
                icon: Globe,
                title: "Our Vision",
                body: "A world where every employee feels valued, every manager is empowered with insight, and every HR professional spends their time on strategy — not spreadsheets. We're building the operating system for the modern workplace.",
              },
            ].map(({ icon: Icon, title, body }, i) => (
              <div
                key={title}
                className="reveal group rounded-2xl border border-gray-200 bg-white p-8 transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-xl hover:shadow-emerald-50"
                style={{ transitionDelay: `${i * 100}ms` }}
              >
                <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 transition-all duration-300 group-hover:bg-emerald-100 group-hover:scale-110">
                  <Icon className="h-7 w-7 text-emerald-600" />
                </div>
                <h3 className="mb-4 font-serif text-2xl font-bold text-gray-900">{title}</h3>
                <p className="leading-relaxed text-gray-500">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TIMELINE ── */}
      <section className="bg-gray-50 py-24">
        <div className="container">
          <div className="reveal mb-16 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
              Our Journey
            </span>
            <h2 className="font-serif text-4xl font-bold text-gray-900 lg:text-5xl">From idea to industry leader</h2>
          </div>

          <div className="mx-auto max-w-3xl">
            {/* Vertical timeline */}
            <div className="relative">
              {/* Line */}
              <div className="absolute left-6 top-0 bottom-0 w-px bg-emerald-200 md:left-1/2" />

              <div className="space-y-12">
                {milestones.map((m, i) => {
                  const isRight = i % 2 === 0
                  return (
                    <div
                      key={m.year}
                      className="reveal relative flex items-start gap-6 md:gap-0"
                      style={{ transitionDelay: `${i * 120}ms` }}
                    >
                      {/* Mobile dot */}
                      <div className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-600 shadow-lg shadow-emerald-200 md:hidden">
                        <span className="text-xs font-bold text-white">{m.year.slice(0, 4)}</span>
                      </div>

                      {/* Desktop layout */}
                      <div className={`hidden w-1/2 md:block ${isRight ? "pr-10 text-right" : "pl-10 order-2"}`}>
                        {isRight && (
                          <>
                            <span className="font-serif text-sm font-bold text-emerald-600">{m.year}</span>
                            <h3 className="mt-1 font-serif text-xl font-bold text-gray-900">{m.title}</h3>
                            <p className="mt-2 text-sm leading-relaxed text-gray-500">{m.desc}</p>
                          </>
                        )}
                      </div>

                      {/* Center dot (desktop) */}
                      <div className="relative z-10 mx-auto hidden h-5 w-5 shrink-0 items-center justify-center md:flex">
                        <div className="h-5 w-5 rounded-full border-4 border-emerald-600 bg-white shadow-md" />
                      </div>

                      <div className={`hidden w-1/2 md:block ${!isRight ? "pl-10" : "pr-10 order-2"}`}>
                        {!isRight && (
                          <>
                            <span className="font-serif text-sm font-bold text-emerald-600">{m.year}</span>
                            <h3 className="mt-1 font-serif text-xl font-bold text-gray-900">{m.title}</h3>
                            <p className="mt-2 text-sm leading-relaxed text-gray-500">{m.desc}</p>
                          </>
                        )}
                      </div>

                      {/* Mobile content */}
                      <div className="md:hidden">
                        <span className="font-serif text-sm font-bold text-emerald-600">{m.year}</span>
                        <h3 className="mt-0.5 font-serif text-lg font-bold text-gray-900">{m.title}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-gray-500">{m.desc}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── VALUES ── */}
      <section className="bg-white py-24">
        <div className="container">
          <div className="reveal mb-16 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
              Our Values
            </span>
            <h2 className="font-serif text-4xl font-bold text-gray-900 lg:text-5xl">
              Principles, not just posters
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-xl text-gray-500">
              These aren&apos;t framed on a wall. They show up in every product decision, support interaction, and hire we make.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {values.map((v, i) => (
              <div
                key={v.title}
                className="reveal group cursor-default rounded-2xl border border-gray-200 bg-white p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-xl hover:shadow-emerald-50"
                style={{ transitionDelay: `${i * 80}ms` }}
              >
                <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 transition-all duration-300 group-hover:scale-110 group-hover:bg-emerald-100">
                  <v.icon className="h-6 w-6 text-emerald-600" />
                </div>
                <h3 className="mb-2 font-serif font-bold text-gray-900">{v.title}</h3>
                <p className="text-sm leading-relaxed text-gray-500">{v.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CULTURE HIGHLIGHT ── */}
      <section className="bg-gray-50 py-24">
        <div className="container">
          <div className="mx-auto max-w-5xl">
            <div className="reveal grid gap-12 rounded-2xl border border-gray-200 bg-white p-10 md:grid-cols-2">
              <div>
                <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
                  How we work
                </span>
                <h2 className="mt-4 font-serif text-3xl font-bold text-gray-900">
                  Remote-first. Outcome-driven. Always growing.
                </h2>
                <p className="mt-4 leading-relaxed text-gray-500">
                  Our team spans 20+ countries. We believe great work happens when talented people have the autonomy to do their best work — wherever they are.
                </p>
                <ul className="mt-6 space-y-3">
                  {[
                    "Async-first communication",
                    "Transparent salary bands",
                    "Unlimited PTO that people actually use",
                    "Annual learning & development budget",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-3 text-sm text-gray-600">
                      <Zap className="h-4 w-4 shrink-0 text-emerald-500" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center justify-center rounded-xl bg-linear-to-br from-emerald-50 to-teal-50 p-10">
                <div className="text-center">
                  <div className="font-serif text-6xl font-bold text-emerald-600">20+</div>
                  <div className="mt-2 text-lg font-medium text-gray-600">countries represented</div>
                  <div className="mt-1 text-sm text-gray-400">across our global team</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="relative overflow-hidden bg-slate-950 py-24">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.12)_0%,transparent_70%)]" />
        <div className="container relative z-10">
          <div className="reveal mx-auto max-w-2xl text-center">
            <h2 className="font-serif text-4xl font-bold text-white lg:text-5xl">Join our mission</h2>
            <p className="mx-auto mt-6 max-w-xl text-xl text-slate-400">
              Be part of the future of HR management. Start your journey with WorkSyncPro today.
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
                href="/contact"
                className="inline-flex items-center gap-1.5 text-lg font-semibold text-slate-400 transition-colors hover:text-white"
              >
                Get in touch
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
