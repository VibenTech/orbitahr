"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Mail, Phone, MapPin, Clock, ArrowRight, CheckCircle, MessageSquare, HeadphonesIcon, Building2 } from "lucide-react"

const contactChannels = [
  {
    icon: Mail,
    title: "Email Support",
    desc: "For general inquiries and account questions.",
    value: "hello@worksyncpro.com",
    badge: "Replies within 24h",
  },
  {
    icon: Phone,
    title: "Phone",
    desc: "Talk directly with our sales or support team.",
    value: "+1 (555) 123-4567",
    badge: "Mon–Fri, 9am–6pm PST",
  },
  {
    icon: MapPin,
    title: "Head Office",
    desc: "Visit us or send correspondence.",
    value: "123 Business Ave, Suite 100\nSan Francisco, CA 94105",
    badge: "United States",
  },
  {
    icon: Clock,
    title: "Business Hours",
    desc: "When our team is available.",
    value: "Monday – Friday\n9:00 AM – 6:00 PM PST",
    badge: "Emergency support 24/7",
  },
]

const supportOptions = [
  {
    icon: MessageSquare,
    title: "General Inquiry",
    desc: "Questions about WorkSyncPro, our platform, or how to get started.",
  },
  {
    icon: HeadphonesIcon,
    title: "Technical Support",
    desc: "Issues with your account, integrations, or anything not working as expected.",
  },
  {
    icon: Building2,
    title: "Enterprise Sales",
    desc: "Custom solutions, volume pricing, or dedicated infrastructure for large teams.",
  },
]

