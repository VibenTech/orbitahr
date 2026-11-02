import {
  ArrowRight, BarChart3, Briefcase, Building2, Check, CheckCircle2,
  FileText, Globe, Laptop, MapPin, Shield, Star,
  TrendingUp, Users, Wrench, Zap,
} from "lucide-react"
import Link from "next/link"
import { CompanySizeTabs, WorkforceTypeTabs } from "@/components/use-cases-tabs"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "use-cases", key)


/* ── Data ──────────────────────────────────────────────────── */
const INDUSTRIES = [
  {
    id: "tech-saas",
    icon: Laptop,
    name: text("copy-0b34d98abea6"),
    desc: text("copy-ed6e76e9e18e"),
    features: [text("copy-267ed6d9a4d4"), text("copy-dfb129b96e1b"), text("copy-638cc31804a3"), text("copy-3582f5f83d1e")],
  },
  {
    id: "ecommerce",
    icon: Briefcase,
    name: text("copy-02d9be75b85e"),
    desc: text("copy-0818f92c104d"),
    features: [text("copy-e40d5674cfee"), text("copy-3a9a50c9c065"), text("copy-56babd9763e3"), text("copy-72bdacbb2bae")],
  },
  {
    id: "construction",
    icon: Wrench,
    name: text("copy-9dc7e90e56b2"),
    desc: text("copy-f4f08cce6861"),
    features: [text("copy-352f4f923d7b"), text("copy-015b748aa8e8"), text("copy-014ebdca205b"), text("copy-a00d3c2b07e2")],
  },
  {
    id: "hospitality",
    icon: Star,
    name: text("copy-fb6cd373360f"),
    desc: text("copy-ff4ac9eb20cb"),
    features: [text("copy-22b2c99f09cd"), text("copy-556fcee69b86"), text("copy-cdd3d8e04a1a"), text("copy-a15af8c26183")],
  },
  {
    id: "education",
    icon: FileText,
    name: text("copy-512ab3c6b986"),
    desc: text("copy-662e4a304d6e"),
    features: [text("copy-e387e5347789"), text("copy-bb1cd9e6b836"), text("copy-fa897cbf3a74"), text("copy-1db5fac7968f")],
  },
  {
    id: "healthcare",
    icon: Shield,
    name: text("copy-a64b892ff09a"),
    desc: text("copy-1727d55cbd6a"),
    features: [text("copy-3cd1ecee9d6f"), text("copy-3573e717b531"), text("copy-2ae571a84285"), text("copy-12e49df9a056")],
  },
  {
    id: "manufacturing",
    icon: Zap,
    name: text("copy-c6838ed989fd"),
    desc: text("copy-78f4dcc91b0b"),
    features: [text("copy-8870bc65a6fb"), text("copy-715868738931"), text("copy-b40a720f499e"), text("copy-41e9dd48fe1e")],
  },
  {
    id: "financial-services",
    icon: BarChart3,
    name: text("copy-fbe065970201"),
    desc: text("copy-ce58c9796d22"),
    features: [text("copy-691e6c3a197c"), text("copy-49ee4218c273"), text("copy-48dcc08b7694"), text("copy-37dd3308a61e")],
  },
  {
    id: "non-profit",
    icon: Globe,
    name: text("copy-40fe128bd9af"),
    desc: text("copy-c7915d256933"),
    features: [text("copy-80190b7bf8ff"), text("copy-7dba782e1c1c"), text("copy-376e6c3ddc3b"), text("copy-9d4736b9e406")],
  },
  {
    id: "it-consulting",
    icon: TrendingUp,
    name: text("copy-6dbcdb961ff0"),
    desc: text("copy-a945d5090772"),
    features: [text("copy-7a507de382b8"), text("copy-4bb0dcc0c78a"), text("copy-192323116704"), text("copy-2fa9dab060d0")],
  },
  {
    id: "pharma",
    icon: Building2,
    name: text("copy-e0adb060548c"),
    desc: text("copy-e227e61ffd09"),
    features: [text("copy-0e664e7396ea"), text("copy-07eedf0bd5d1"), text("copy-61ace99b5fcd"), text("copy-94c958ab73f3")],
  },
  {
    id: "staffing",
    icon: Users,
    name: text("copy-1ab18208bba3"),
    desc: text("copy-f62fcc78ddd8"),
    features: [text("copy-536d5b9e7966"), text("copy-a674783a704d"), text("copy-a089d2aaa8f0"), text("copy-dd4114f60a7a")],
  },
]


/* ════════════════════════════════════════════════════════════
   PAGE
   ════════════════════════════════════════════════════════════ */
