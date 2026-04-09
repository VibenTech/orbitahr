"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, X, ChevronDown } from "lucide-react"

const plans = [
  {
    name: "Starter",
    monthly: 29,
    annual: 23,
    description: "Perfect for small teams getting started with HR automation.",
    features: [
      { label: "Up to 25 employees",           included: true  },
      { label: "Employee management",           included: true  },
      { label: "Basic attendance tracking",     included: true  },
      { label: "Leave management",              included: true  },
      { label: "Email support",                 included: true  },
      { label: "Project management",            included: false },
      { label: "Payroll processing",            included: false },
      { label: "Job listing management",        included: false },
      { label: "API access",                    included: false },
    ],
    popular: false,
    cta: "demo",
  },
  {
    name: "Professional",
    monthly: 79,
    annual: 63,
    description: "Everything a growing company needs, fully integrated.",
    features: [
      { label: "Up to 100 employees",           included: true },
      { label: "All Starter features",          included: true },
      { label: "Advanced attendance tracking",  included: true },
      { label: "Full payroll processing",       included: true },
      { label: "Project management",            included: true },
      { label: "Job listing management",        included: true },
      { label: "Priority support",              included: true },
      { label: "API access",                    included: true },
      { label: "Custom reports",                included: true },
    ],
    popular: true,
    cta: "demo",
  },
  {
    name: "Enterprise",
    monthly: null,
    annual: null,
    description: "Custom pricing and dedicated support for large organizations.",
    features: [
      { label: "Unlimited employees",           included: true },
      { label: "All Professional features",     included: true },
      { label: "Advanced analytics",            included: true },
      { label: "Custom integrations",           included: true },
      { label: "SSO & advanced security",       included: true },
      { label: "Dedicated account manager",     included: true },
      { label: "24/7 phone support",            included: true },
      { label: "SLA guarantee",                 included: true },
      { label: "White-label options",           included: true },
    ],
    popular: false,
    cta: "contact",
  },
]

const faqs = [
  {
    q: "Can I change plans at any time?",
    a: "Yes. Upgrade or downgrade any time from your account settings. Changes take effect immediately and billing is prorated automatically.",
  },
  {
    q: "Is there a free trial?",
    a: "Every plan includes a 14-day free trial. No credit card required to start. You'll only be charged after the trial period ends.",
  },
  {
    q: "How does annual billing work?",
    a: "Annual plans are billed once per year and save you 20% compared to monthly. You can switch to annual at any time.",
  },
  {
    q: "What payment methods do you accept?",
    a: "We accept all major credit cards (Visa, Mastercard, Amex), PayPal, and bank transfers for Enterprise customers.",
  },
  {
    q: "Can I add more employees later?",
    a: "Absolutely. You can upgrade your plan whenever your headcount grows. We'll prorate the difference for the remaining billing period.",
  },
  {
    q: "Is my data secure?",
    a: "WorkSyncPro is SOC 2 Type II certified with end-to-end encryption, role-based access control, and regular third-party security audits.",
  },
]

