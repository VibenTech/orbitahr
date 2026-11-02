import Link from "next/link"
import { ArrowRight, Check, Minus, Shield, RefreshCw, Users, Star, Zap, TrendingUp, Lock, Globe, HeadphonesIcon, Building2, ChevronRight } from "lucide-react"
import { PricingCalculator } from "@/components/pricing-calculator"
import { plans as defaultPlans } from "@/lib/pricing-data"
import { FaqAccordion } from "@/components/faq-accordion"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page }: { page: PublishedCmsPage }) {
  const text = (key: string) => originalText(page, "pricing", key)


const defaultFeatureRows = [
  { category: text("copy-69f4ad28d8e3"), features: [
    { name: text("copy-a1a35e2ee468"),         s: true,  p: true,  e: true  },
    { name: text("copy-c7f55a035ec6"),     s: true,  p: true,  e: true  },
    { name: text("copy-1be66d8c4689"),            s: "50GB", p: "500GB", e: "Unlimited" },
    { name: text("copy-94238105f239"),    s: "5",   p: "Unlimited", e: "Unlimited" },
    { name: text("copy-d34ce6a833d3"),       s: true,  p: true,  e: true  },
    { name: text("copy-e390564832ed"),     s: false, p: true,  e: true  },
    { name: text("copy-23564464f88a"),     s: false, p: true,  e: true  },
    { name: text("copy-3a20fc5c4ff8"),          s: false, p: false, e: true  },
  ]},
  { category: text("copy-b6f61fc5930f"), features: [
    { name: text("copy-5afb097e5dd6"),      s: true,  p: true,  e: true  },
    { name: text("copy-b78917d556a5"),            s: false, p: true,  e: true  },
    { name: text("copy-a6f11b1a081f"),            s: false, p: true,  e: true  },
    { name: text("copy-25fb87cfbaa3"),          s: true,  p: true,  e: true  },
    { name: text("copy-ac31b4df71aa"),            s: false, p: true,  e: true  },
    { name: text("copy-dea82aacc096"),    s: false, p: true,  e: true  },
    { name: text("copy-66d0865b4b6d"),                s: false, p: false, e: true  },
  ]},
  { category: text("copy-5cff70f0505b"), features: [
    { name: text("copy-92ee3681ea4a"), s: true,  p: true,  e: true  },
    { name: text("copy-3c6e07b2b46b"),       s: "3 policies", p: "Unlimited", e: "Unlimited" },
    { name: text("copy-e8754e8da123"),     s: true,  p: true,  e: true  },
    { name: text("copy-c4a76185f630"),           s: "1 region",   p: "5 regions",  e: "Unlimited"  },
    { name: text("copy-e5c71a5affaf"),s: false, p: true,  e: true  },
    { name: text("copy-a83df863a0ae"),        s: false, p: true,  e: true  },
  ]},
  { category: text("copy-53fe8dfb6d9e"), features: [
    { name: text("copy-1ffce56dcbd9"),        s: true,  p: true,  e: true  },
    { name: text("copy-c0c4efbcabfd"),      s: "1 country", p: "10 countries", e: "50+ countries" },
    { name: text("copy-caaffed93076"),        s: true,  p: true,  e: true  },
    { name: text("copy-57c62b1f2c1b"),      s: false, p: true,  e: true  },
    { name: text("copy-cc5c0eaedcbc"),       s: false, p: true,  e: true  },
    { name: text("copy-db21334c6e66"),    s: false, p: false, e: true  },
    { name: text("copy-6268c80ef393"), s: false, p: false, e: true  },
  ]},
  { category: text("copy-347810f79910"), features: [
    { name: text("copy-585bbf4ae571"), s: true,  p: true,  e: true  },
    { name: text("copy-d568256ca104"),           s: "50 apps/mo", p: "Unlimited", e: "Unlimited" },
    { name: text("copy-43c48f05263d"),         s: false, p: true,  e: true  },
    { name: text("copy-216d8f3bda92"),      s: false, p: true,  e: true  },
    { name: text("copy-e7885a5dd9b8"),         s: false, p: true,  e: true  },
    { name: text("copy-d2d50b4f73c7"),         s: false, p: false, e: true  },
    { name: text("copy-03d419bdec4e"),    s: false, p: false, e: true  },
  ]},
  { category: text("copy-69cfeb01fea3"), features: [
    { name: text("copy-c282a6fdcbaf"),          s: true,  p: true,  e: true  },
    { name: text("copy-57f032d060b8"),      s: true,  p: true,  e: true  },
    { name: text("copy-bbf80b8a2b3e"),     s: false, p: true,  e: true  },
    { name: text("copy-77999c8fe707"),       s: false, p: true,  e: true  },
    { name: text("copy-b78ec87e306c"),   s: false, p: true,  e: true  },
    { name: text("copy-a59b73d55cc4"), s: false, p: false, e: true  },
    { name: text("copy-6aa583def3d9"), s: false, p: false, e: true  },
  ]},
  { category: text("copy-f8748edb36e7"), features: [
    { name: text("copy-7753194ef685"), s: false, p: true,  e: true  },
    { name: text("copy-1afcedebe856"),          s: false, p: false, e: true  },
    { name: text("copy-0e6f140aabe9"),         s: false, p: true,  e: true  },
    { name: text("copy-569ef18ca840"),                s: false, p: true,  e: true  },
    { name: text("copy-ad9bd5b5a671"),           s: false, p: false, e: true  },
    { name: text("copy-6577f4f9e9bc"),     s: false, p: false, e: true  },
  ]},
  { category: text("copy-1e0f23b7ee16"), features: [
    { name: text("copy-1862a20b7e2b"), s: true, p: true, e: true  },
    { name: text("copy-26307ce73c1f"),             s: true, p: true, e: true  },
    { name: text("copy-403151089cb1"),               s: true, p: true, e: true  },
    { name: text("copy-421593654336"), s: false, p: true, e: true  },
    { name: text("copy-95826f01c5b5"),          s: false, p: "1 session", e: "Dedicated CSM" },
    { name: text("copy-e40b75655c73"), s: false, p: false, e: true  },
    { name: text("copy-034a967f5f34"), s: false, p: false, e: true  },
    { name: text("copy-576e89dc5f81"), s: false, p: false, e: true  },
  ]},
]


const defaultFaqs = [
  { q: text("copy-c69a5211cd6c"), a: text("copy-11d3794cef70") },
  { q: text("copy-9f639805761d"), a: text("copy-13f94d66207d") },
  { q: text("copy-76dbfd1dfe84"), a: text("copy-452208522ed6") },
  { q: text("copy-1d0fe8f0d3f7"), a: text("copy-f53cfb4b436b") },
  { q: text("copy-dd168dfb2d9e"), a: text("copy-bddffce59d0d") },
  { q: text("copy-cfa182c6c533"), a: text("copy-91c41a3faa2c") },
  { q: text("copy-9d5276e58549"), a: text("copy-67cb484b18f1") },
  { q: text("copy-bf759a07696b"), a: text("copy-f49a07d518ce") },
]


function CellValue({ val }: { val: boolean | string }) {
  if (val === true) return <span className="pricing-value-included"><Check size={16} aria-hidden="true" /><span className="sr-only">{text("copy-ba829a98b799")}</span></span>
  if (val === false) return <span className="pricing-value-excluded"><Minus size={14} aria-hidden="true" /><span className="sr-only">{text("copy-b665bfc292d9")}</span></span>
  return <span className="pricing-value-limit">{val}</span>
}


function OriginalView() {
  const featureRows = page.content.pricing?.comparisonGroups?.map(group => ({ category: group.category, features: group.features.map(f => ({name: f.name, s: f.values.starter ?? false, p: f.values.professional ?? false, e: f.values.enterprise ?? false})) })) ?? defaultFeatureRows;
  const faqs = page.content.pricing?.faqs?.map(faq => ({q: faq.question, a: faq.answer})) ?? defaultFaqs;
  const activePlans = page.content.pricing?.plans.map(plan => ({name:plan.name,tag:plan.tag,perMo:plan.monthlyPrice,perAnnualMo:plan.annualMonthlyPrice,maxSeats:plan.maxSeats,currency:plan.currency,billingBasis:plan.billingBasis,features:plan.features,cta:plan.cta,href:plan.href,featured:plan.featured})) ?? defaultPlans.map(plan => ({...plan, currency: plan.currency ?? "USD", billingBasis: plan.billingBasis ?? "PER_EMPLOYEE"}));

  const plans = activePlans
  return (
    <main className="pricing-page">
      {/* ── Hero ──────────────────────────────────────────── */}
      <section className="noise" style={{ background:"var(--background)",paddingTop:"clamp(2.5rem, 5vw, 4rem)",paddingBottom:"4rem",textAlign:"center",position:"relative",overflow:"hidden" }}>
        <div className="spotlight" />
        <div className="dot-grid" />
        <div className="beam" style={{ top:"50%" }} />
        <div className="orb" style={{ width:380,height:380,top:"10%",left:"-100px",background:"var(--primary-glow)" }} />
        <div className="orb" style={{ width:300,height:300,bottom:"-10%",right:"-80px",background:"var(--primary-glow)",animationDelay:"2.5s" }} />
        <div style={{ position:"absolute",top:"30%",left:"50%",transform:"translateX(-50%)",width:"600px",height:"300px",background:"radial-gradient(ellipse, var(--primary-glow) 0%, transparent 70%)",filter:"blur(40px)",pointerEvents:"none" }} />
        <div className="container" style={{ position:"relative",zIndex:5 }}>
          <div className="hero-eyebrow" style={{ marginBottom:"1.25rem" }}>
            <span className="section-badge shimmer-badge">
              <span className="pulse-dot" />
              {text("copy-55152d6e8614")}</span>
          </div>
          <h1 className="hero-title font-serif" style={{ fontSize:"clamp(2.5rem, 5vw, 4rem)",color:"var(--text-primary)",lineHeight:1.1,marginBottom:"1rem" }}>
            {text("copy-44fb014a995b")}<br /><span className="shimmer-text">{text("copy-fa622d4f104f")}</span>
          </h1>
          <p className="hero-sub" style={{ fontSize:"1.125rem",color:"var(--text-muted)",maxWidth:"36rem",margin:"0 auto",lineHeight:1.75 }}>
            {text("copy-2524a14a9207")}</p>
        </div>
      </section>

      {/* ── Controls + Pricing cards ──────────────────────── */}
      <PricingCalculator page={page} plans={activePlans} copy={Object.fromEntries((page.content.sections.find(s => s.id === "pricing-ui-copy")?.items ?? []).map(i => [i.id, i.body]))} />

      {/* ── Comparison table ─────────────────────────────── */}
      <section style={{ background:"var(--background)",padding:"clamp(3rem, 6vw, 5rem) 0",borderTop:"1px solid var(--border)" }}>
        <div className="container">
          <div className="reveal" style={{ textAlign:"center",marginBottom:"3rem" }}>
            <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem,3vw,2.5rem)",color:"var(--text-primary)" }}>
              {text("copy-2b06e4dab9d3")}<span className="shimmer-text">{text("copy-c404dc69b55c")}</span>
            </h2>
            <p className="pricing-comparison-intro">{text("copy-29cf72d77176")}</p>
          </div>
          <p id="pricing-comparison-help" className="pricing-comparison-hint">{text("copy-d560482fe236")}</p>
          <div className="pricing-comparison-legend" aria-label={text("copy-89b7ab2066af")}>
            <span><Check size={14} aria-hidden="true" /> {text("copy-ba829a98b799")}</span>
            <span><Minus size={14} aria-hidden="true" /> {text("copy-b665bfc292d9")}</span>
            <span>{text("copy-870b026a2e1f")}</span>
          </div>
          <div className="pricing-comparison-scroll" role="region" aria-label={text("copy-dbd963cc8dcc")} aria-describedby="pricing-comparison-help" tabIndex={0}>
            <table className="pricing-comparison-table">
              <caption className="sr-only">{text("copy-c423217e91c7")}</caption>
              <colgroup>
                <col className="pricing-feature-column" />
                <col /><col /><col />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" className="pricing-feature-heading">{text("copy-3d377ae910dc")}</th>
                  {plans.map(({ name, tag, featured }) => (
                    <th key={name} scope="col" className={`pricing-plan-heading${featured ? " is-featured" : ""}`}>
                      <span>{name}</span>
                      {featured ? <span className="pricing-popular-label">{text("copy-ad2ea9485094")}</span> : <span className="pricing-plan-tag">{tag}</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              {featureRows.map(({ category, features }) => (
                <tbody className="pricing-feature-group" key={category}>
                  <tr className="pricing-category-row">
                    <th scope="colgroup" colSpan={4}>{category}</th>
                  </tr>
                  {features.map(({ name, s, p, e }) => (
                    <tr key={name} className="pricing-comparison-row">
                      <th scope="row" className="pricing-feature-name">{name}</th>
                      <td><CellValue val={s} /></td>
                      <td className="pricing-professional-cell"><CellValue val={p} /></td>
                      <td><CellValue val={e} /></td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </div>
      </section>

      {/* ── Enterprise section ───────────────────────────── */}
      <section style={{ background:"var(--surface)",padding:"5rem 0",borderTop:"1px solid var(--border)" }}>
        <div className="container">
          {/* Header */}
          <div className="reveal" style={{ textAlign:"center",marginBottom:"3.5rem" }}>
            <span className="section-badge shimmer-badge" style={{ marginBottom:"1rem" }}>
              <Building2 size={10} style={{ display:"inline",marginRight:"6px",verticalAlign:"-1px" }} />
              {text("copy-a77404f97b70")}</span>
            <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem,3vw,2.5rem)",color:"var(--text-primary)",marginBottom:"1rem" }}>
              {text("copy-9c4b589c9b76")}<span className="shimmer-text">{text("copy-f14ff57ca5d5")}</span>
            </h2>
            <p style={{ fontSize:"1.0625rem",color:"var(--text-muted)",maxWidth:"40rem",margin:"0 auto",lineHeight:1.75 }}>
              {text("copy-7ad21b715ba2")}</p>
          </div>

          {/* Feature grid */}
          <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(17rem, 1fr))",gap:"1.25rem",marginBottom:"3rem" }}>
            {[
              {
                icon: Users,
                title: text("copy-9ae75971d053"),
                desc: text("copy-6ec6851e2f10"),
              },
              {
                icon: Globe,
                title: text("copy-e823ca6efaf6"),
                desc: text("copy-1289e62212bd"),
              },
              {
                icon: Lock,
                title: text("copy-7699cba6a447"),
                desc: text("copy-5ed0fa06b575"),
              },
              {
                icon: HeadphonesIcon,
                title: text("copy-30f1aec3c40e"),
                desc: text("copy-4ff04d64433f"),
              },
              {
                icon: Shield,
                title: text("copy-0161bf26e1f5"),
                desc: text("copy-493849ab3b5c"),
              },
              {
                icon: Zap,
                title: text("copy-063c48a755db"),
                desc: text("copy-a0492f33c196"),
              },
            ].map(({ icon: Icon, title, desc }, i) => (
              <div
                key={i}
                className={`reveal sheen lift delay-${i + 1}`}
                style={{ padding:"1.5rem",borderRadius:"1rem",border:"1px solid var(--border)",background:"var(--background)",display:"flex",flexDirection:"column",gap:"0.75rem" }}
              >
                <div style={{ width:"2.75rem",height:"2.75rem",borderRadius:"0.875rem",background:"linear-gradient(135deg, var(--primary-glow), color-mix(in srgb, var(--accent-secondary, var(--primary-hover)) 10%, transparent))",border:"1px solid color-mix(in srgb, var(--primary) 20%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>
                  <Icon size={18} color="var(--primary)" />
                </div>
                <h3 style={{ fontSize:"0.9375rem",fontWeight:600,color:"var(--text-primary)",lineHeight:1.35 }}>{title}</h3>
                <p style={{ fontSize:"0.875rem",color:"var(--text-muted)",lineHeight:1.65,margin:0 }}>{desc}</p>
              </div>
            ))}
          </div>

          {/* Enterprise CTA banner */}
          <div
            className="reveal sheen"
            style={{
              borderRadius:"1.5rem",
              padding:"3rem 2.5rem",
              background:"linear-gradient(135deg, color-mix(in srgb, var(--primary) 8%, var(--background)), color-mix(in srgb, var(--accent-secondary, var(--primary-hover)) 6%, var(--background)))",
              border:"1px solid color-mix(in srgb, var(--primary) 22%, transparent)",
              display:"flex",
              flexWrap:"wrap",
              alignItems:"center",
              justifyContent:"space-between",
              gap:"2rem",
              position:"relative",
              overflow:"hidden",
            }}
          >
            <div aria-hidden="true" style={{ position:"absolute",top:"-40%",right:"-5%",width:"320px",height:"320px",borderRadius:"50%",background:"radial-gradient(circle, var(--primary-glow) 0%, transparent 70%)",filter:"blur(48px)",pointerEvents:"none",opacity:0.6 }} />
            <div style={{ position:"relative",zIndex:1,flex:"1 1 24rem" }}>
              <p style={{ fontSize:"0.75rem",fontWeight:600,color:"var(--primary)",marginBottom:"0.625rem" }}>{text("copy-881d6688f383")}</p>
              <h3 className="font-serif" style={{ fontSize:"clamp(1.5rem,2.5vw,2rem)",color:"var(--text-primary)",marginBottom:"0.75rem",lineHeight:1.2 }}>
                {text("copy-464fc8a6f78e")}<em>{text("copy-4d040d3f6466")}</em> {text("copy-0ba876ed95c0")}</h3>
              <p style={{ fontSize:"0.9375rem",color:"var(--text-muted)",lineHeight:1.7,maxWidth:"36rem",marginBottom:"1.5rem" }}>
                {text("copy-bc54642ff7c0")}</p>
              <div style={{ display:"flex",flexWrap:"wrap",gap:"1.5rem",fontSize:"0.8125rem",color:"var(--text-muted)" }}>
                {[text("copy-2967d1c71040"),text("copy-9aa702daf08d"),text("copy-4c45be839335")].map((t, i) => (
                  <span key={i} style={{ display:"inline-flex",alignItems:"center",gap:"0.375rem" }}>
                    <Check size={13} color="var(--primary)" strokeWidth={2.5} />
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <div style={{ position:"relative",zIndex:1,display:"flex",flexDirection:"column",gap:"0.75rem",minWidth:"220px" }}>
              <Link
                href="/contact?plan=enterprise"
                className="btn-primary flex justify-center w-full"
              >
                {text("copy-440809507630")}<ChevronRight size={15} />
              </Link>
              <Link
                href="/demo"
                className="btn-ghost flex justify-center w-full"
                style={{ color: "var(--primary)", borderColor: "color-mix(in srgb, var(--primary) 35%, transparent)" }}
              >
                {text("copy-4355edbac253")}<ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────── */}
      <section style={{ background:"var(--background)",padding:"5rem 0",borderTop:"1px solid var(--border)" }}>
        <div className="container" style={{ maxWidth:"52rem",margin:"0 auto" }}>
          <div className="reveal" style={{ textAlign:"center",marginBottom:"3rem" }}>
            <span className="section-badge shimmer-badge" style={{ marginBottom:"1rem" }}>{text("copy-dbc468a14b60")}</span>
            <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem,3vw,2.5rem)",color:"var(--text-primary)" }}>
              {text("copy-add080152de5")}<span className="shimmer-text">{text("copy-17d5efa695de")}</span>
            </h2>
          </div>
          <FaqAccordion items={faqs} />
        </div>
      </section>

      {/* ── Trust strip ──────────────────────────────────── */}
      <section style={{ background:"var(--background)",padding:"4rem 0",borderTop:"1px solid var(--border)" }}>
        <div className="container">
          <div className="grid-3col" style={{ gap:"2rem" }}>
            {[
              { icon: RefreshCw, title: text("copy-0e043e9c9664"),   desc: text("copy-6d208ab7b1e4") },
              { icon: Shield,    title: text("copy-eb6889783ce4"),   desc: text("copy-9e1c72e6a3e5") },
              { icon: Shield,    title: text("copy-63998444145f"), desc: text("copy-14edecf13e32") },
            ].map(({ icon: Icon, title, desc }, i) => (
              <div key={i} className={`reveal sheen lift delay-${i + 1}`} style={{ textAlign:"center",padding:"1.5rem 1rem",borderRadius:"1rem",border:"1px solid var(--border)",background:"var(--surface)" }}>
                <div style={{ width:"3rem",height:"3rem",borderRadius:"1rem",background:"linear-gradient(135deg, var(--primary-glow), color-mix(in srgb, var(--accent-secondary, var(--primary-hover)) 12%, transparent))",border:"1px solid color-mix(in srgb, var(--primary) 25%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 1rem",transition:"transform 0.3s var(--ease-spring)" }}>
                  <Icon size={20} color="var(--primary)" />
                </div>
                <h3 style={{ fontSize:"1rem",fontWeight:600,color:"var(--text-primary)",marginBottom:"0.375rem" }}>{title}</h3>
                <p style={{ fontSize:"0.875rem",color:"var(--text-muted)",lineHeight:1.65 }}>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  )
}
  return <OriginalView />
}