const faqs = [
  {
    q: "How quickly can I get started?",
    a: "Sign up and your workspace is ready in under 60 seconds. The setup wizard guides you through initial configuration in under 10 minutes.",
  },
  {
    q: "Do you offer onboarding assistance?",
    a: "Yes — every new customer gets a complimentary onboarding session with a WorkSyncPro specialist who will walk through setup and answer your questions.",
  },
  {
    q: "Can I migrate data from my current HR system?",
    a: "Absolutely. We support data import from most major HR platforms. Our team provides migration tools and dedicated support to ensure a smooth transition.",
  },
  {
    q: "What support is included on each plan?",
    a: "Starter includes email support. Professional adds priority support with faster response times. Enterprise gets a dedicated account manager and 24/7 phone support.",
  },
]

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false)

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
            Get In Touch
          </div>
          <h1 className="hero-title mx-auto max-w-3xl font-serif text-5xl font-bold leading-tight text-white lg:text-6xl">
            We&apos;re here to{" "}
            <span className="bg-linear-to-r from-emerald-300 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              help you succeed
            </span>
          </h1>
          <p className="hero-sub mx-auto mt-6 max-w-2xl text-xl leading-relaxed text-slate-400">
            Have a question, need a demo, or want to discuss an enterprise plan? Our team responds within one business day.
          </p>

          {/* Quick contact pills */}
          <div className="hero-cta mt-10 flex flex-wrap items-center justify-center gap-4">
            <a
              href="mailto:hello@worksyncpro.com"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-400"
            >
              <Mail className="h-4 w-4" />
              hello@worksyncpro.com
            </a>
            <a
              href="tel:+15551234567"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:border-emerald-500/40 hover:text-emerald-400"
            >
              <Phone className="h-4 w-4" />
              +1 (555) 123-4567
            </a>
          </div>
        </div>
      </section>

      {/* ── SUPPORT OPTIONS ── */}
      <section className="border-y border-slate-800 bg-slate-900">
        <div className="container py-10">
          <div className="reveal grid gap-6 md:grid-cols-3">
            {supportOptions.map((opt, i) => (
              <div
                key={opt.title}
                className="flex items-start gap-4"
                style={{ transitionDelay: `${i * 80}ms` }}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <opt.icon className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <p className="font-semibold text-white">{opt.title}</p>
                  <p className="mt-0.5 text-sm text-slate-400">{opt.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FORM + INFO ── */}
      <section className="bg-white py-24">
        <div className="container">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-2">

            {/* Contact Form */}
            <div className="reveal">
              {submitted ? (
                <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 p-12 text-center">
                  <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
                    <CheckCircle className="h-8 w-8 text-emerald-600" />
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-gray-900">Message sent!</h3>
                  <p className="mt-3 text-gray-500">
                    Thanks for reaching out. We&apos;ll get back to you within one business day.
                  </p>
                  <button
                    onClick={() => setSubmitted(false)}
                    className="mt-8 text-sm font-medium text-emerald-600 hover:underline"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
                  <h2 className="font-serif text-2xl font-bold text-gray-900">Send us a message</h2>
                  <p className="mt-1 mb-8 text-sm text-gray-500">
                    Fill out the form and we&apos;ll get back to you within 24 hours.
                  </p>

                  <form
                    className="space-y-5"
                    onSubmit={(e) => { e.preventDefault(); setSubmitted(true) }}
                  >
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1 block text-sm font-medium text-gray-700">First Name</label>
                        <input
                          type="text"
                          required
                          placeholder="Jane"
                          className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-medium text-gray-700">Last Name</label>
                        <input
                          type="text"
                          required
                          placeholder="Smith"
                          className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">Work Email</label>
                      <input
                        type="email"
                        required
                        placeholder="jane@company.com"
                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">Company</label>
                      <input
                        type="text"
                        placeholder="Acme Corp (optional)"
                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">Subject</label>
                      <input
                        type="text"
                        required
                        placeholder="How can we help you?"
                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">Message</label>
                      <textarea
                        required
                        rows={4}
                        placeholder="Tell us more about your inquiry..."
                        className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:border-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full rounded-xl bg-emerald-600 py-3 font-semibold text-white transition-colors hover:bg-emerald-700"
                    >
                      Send Message
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Contact Info */}
            <div className="reveal space-y-6" style={{ transitionDelay: "100ms" }}>
              <div>
                <h2 className="font-serif text-2xl font-bold text-gray-900">Contact information</h2>
                <p className="mt-3 leading-relaxed text-gray-500">
                  Our team is available Monday through Friday. For urgent matters, Enterprise customers have access to 24/7 phone support.
                </p>
              </div>

              <div className="space-y-4">
                {contactChannels.map(({ icon: Icon, title, desc, value, badge }) => (
                  <div
                    key={title}
                    className="flex items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5 transition-all duration-300 hover:border-emerald-200 hover:shadow-md"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50">
                      <Icon className="h-5 w-5 text-emerald-600" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-gray-900">{title}</p>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          {badge}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-gray-400">{desc}</p>
                      <p className="mt-1.5 whitespace-pre-line text-sm font-medium text-gray-700">{value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Enterprise callout */}
              <div className="rounded-2xl border border-emerald-200 bg-linear-to-br from-emerald-50 to-teal-50 p-6">
                <h3 className="font-semibold text-gray-900">Enterprise Sales</h3>
                <p className="mt-2 text-sm text-gray-600">
                  Need custom pricing, dedicated infrastructure, or a tailored contract? Our enterprise team builds solutions for organizations of any size.
                </p>
                <Link
                  href="/demo"
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 transition-colors hover:text-emerald-600"
                >
                  Request an enterprise demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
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
            <h2 className="font-serif text-4xl font-bold text-gray-900">Quick answers</h2>
            <p className="mt-4 text-lg text-gray-500">Common questions from new customers</p>
          </div>

          <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
            {faqs.map((faq, i) => (
              <div
                key={faq.q}
                className="reveal rounded-2xl border border-gray-200 bg-white p-6 transition-all duration-300 hover:border-emerald-200 hover:shadow-lg hover:shadow-emerald-50"
                style={{ transitionDelay: `${i * 80}ms` }}
              >
                <h3 className="font-semibold text-gray-900">{faq.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-500">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