export default function PricingPage() {
  const [annual, setAnnual] = useState(true)
  const [openFaq, setOpenFaq] = useState<number | null>(null)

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
            Pricing
          </div>
          <h1 className="hero-title mx-auto max-w-3xl font-serif text-5xl font-bold leading-tight text-white lg:text-6xl">
            Simple pricing,{" "}
            <span className="bg-linear-to-r from-emerald-300 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              no surprises
            </span>
          </h1>
          <p className="hero-sub mx-auto mt-6 max-w-xl text-xl leading-relaxed text-slate-400">
            All plans include a 14-day free trial. No credit card required. Cancel anytime.
          </p>

          {/* Toggle */}
          <div className="hero-cta mt-10 inline-flex items-center rounded-xl border border-slate-700 bg-slate-800/60 p-1">
            <button
              onClick={() => setAnnual(false)}
              className={`rounded-lg px-5 py-2 text-sm font-medium transition-all duration-200 ${
                !annual ? "bg-emerald-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`flex items-center gap-1.5 rounded-lg px-5 py-2 text-sm font-medium transition-all duration-200 ${
                annual ? "bg-emerald-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Annual
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                  annual ? "bg-emerald-500 text-white" : "bg-slate-700 text-slate-300"
                }`}
              >
                Save 20%
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ── PRICING CARDS ── */}
      <section className="bg-gray-50 py-20">
        <div className="container">
          <div className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-3">
            {plans.map((plan, i) => (
              <div key={plan.name} className="reveal" style={{ transitionDelay: `${i * 100}ms` }}>
                <div
                  className={`relative h-full rounded-2xl p-8 transition-all duration-300 ${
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

                  <div className="mb-8">
                    <h3 className={`font-serif text-2xl font-bold ${plan.popular ? "text-white" : "text-gray-900"}`}>
                      {plan.name}
                    </h3>
                    <p className={`mt-1 mb-5 text-sm ${plan.popular ? "text-emerald-100" : "text-gray-500"}`}>
                      {plan.description}
                    </p>

                    {plan.monthly ? (
                      <div>
                        <div className="flex items-end gap-1">
                          <span className={`font-serif text-5xl font-bold ${plan.popular ? "text-white" : "text-gray-900"}`}>
                            ${annual ? plan.annual : plan.monthly}
                          </span>
                          <span className={`mb-1 text-sm ${plan.popular ? "text-emerald-100" : "text-gray-500"}`}>
                            /mo
                          </span>
                        </div>
                        {annual && (
                          <p className={`mt-1 text-xs ${plan.popular ? "text-emerald-200" : "text-emerald-600 font-medium"}`}>
                            billed ${(annual ? plan.annual : plan.monthly)! * 12}/year
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className={`font-serif text-4xl font-bold ${plan.popular ? "text-white" : "text-gray-900"}`}>
                        Custom
                      </span>
                    )}
                  </div>

                  <ul className="mb-8 space-y-3">
                    {plan.features.map((feat) => (
                      <li key={feat.label} className="flex items-start gap-3">
                        {feat.included ? (
                          <Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.popular ? "text-emerald-200" : "text-emerald-600"}`} />
                        ) : (
                          <X className={`mt-0.5 h-4 w-4 shrink-0 ${plan.popular ? "text-emerald-400/50" : "text-gray-300"}`} />
                        )}
                        <span
                          className={`text-sm ${
                            feat.included
                              ? plan.popular ? "text-emerald-50" : "text-gray-700"
                              : plan.popular ? "text-emerald-300/50" : "text-gray-400"
                          }`}
                        >
                          {feat.label}
                        </span>
                      </li>
                    ))}
                  </ul>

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

          <p className="reveal mt-10 text-center text-sm text-gray-400">
            All prices in USD. Taxes may apply. &nbsp;·&nbsp; Need a custom quote?{" "}
            <Link href="/contact" className="font-medium text-emerald-600 hover:underline">
              Talk to sales
            </Link>
          </p>
        </div>
      </section>

      {/* ── FEATURE COMPARISON ── */}
      <section className="bg-white py-24">
        <div className="container">
          <div className="reveal mb-12 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
              Compare
            </span>
            <h2 className="font-serif text-4xl font-bold text-gray-900">What&apos;s included</h2>
          </div>

          <div className="reveal mx-auto max-w-4xl overflow-hidden rounded-2xl border border-gray-200">
            {/* Header */}
            <div className="grid grid-cols-4 bg-gray-50 px-6 py-4 text-sm font-semibold">
              <div className="col-span-1 text-gray-500">Feature</div>
              {plans.map((p) => (
                <div key={p.name} className={`text-center ${p.popular ? "text-emerald-600" : "text-gray-900"}`}>
                  {p.name}
                  {p.popular && <span className="ml-1 text-xs text-emerald-500">★</span>}
                </div>
              ))}
            </div>

            {[
              { label: "Employee profiles",          vals: [true,  true,  true]  },
              { label: "Attendance tracking",         vals: ["Basic", "Advanced", "Advanced"] },
              { label: "Leave management",            vals: [true,  true,  true]  },
              { label: "Payroll processing",          vals: [false, true,  true]  },
              { label: "Project management",          vals: [false, true,  true]  },
              { label: "Job listing management",      vals: [false, true,  true]  },
              { label: "Custom reporting",            vals: [false, true,  true]  },
              { label: "API access",                  vals: [false, true,  true]  },
              { label: "SSO & advanced security",     vals: [false, false, true]  },
              { label: "Dedicated account manager",   vals: [false, false, true]  },
              { label: "SLA guarantee",               vals: [false, false, true]  },
            ].map((row, i) => (
              <div
                key={row.label}
                className={`grid grid-cols-4 items-center px-6 py-3.5 text-sm ${
                  i % 2 === 0 ? "bg-white" : "bg-gray-50/50"
                }`}
              >
                <div className="col-span-1 font-medium text-gray-700">{row.label}</div>
                {row.vals.map((val, vi) => (
                  <div key={vi} className="flex items-center justify-center">
                    {typeof val === "boolean" ? (
                      val ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <X className="h-4 w-4 text-gray-300" />
                      )
                    ) : (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        {val}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section className="bg-gray-50 py-24">
        <div className="container">
          <div className="reveal mb-12 text-center">
            <span className="mb-4 inline-flex rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
              FAQ
            </span>
            <h2 className="font-serif text-4xl font-bold text-gray-900">Pricing questions, answered</h2>
          </div>

          <div className="mx-auto max-w-2xl space-y-3">
            {faqs.map((faq, i) => (
              <div
                key={faq.q}
                className="reveal overflow-hidden rounded-2xl border border-gray-200 bg-white"
                style={{ transitionDelay: `${i * 60}ms` }}
              >
                <button
                  className="flex w-full items-center justify-between p-6 text-left"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  <span className="font-semibold text-gray-900">{faq.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-gray-400 transition-transform duration-300 ${
                      openFaq === i ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div
                  className={`overflow-hidden transition-all duration-300 ${
                    openFaq === i ? "max-h-48" : "max-h-0"
                  }`}
                >
                  <p className="px-6 pb-6 text-sm leading-relaxed text-gray-500">{faq.a}</p>
                </div>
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
              Start your free trial today
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-xl text-slate-400">
              14 days free. No credit card. Full access to every feature on your plan.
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
                Talk to sales
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