function OriginalView() {
  return (
    <main className="use-cases-page" style={{ background: "var(--background)", color: "var(--text-primary)", overflowX: "hidden" }}>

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
            <span className="section-badge"><span className="pulse-dot" /> {text("copy-5a8874102f1f")}</span>
          </div>
          <h1 className="hero-title font-serif" style={{
            fontSize: "clamp(2.25rem, 5.5vw, 4.25rem)",
            lineHeight: 1.07, fontWeight: 500, letterSpacing: "-0.025em",
            margin: "0 auto 1.25rem",
          }}>
            {text("copy-424105a24f72")}{" "}
            <span className="shimmer-text">{text("copy-c9e9bd2307e8")}</span>
          </h1>
          <p className="hero-sub" style={{
            fontSize: "clamp(1rem, 2vw, 1.2rem)", color: "var(--text-muted)",
            maxWidth: "34rem", margin: "0 auto 2.5rem", lineHeight: 1.75,
          }}>
            {text("copy-2575a0aa7f0a")}</p>
          <div className="hero-cta flex flex-wrap justify-center gap-3">
            {[
              { label: text("copy-84d34d1dcd71"), href: text("url-fbbac41dd3d7") },
              { label: text("copy-c4cf18ff89a6"),     href: text("url-192a7af339be") },
              { label: text("copy-4b015967f476"), href: text("url-d2d450f2d575") },
            ].map(({ label, href }) => (
              <a key={label} href={href} className="btn-ghost text-sm"
                style={{ padding: "0.5rem 1.25rem", textDecoration: "none" }}>
                {label}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          BY COMPANY SIZE — tab UI, one card at a time
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="size" style={{ padding: "6rem 0", background: "var(--surface)", borderTop: "1px solid var(--border)", scrollMarginTop: "5rem" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "560px", margin: "0 auto 3.5rem" }}>
            <span className="section-badge mb-4 inline-flex"><Building2 size={11} /> {text("copy-84d34d1dcd71")}</span>
            <h2 className="font-serif mt-4 mb-3" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              {text("copy-5ef375f4ecfc")}</h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              {text("copy-fd66cbbda0f9")}</p>
          </div>

          <CompanySizeTabs />
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          BY INDUSTRY — individual anchored cards with features
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="industry" style={{ padding: "6rem 0", background: "var(--background)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "560px", margin: "0 auto 3.5rem" }}>
            <span className="section-badge mb-4 inline-flex"><Briefcase size={11} /> {text("copy-c4cf18ff89a6")}</span>
            <h2 className="font-serif mt-4 mb-3" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              {text("copy-6fb623f477aa")}</h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              {text("copy-d34a9b5b10c2")}</p>
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))",
            gap: "1rem",
          }}>
            {INDUSTRIES.map(({ id, icon: Icon, name, desc, features }, i) => (
              <div
                id={id}
                key={name}
                className="reveal lift rounded-2xl p-5 flex flex-col gap-3"
                style={{
                  background: "var(--surface)", border: "1px solid var(--border)",
                  transitionDelay: `${(i % 4) * 60}ms`,
                  scrollMarginTop: "6rem",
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
                <ul className="flex flex-col gap-1.5 mt-1">
                  {features.map(f => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 size={12} style={{ color: "var(--primary)", flexShrink: 0, marginTop: "2px" }} />
                      <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", lineHeight: 1.55 }}>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={text("url-c918c7721b18")}
                  className="flex items-center gap-1 text-xs font-medium mt-auto pt-3 transition-all hover:gap-2"
                  style={{ color: "var(--primary)", textDecoration: "none", borderTop: "1px solid var(--border)" }}
                >
                  {text("copy-4355edbac253")}<ArrowRight size={11} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          BY WORKFORCE TYPE — individual anchored cards
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section id="workforce" style={{ padding: "6rem 0", background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="text-center reveal" style={{ maxWidth: "560px", margin: "0 auto 3.5rem" }}>
            <span className="section-badge mb-4 inline-flex"><Users size={11} /> {text("copy-4b015967f476")}</span>
            <h2 className="font-serif mt-4 mb-3" style={{ fontSize: "clamp(1.875rem, 4vw, 3rem)", fontWeight: 500, lineHeight: 1.1 }}>
              {text("copy-6741419f7188")}</h2>
            <p style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
              {text("copy-49f02f0b3719")}</p>
          </div>

          <WorkforceTypeTabs />
        </div>
      </section>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          STATS STRIP
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section style={{ padding: "4rem 0", background: "var(--background)", borderTop: "1px solid var(--border)" }}>
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              { val: "5,000+", label: text("copy-4b2435dde5e4") },
              { val: "12+",    label: text("copy-812affe00246") },
              { val: "165+",   label: text("copy-9930a2458386") },
              { val: "4.8★",   label: text("copy-df99f9ff9fd5") },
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
          <span className="section-badge mb-5 inline-flex">{text("copy-ebe2c8cc1ee9")}</span>
          <h2 className="font-serif mt-4 mb-5" style={{ fontSize: "clamp(1.875rem, 4vw, 3.25rem)", fontWeight: 500, lineHeight: 1.1 }}>
            {text("copy-ff49e8f2f5a5")}</h2>
          <p className="mb-8" style={{ fontSize: "1.0625rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
            {text("copy-31de8569546a")}</p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link href={text("url-c918c7721b18")} className="btn-primary w-full sm:w-auto" style={{ fontSize: "1rem", padding: "0.9375rem 2rem" }}>
              {text("copy-4355edbac253")}<ArrowRight size={15} />
            </Link>
            <Link href={text("url-7394a2bb7666")} className="btn-ghost w-full sm:w-auto flex items-center justify-center gap-2" style={{ fontSize: "1rem", padding: "0.9375rem 2rem" }}>
              {text("copy-714c95769f7c")}</Link>
          </div>
          <p className="mt-6 flex flex-wrap justify-center items-center gap-4" style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
            <span className="flex items-center gap-1.5"><Check size={13} className="text-green-400" /> {text("copy-e3a5199f94c9")}</span>
            <span className="flex items-center gap-1.5"><Shield size={13} /> {text("copy-6703c4ef3f57")}</span>
          </p>
        </div>
      </section>

    </main>
  )
}
  return <OriginalView />
}
