import {
  Activity, ArrowRight, Award, BarChart3, Briefcase, Calendar,
  Check, CheckCircle2, Clock, CreditCard, FileText, Globe, LayoutDashboard,
  LogOut, Megaphone, MessageSquare, Scan, Settings, Shield, Star,
  Target, TrendingUp, UserPlus, Users, Zap, Heart, Layers
} from "lucide-react"
import Link from "next/link"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "products", key)


/* ── Module data ───────────────────────────────────────────── */
const MODULES = [
  {
    id: "core-hr",
    label: text("copy-69f4ad28d8e3"),
    icon: Users,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 12%, transparent)",
    headline: text("copy-bcab386ae9ea"),
    sub: text("copy-b2a914133179"),
    features: [
      { slug: getFeatureSlug("Live Dashboard"), icon: Activity,      name: text("copy-24907a79b7cb"),       desc: text("copy-039a8b445f4b") },
      { slug: getFeatureSlug("Employee Directory"), icon: Users,         name: text("copy-85739762c6ee"),    desc: text("copy-eb7cb9c38e22") },
      { slug: getFeatureSlug("Organization Chart"), icon: LayoutDashboard,name: text("copy-f0d1a5d9ae23"),  desc: text("copy-48264455156c") },
      { slug: getFeatureSlug("Employee Self-Service"), icon: UserPlus,      name: text("copy-536a694d5582"), desc: text("copy-716a89d6fdff") },
      { slug: getFeatureSlug("Team View"), icon: Users,         name: text("copy-be4fa9604852"),             desc: text("copy-ad610a558f34") },
      { slug: getFeatureSlug("Document Vault"), icon: FileText,      name: text("copy-0394ca262c99"),        desc: text("copy-5e2e3b8c83a1") },
      { slug: getFeatureSlug("Asset Management"), icon: Settings,      name: text("copy-2fe368d1be59"),      desc: text("copy-676e6af6a57c") },
      { slug: getFeatureSlug("Global Compliance & Visas"), icon: Globe,         name: text("copy-fdbf07724487"), desc: text("copy-a88b276ee8ae") },
    ],
  },
  {
    id: "time-leave",
    label: text("copy-8484562bcad2"),
    icon: Clock,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 10%, transparent)",
    headline: text("copy-7429684b55e0"),
    sub: text("copy-6b33e78f9c43"),
    features: [
      { slug: getFeatureSlug("GPS Attendance"), icon: Clock,    name: text("copy-47afce688ffd"),    desc: text("copy-f48b973694bd") },
      { slug: getFeatureSlug("QR & Biometric"), icon: Scan,     name: text("copy-52ddca237644"),    desc: text("copy-b8b29663920c") },
      { slug: getFeatureSlug("Leave Management"), icon: Calendar, name: text("copy-5cff70f0505b"),  desc: text("copy-1bde2f1ecc94") },
      { slug: getFeatureSlug("Timesheets"), icon: FileText, name: text("copy-cc16b2df05b1"),         desc: text("copy-bcee90a5b9e7") },
      { slug: getFeatureSlug("Shift Scheduling"), icon: Clock,    name: text("copy-e2036812bb0b"),   desc: text("copy-9e2d0d89ffc7") },
      { slug: getFeatureSlug("Overtime Approval"), icon: Clock,    name: text("copy-ef69dc2c8c25"),  desc: text("copy-54e233259c3d") },
    ],
  },
  {
    id: "payroll",
    label: text("copy-53fe8dfb6d9e"),
    icon: CreditCard,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 10%, transparent)",
    headline: text("copy-a60e8f226f6b"),
    sub: text("copy-1599597affbe"),
    features: [
      { slug: getFeatureSlug("Payroll Processing"), icon: CreditCard, name: text("copy-6d3fc8dceeb3"),     desc: text("copy-bedafe529189") },
      { slug: getFeatureSlug("Payslip Generation"), icon: FileText,   name: text("copy-ffec3410d8d6"),     desc: text("copy-eef07270d2e5") },
      { slug: getFeatureSlug("Multi-Currency Support"), icon: Globe,      name: text("copy-7524de5c5337"),  desc: text("copy-4787d937c47d") },
      { slug: getFeatureSlug("Tax Compliance"), icon: Shield,     name: text("copy-fe4c2dfe2783"),          desc: text("copy-73ce50cec079") },
      { slug: getFeatureSlug("Benefits Administration"), icon: Award,      name: text("copy-0356bab5de98"), desc: text("copy-f7a0a94d85f2") },
      { slug: getFeatureSlug("Expense Management"), icon: FileText,   name: text("copy-398710cc3ff4"),      desc: text("copy-356cf307a825") },
      { slug: getFeatureSlug("Leave Encashment"), icon: CreditCard, name: text("copy-4bde9f106517"),        desc: text("copy-cf415849d637") },
    ],
  },
  {
    id: "talent",
    label: text("copy-faf331e0947c"),
    icon: Target,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 10%, transparent)",
    headline: text("copy-f6f33d8eb1ef"),
    sub: text("copy-b8b620097740"),
    features: [
      { slug: getFeatureSlug("Performance Reviews"), icon: Target,      name: text("copy-e21d66ec8e02"),   desc: text("copy-e3f3ef5d7ff8") },
      { slug: getFeatureSlug("OKR / Goal Tracking"), icon: TrendingUp,  name: text("copy-05b64f109914"),   desc: text("copy-d728437027d9") },
      { slug: getFeatureSlug("Pulse Surveys"), icon: Activity,    name: text("copy-272b7f672be1"),          desc: text("copy-0894a4f73701") },
      { slug: getFeatureSlug("Succession Planning"), icon: TrendingUp,  name: text("copy-05c2179565ef"),    desc: text("copy-e51d30d62229") },
      { slug: getFeatureSlug("Workforce Planning"), icon: Layers,      name: text("copy-af2503709c2f"),     desc: text("copy-615a9ef76809") },
      { slug: getFeatureSlug("Wellness & Engagement"), icon: Heart,       name: text("copy-d30a6abf5fbb"),  desc: text("copy-e1a07bd6e9aa") },
      { slug: getFeatureSlug("Disciplinary Actions"), icon: Shield,      name: text("copy-d5c3b7a20740"),   desc: text("copy-556cb952c4d3") },
      { slug: getFeatureSlug("Recognition & Badges"), icon: Award,       name: text("copy-948287ba0d8e"),   desc: text("copy-f7db13bd63c4") },
    ],
  },
  {
    id: "recruitment",
    label: text("copy-9396ed8f2948"),
    icon: Briefcase,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 10%, transparent)",
    headline: text("copy-c67c81437f16"),
    sub: text("copy-05d97fe5562f"),
    features: [
      { slug: getFeatureSlug("Job Board Publishing"), icon: Briefcase,  name: text("copy-628f2b7a72ee"),   desc: text("copy-3e7b2e195fd5") },
      { slug: getFeatureSlug("Applicant Tracking"), icon: Users,      name: text("copy-9ad97b2f91cc"),     desc: text("copy-a39ff48b401a") },
      { slug: getFeatureSlug("Interview Scheduling"), icon: Calendar,   name: text("copy-0b3657513e06"),   desc: text("copy-5b432203048a") },
      { slug: getFeatureSlug("Offer Letter Automation"), icon: FileText,   name: text("copy-f42f4259fb82"),desc: text("copy-67fc04029c92") },
      { slug: getFeatureSlug("Onboarding Tasks"), icon: UserPlus,   name: text("copy-0c07a66958c7"),       desc: text("copy-18816f1b3559") },
      { slug: getFeatureSlug("Employee Offboarding"), icon: LogOut,     name: text("copy-d489d87dc305"),   desc: text("copy-3469038c40cf") },
    ],
  },
  {
    id: "productivity",
    label: text("copy-f42bca637cb3"),
    icon: MessageSquare,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 10%, transparent)",
    headline: text("copy-4c8ec0fb8587"),
    sub: text("copy-8857f53b183e"),
    features: [
      { slug: getFeatureSlug("Project Management"), icon: Briefcase,    name: text("copy-58a34ff5ee9e"),      desc: text("copy-a2064fdba389") },
      { slug: getFeatureSlug("Task Management"), icon: CheckCircle2, name: text("copy-cc79b9ae1101"),          desc: text("copy-be5a62b4c152") },
      { slug: getFeatureSlug("Internal Messaging"), icon: MessageSquare,name: text("copy-90aab33b8231"),       desc: text("copy-6198c56e9d0e") },
      { slug: getFeatureSlug("Company Announcements"), icon: Megaphone,    name: text("copy-f7d420e5af19"),   desc: text("copy-1696473c84ba") },
      { slug: getFeatureSlug("Knowledge Base (coming soon)"), icon: BookOpen,     name: text("copy-f877d5d3533a"),   desc: text("copy-5fa86453ce80") },
    ],
  },
  {
    id: "analytics",
    label: text("copy-d4327ba1b670"),
    icon: BarChart3,
    color: "var(--primary)",
    colorMix: "color-mix(in srgb, var(--primary) 10%, transparent)",
    headline: text("copy-785999cbc203"),
    sub: text("copy-426ebe1c0a54"),
    features: [
      { slug: getFeatureSlug("HR Analytics Dashboard"), icon: BarChart3, name: text("copy-53cd3ef80076"), desc: text("copy-98edf26ab203") },
      { slug: getFeatureSlug("Custom Report Builder"), icon: FileText,  name: text("copy-1163252dcb34"),  desc: text("copy-d348a62e717b") },
      { slug: getFeatureSlug("Audit Logs"), icon: Shield,    name: text("copy-5428d7fe5929"),              desc: text("copy-c63c5cc14529") },
      { slug: getFeatureSlug("System Configuration"), icon: Settings,  name: text("copy-a9fcf87f2489"),   desc: text("copy-265009e1489c") },
      { slug: getFeatureSlug("Multi-tenancy"), icon: Globe,     name: text("copy-541d7d6c9a83"),           desc: text("copy-7953d1ea3b58") },
      { slug: getFeatureSlug("Webhooks & API"), icon: Zap,       name: text("copy-6083a2daf256"),          desc: text("copy-3c229d4e57f6") },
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
function OriginalView() {

  return (
    <main className="product-page" style={{ background: "var(--background)", color: "var(--text-primary)", overflowX: "hidden" }}>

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
            <span className="section-badge"><span className="pulse-dot" /> {text("copy-b89bdc1a0745")}</span>
          </div>
          <h1 className="hero-title font-serif" style={{
            fontSize: "clamp(2.25rem, 5.5vw, 4.25rem)",
            lineHeight: 1.07, fontWeight: 500, letterSpacing: "-0.025em",
            margin: "0 auto 1.25rem",
          }}>
            {text("copy-fb6f5b3c812d")}{" "}
            <span className="shimmer-text">{text("copy-1bfb1dda6c4e")}</span>
          </h1>
          <p className="hero-sub" style={{
            fontSize: "clamp(1rem, 2vw, 1.2rem)", color: "var(--text-muted)",
            maxWidth: "34rem", margin: "0 auto 2.5rem", lineHeight: 1.75,
          }}>
            {text("copy-b493cc8c4d98")}</p>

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
              { val: "7",   label: text("copy-a8d02a495856") },
              { val: "40+", label: text("copy-24b16ede17e1") },
              { val: "1",   label: text("copy-86be959e79d7") },
              { val: "∞",   label: text("copy-814fe33f11b3") },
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
              {features.map(({ icon: FIcon, name, desc, slug }, fi) => {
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
                      <span className="flex items-center gap-1 hover:text-primary transition-colors" style={{ fontSize: "0.6875rem", color: "var(--text-muted)" }}>
                        {text("copy-65d615531022")}<ArrowRight size={10} className="group-hover:translate-x-1 transition-transform" />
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
          <span className="section-badge mb-4 inline-flex"><Star size={11} /> {text("copy-40a103133698")}</span>
          <h2 className="font-serif mt-4 mb-4" style={{ fontSize: "clamp(1.5rem, 3vw, 2.5rem)", fontWeight: 500 }}>
            {text("copy-809457ed3760")}</h2>
          <p className="mb-8" style={{ fontSize: "1rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
            {text("copy-c7a77d782f8f")}</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-10 text-left">
            {[
              text("copy-356578568e53"), text("copy-2215d5f7b848"), text("copy-f3b0e5a6f0a7"),
              text("copy-00a8205424c2"),         text("copy-403151089cb1"),    text("copy-f94d231989f2"),
              text("copy-77f1dc1f3d39"),       text("copy-7091d5313a0f"), text("copy-3b105035bd5d"),
            ].map(item => (
              <div key={item} className="flex items-center gap-2" style={{ fontSize: "0.875rem" }}>
                <Check size={14} className="text-green-400 flex-shrink-0" /> {item}
              </div>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link href={text("url-7394a2bb7666")} className="btn-primary">{text("copy-714c95769f7c")}<ArrowRight size={15} /></Link>
            <Link href={text("url-c918c7721b18")} className="btn-ghost">{text("copy-beae4de3a674")}</Link>
          </div>
        </div>
      </section>

    </main>
  )
}
  return <OriginalView />
}
