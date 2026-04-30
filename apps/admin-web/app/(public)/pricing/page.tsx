"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { ArrowRight, Check, Minus, ChevronDown, Shield, RefreshCw, Award, Users, Star, Zap, TrendingUp } from "lucide-react"

function useScrollReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal,.reveal-scale")
    const io = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target) } }),
      { threshold: 0.08 }
    )
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  })
}

const featureRows = [
  { category: "Core HR", features: [
    { name: "Employee profiles",         s: true,  p: true,  e: true  },
    { name: "Org chart & hierarchy",     s: true,  p: true,  e: true  },
    { name: "Document vault",            s: "50GB", p: "500GB", e: "Unlimited" },
    { name: "Custom employee fields",    s: "5",   p: "Unlimited", e: "Unlimited" },
    { name: "Self-service portal",       s: true,  p: true,  e: true  },
    { name: "Onboarding checklists",     s: false, p: true,  e: true  },
  ]},
  { category: "Attendance", features: [
    { name: "Clock-in / clock-out",      s: true,  p: true,  e: true  },
    { name: "GPS geofencing",            s: false, p: true,  e: true  },
    { name: "Biometric sync",            s: false, p: true,  e: true  },
    { name: "Shift scheduling",          s: true,  p: true,  e: true  },
    { name: "Overtime rules",            s: false, p: true,  e: true  },
  ]},
  { category: "Payroll", features: [
    { name: "Payroll processing",        s: true,  p: true,  e: true  },
    { name: "Tax auto-calculation",      s: "1 country", p: "10 countries", e: "50+ countries" },
    { name: "Payslip generation",        s: true,  p: true,  e: true  },
    { name: "Direct bank transfer",      s: false, p: true,  e: true  },
    { name: "Benefits management",       s: false, p: true,  e: true  },
    { name: "Multi-currency payroll",    s: false, p: false, e: true  },
  ]},
  { category: "Integrations & Security", features: [
    { name: "Slack & Teams integration", s: false, p: true,  e: true  },
    { name: "SSO (SAML/OIDC)",          s: false, p: false, e: true  },
    { name: "Custom API access",         s: false, p: true,  e: true  },
    { name: "Audit logs",                s: false, p: true,  e: true  },
    { name: "SOC 2 Type II",            s: true,  p: true,  e: true  },
    { name: "Dedicated CSM",            s: false, p: false, e: true  },
  ]},
]

const faqs = [
  { q: "How does the 14-day free trial work?", a: "Sign up with your email — no credit card required. You get full access to the Professional plan for 14 days. At the end, choose the plan that fits or cancel with no charge." },
  { q: "Can I switch plans later?", a: "Absolutely. You can upgrade or downgrade at any time from your workspace settings. Billing is prorated automatically." },
  { q: "What counts as an 'employee' for billing?", a: "Any active user in your workspace — employees, managers, and HR admins. Deactivated accounts don't count toward your seat limit." },
  { q: "Do you offer discounts for non-profits or startups?", a: "Yes — we have a 50% non-profit discount and a startup program for companies under Series A with fewer than 50 employees. Contact us to apply." },
  { q: "How does the annual billing discount work?", a: "Paying annually gives you 20% off compared to monthly billing. Your subscription is charged once per year at the discounted rate." },
  { q: "Is my data secure?", a: "WorkSyncPro is SOC 2 Type II certified. Data is encrypted at rest (AES-256) and in transit (TLS 1.3). We perform regular penetration tests and maintain a public security status page." },
  { q: "Can I export my data if I cancel?", a: "Yes. You can export all your data in CSV or JSON format at any time, including after cancellation. We retain data for 90 days post-cancellation." },
  { q: "Do you offer implementation support?", a: "All plans include access to our onboarding docs and community. Professional includes a dedicated onboarding session, and Enterprise includes a dedicated CSM and custom implementation plan." },
]

function CellValue({ val }: { val: boolean | string }) {
  if (val === true) return <Check size={16} color="var(--primary)" strokeWidth={2.5} />
  if (val === false) return <Minus size={14} color="var(--text-muted)" />
  return <span style={{ fontSize: "0.8125rem", color: "var(--text-primary)", fontWeight: 500 }}>{val}</span>
}

const plans = [
  {
    name: "Starter",
    tag: "For small teams",
    perMo: 9,
    perAnnualMo: 7,
    maxSeats: 50,
    features: ["Core HR & employee profiles", "Basic attendance tracking", "Standard payroll (1 country)", "Email support", "50GB document storage"],
    cta: "Start free trial",
    href: "/demo",
    featured: false,
  },
  {
    name: "Professional",
    tag: "Most popular",
    perMo: 25,
    perAnnualMo: 20,
    maxSeats: 500,
    features: ["Everything in Starter", "Advanced payroll (10 countries)", "GPS & biometric attendance", "AI-powered insights", "Priority support & 99.9% SLA", "Slack & Teams integrations"],
    cta: "Start free trial",
    href: "/demo",
    featured: true,
  },
  {
    name: "Enterprise",
    tag: "For large orgs",
    perMo: null,
    perAnnualMo: null,
    maxSeats: Infinity,
    features: ["Everything in Professional", "Unlimited employees", "Multi-currency payroll (50+)", "SSO (SAML/OIDC) + audit logs", "Dedicated CSM & onboarding", "Custom integrations & SLAs"],
    cta: "Contact sales",
    href: "/contact",
    featured: false,
  },
]

export default function PricingPage() {
  useScrollReveal()
  const [annual, setAnnual] = useState(false)
  const [headcount, setHeadcount] = useState(25)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  return (
    <>
      {/* ── Hero ──────────────────────────────────────────── */}
      <section className="noise" style={{ background:"var(--background)",paddingTop:"6rem",paddingBottom:"4rem",textAlign:"center",position:"relative",overflow:"hidden" }}>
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
              Transparent pricing
            </span>
          </div>
          <h1 className="hero-title font-serif" style={{ fontSize:"clamp(2.5rem, 5vw, 4rem)",color:"var(--text-primary)",lineHeight:1.1,marginBottom:"1rem" }}>
            Pricing that scales with<br /><span className="shimmer-text">your team</span>
          </h1>
          <p className="hero-sub" style={{ fontSize:"1.125rem",color:"var(--text-muted)",maxWidth:"36rem",margin:"0 auto",lineHeight:1.75 }}>
            Per-employee pricing. No setup fees, no surprise charges. Slide to see your team&apos;s monthly cost.
          </p>
        </div>
      </section>

      {/* ── Controls + Pricing cards ──────────────────────── */}
      <section style={{ background:"var(--surface)",padding:"3rem 0 5rem",borderTop:"1px solid var(--border)" }}>
        <div className="container">

          {/* Controls: segmented toggle + headcount slider */}
          <div className="reveal" style={{ maxWidth:"36rem",margin:"0 auto 3rem",display:"flex",flexDirection:"column",gap:"1.25rem",alignItems:"center" }}>

            {/* Segmented toggle */}
            <div
              role="group"
              aria-label="Billing period"
              style={{ position:"relative",display:"inline-flex",padding:"4px",borderRadius:"999px",border:"1px solid var(--border)",background:"var(--surface)",boxShadow:"0 4px 16px rgba(0,0,0,0.08)" }}
            >
              <span
                aria-hidden="true"
                style={{
                  position:"absolute",top:"4px",bottom:"4px",
                  left: annual ? "calc(50%)" : "4px",
                  width:"calc(50% - 4px)",
                  borderRadius:"999px",
                  background:"linear-gradient(135deg, var(--primary), var(--accent-secondary, var(--primary-hover)))",
                  boxShadow:"0 4px 14px var(--primary-glow)",
                  transition:"left 0.35s var(--ease-spring)",
                }}
              />
              <button
                onClick={() => setAnnual(false)}
                aria-pressed={!annual}
                style={{ position:"relative",zIndex:1,padding:"0.5rem 1.5rem",border:"none",background:"transparent",color:!annual?"var(--background)":"var(--text-muted)",fontWeight:600,fontSize:"0.875rem",cursor:"pointer",transition:"color 0.3s",fontFamily:"inherit" }}
              >
                Monthly
              </button>
              <button
                onClick={() => setAnnual(true)}
                aria-pressed={annual}
                style={{ position:"relative",zIndex:1,padding:"0.5rem 1.5rem",border:"none",background:"transparent",color:annual?"var(--background)":"var(--text-muted)",fontWeight:600,fontSize:"0.875rem",cursor:"pointer",transition:"color 0.3s",display:"inline-flex",alignItems:"center",gap:"0.5rem",fontFamily:"inherit" }}
              >
                Annual
                <span style={{ fontSize:"0.625rem",fontWeight:700,padding:"2px 6px",borderRadius:"4px",background:annual?"rgba(255,255,255,0.22)":"var(--primary-glow)",color:annual?"var(--background)":"var(--primary)",transition:"background 0.3s, color 0.3s" }}>
                  −20%
                </span>
              </button>
            </div>

            {/* Headcount slider */}
            <div className="sheen" style={{ width:"100%",padding:"1.25rem 1.5rem",borderRadius:"1rem",background:"var(--surface)",border:"1px solid var(--border)" }}>
              <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"0.875rem" }}>
                <span className="font-mono" style={{ fontSize:"0.6875rem",color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.1em" }}>
                  <Users size={11} style={{ display:"inline",marginRight:"6px",verticalAlign:"-1px" }} />
                  Team size
                </span>
                <span style={{ display:"flex",alignItems:"baseline",gap:"0.25rem" }}>
                  <span className="font-serif" style={{ fontSize:"1.625rem",color:"var(--primary)",lineHeight:1,fontWeight:400 }}>
                    {headcount}{headcount >= 500 ? "+" : ""}
                  </span>
                  <span style={{ fontSize:"0.75rem",color:"var(--text-muted)" }}>
                    employee{headcount === 1 ? "" : "s"}
                  </span>
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={500}
                step={5}
                value={headcount}
                onChange={(e) => setHeadcount(Number(e.target.value))}
                aria-label="Team size"
                className="pricing-range"
                style={{ width:"100%", "--fill":`${((headcount - 5) / (500 - 5)) * 100}%` } as React.CSSProperties}
              />
              <div style={{ display:"flex",justifyContent:"space-between",marginTop:"0.5rem",fontSize:"0.6875rem",color:"var(--text-faint)",fontFamily:"monospace" }}>
                <span>5</span><span>50</span><span>200</span><span>500+</span>
              </div>
            </div>
          </div>

          {/* Plan cards */}
          <div className="grid-pricing" style={{ gap:"1.25rem",maxWidth:"62rem",margin:"0 auto" }}>
            {plans.map(({ name, tag, perMo, perAnnualMo, maxSeats, features, cta, href, featured }, i) => {
              const per = annual ? perAnnualMo : perMo
              const seats = Math.min(headcount, maxSeats === Infinity ? headcount : maxSeats)
              const fits = headcount <= maxSeats
              const monthlyTotal = per !== null ? seats * per : null
              return (
                <div
                  key={name}
                  className={`reveal sheen delay-${i + 1} ${featured ? "" : "lift card-glow"}`}
                  style={{
                    background: featured
                      ? "linear-gradient(160deg, var(--primary) 0%, var(--accent-secondary, var(--primary-hover)) 100%)"
                      : "var(--surface)",
                    border: featured ? "none" : "1px solid var(--border)",
                    borderRadius: "1.25rem",
                    padding: "2rem 1.75rem",
                    position: "relative",
                    transform: featured ? "translateY(-8px)" : undefined,
                    boxShadow: featured
                      ? "0 24px 60px -16px var(--primary-glow), 0 0 0 1px color-mix(in srgb, var(--primary) 20%, transparent)"
                      : undefined,
                    color: featured ? "#ffffff" : undefined,
                    overflow: "hidden",
                    isolation: "isolate",
                  }}
                >
                  {featured && (
                    <>
                      <div aria-hidden="true" style={{ position:"absolute",top:"-50%",right:"-20%",width:"70%",height:"100%",background:"radial-gradient(circle, rgba(255,255,255,0.18) 0%, transparent 60%)",pointerEvents:"none",filter:"blur(20px)",zIndex:0 }} />
                      <div aria-hidden="true" style={{ position:"absolute",bottom:"-60%",left:"-10%",width:"80%",height:"100%",background:"radial-gradient(circle, rgba(255,255,255,0.12) 0%, transparent 60%)",pointerEvents:"none",filter:"blur(24px)",zIndex:0 }} />
                      <div aria-hidden="true" style={{ position:"absolute",top:0,left:0,right:0,height:"1.5px",background:"linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)",backgroundSize:"200% 100%",animation:"color-flow 4s ease-in-out infinite",pointerEvents:"none",zIndex:1 }} />
                    </>
                  )}

                  <div style={{ position:"relative",zIndex:2 }}>
                    {/* Badge */}
                    {featured ? (
                      <span className="shimmer-badge" style={{ display:"inline-flex",alignItems:"center",gap:"0.375rem",padding:"0.25rem 0.75rem",background:"rgba(255,255,255,0.18)",border:"1px solid rgba(255,255,255,0.3)",borderRadius:"999px",fontSize:"0.6875rem",fontWeight:700,color:"#ffffff",fontFamily:"'JetBrains Mono', monospace",letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:"1rem",backdropFilter:"blur(8px)" }}>
                        <Star size={10} fill="#ffffff" stroke="none" />
                        Most popular
                      </span>
                    ) : (
                      <p style={{ fontSize:"0.6875rem",color:"var(--text-muted)",fontFamily:"'JetBrains Mono', monospace",marginBottom:"0.625rem",textTransform:"uppercase",letterSpacing:"0.08em" }}>
                        {tag}
                      </p>
                    )}

                    {/* Name */}
                    <p className="font-serif" style={{ fontSize:"1.625rem",fontWeight:400,color:featured?"#ffffff":"var(--text-primary)",marginBottom:"0.25rem",letterSpacing:"-0.01em" }}>
                      {name}
                    </p>
                    <p style={{ fontSize:"0.8125rem",color:featured?"rgba(255,255,255,0.8)":"var(--text-muted)",marginBottom:"1.25rem",lineHeight:1.5 }}>
                      {features[0]}
                    </p>

                    {/* Price */}
                    <div style={{ marginBottom:"1.25rem",paddingBottom:"1.25rem",borderBottom:featured?"1px solid rgba(255,255,255,0.18)":"1px solid var(--border)" }}>
                      {per !== null ? (
                        <>
                          <div style={{ display:"flex",alignItems:"baseline",gap:"0.25rem" }}>
                            <span style={{ fontSize:"0.9375rem",color:featured?"rgba(255,255,255,0.7)":"var(--text-muted)" }}>$</span>
                            <span className="font-serif" style={{ fontSize:"3.25rem",lineHeight:1,fontWeight:400,color:featured?"#ffffff":"var(--text-primary)",letterSpacing:"-0.02em",transition:"color 0.3s" }}>
                              {per}
                            </span>
                            <span style={{ fontSize:"0.8125rem",color:featured?"rgba(255,255,255,0.7)":"var(--text-muted)" }}>/emp/mo</span>
                          </div>
                          <p style={{ marginTop:"0.5rem",fontSize:"0.8125rem",fontFamily:"'JetBrains Mono', monospace",color:featured?"rgba(255,255,255,0.85)":"var(--text-primary)",fontWeight:500 }}>
                            {fits ? (
                              <>
                                <span style={{ color:featured?"rgba(255,255,255,0.6)":"var(--text-muted)" }}>Your team:</span>{" "}
                                ${(monthlyTotal ?? 0).toLocaleString()}/mo
                                {annual && <span style={{ color:featured?"rgba(255,255,255,0.6)":"var(--text-muted)" }}> · billed yearly</span>}
                              </>
                            ) : (
                              <span style={{ color:featured?"rgba(255,255,255,0.65)":"var(--text-muted)" }}>
                                Beyond {maxSeats} seats — see Enterprise →
                              </span>
                            )}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="font-serif" style={{ fontSize:"2.5rem",lineHeight:1,color:"var(--text-primary)",fontWeight:400,letterSpacing:"-0.02em" }}>Custom</p>
                          <p style={{ marginTop:"0.5rem",fontSize:"0.8125rem",fontFamily:"'JetBrains Mono', monospace",color:"var(--text-muted)" }}>Volume pricing & custom terms</p>
                        </>
                      )}
                    </div>

                    {/* Features */}
                    <ul style={{ listStyle:"none",padding:0,margin:0,marginBottom:"1.5rem",display:"flex",flexDirection:"column",gap:"0.625rem" }}>
                      {features.slice(1).map((f, fi) => (
                        <li key={fi} style={{ display:"flex",gap:"0.625rem",alignItems:"flex-start" }}>
                          <span style={{ width:"1rem",height:"1rem",borderRadius:"50%",background:featured?"rgba(255,255,255,0.22)":"var(--primary-glow)",border:featured?"1px solid rgba(255,255,255,0.3)":"1px solid color-mix(in srgb, var(--primary) 25%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:"2px" }}>
                            <Check size={9} color={featured?"#ffffff":"var(--primary)"} strokeWidth={3} />
                          </span>
                          <span style={{ fontSize:"0.875rem",color:featured?"rgba(255,255,255,0.92)":"var(--text-muted)",lineHeight:1.55 }}>{f}</span>
                        </li>
                      ))}
                    </ul>

                    {/* CTA */}
                    <Link
                      href={href}
                      className={featured ? "" : "btn-ghost"}
                      style={{
                        width:"100%",justifyContent:"center",display:"inline-flex",alignItems:"center",gap:"0.5rem",
                        padding:"0.875rem 1.25rem",borderRadius:"0.625rem",fontWeight:600,fontSize:"0.9375rem",
                        textDecoration:"none",transition:"all 0.25s var(--ease-spring)",
                        ...(featured ? { background:"#ffffff",color:"var(--primary-dark)",boxShadow:"0 8px 22px -6px rgba(0,0,0,0.18)" } : {}),
                      }}
                      onMouseEnter={featured ? (e) => { const el = e.currentTarget as HTMLElement; el.style.transform="translateY(-2px)"; el.style.boxShadow="0 12px 28px -6px rgba(0,0,0,0.25)" } : undefined}
                      onMouseLeave={featured ? (e) => { const el = e.currentTarget as HTMLElement; el.style.transform=""; el.style.boxShadow="0 8px 22px -6px rgba(0,0,0,0.18)" } : undefined}
                    >
                      {cta} <ArrowRight size={15} />
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Inline trust strip */}
          <div className="reveal" style={{ marginTop:"2.5rem",display:"flex",flexWrap:"wrap",justifyContent:"center",alignItems:"center",gap:"1.75rem",fontSize:"0.8125rem",color:"var(--text-muted)" }}>
            {[
              { icon: Check,       label: "14-day free trial" },
              { icon: Shield,      label: "No credit card required" },
              { icon: Zap,         label: "Setup in 48 hours" },
              { icon: TrendingUp,  label: "Cancel anytime" },
            ].map(({ icon: Icon, label }, i) => (
              <span key={i} style={{ display:"inline-flex",alignItems:"center",gap:"0.4rem" }}>
                <Icon size={13} color="var(--primary)" />
                {label}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Comparison table ─────────────────────────────── */}
      <section style={{ background:"var(--background)",padding:"5rem 0",borderTop:"1px solid var(--border)" }}>
        <div className="container">
          <div className="reveal" style={{ textAlign:"center",marginBottom:"3rem" }}>
            <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem,3vw,2.5rem)",color:"var(--text-primary)" }}>
              Compare <span className="shimmer-text">plans</span> in detail
            </h2>
          </div>
          <div style={{ overflowX:"auto" }}>
            <table style={{ width:"100%",borderCollapse:"collapse" }}>
              <thead>
                <tr style={{ position:"sticky",top:0,background:"var(--background)",zIndex:10,borderBottom:"2px solid var(--border)" }}>
                  <th style={{ width:"40%",textAlign:"left",padding:"1rem 0",fontSize:"0.8125rem",color:"var(--text-muted)",fontWeight:500 }}>Feature</th>
                  {plans.map(({ name, featured }, i) => (
                    <th key={i} style={{ textAlign:"center",padding:"1rem",fontSize:"0.9375rem",fontWeight:700,color:featured?"var(--primary)":"var(--text-primary)" }}>{name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {featureRows.map(({ category, features }) => (
                  <React.Fragment key={category}>
                    <tr style={{ background:"var(--surface)" }}>
                      <td colSpan={4} style={{ padding:"0.75rem 0",fontSize:"0.75rem",fontWeight:700,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:"monospace" }}>
                        {category}
                      </td>
                    </tr>
                    {features.map(({ name, s, p, e }, fi) => (
                      <tr key={fi} className="reveal" style={{ borderBottom:"1px solid var(--border)",transition:"background 0.15s" }}
                        onMouseEnter={ev => { (ev.currentTarget as HTMLElement).style.background="var(--surface)" }}
                        onMouseLeave={ev => { (ev.currentTarget as HTMLElement).style.background="" }}
                      >
                        <td style={{ padding:"0.875rem 0",fontSize:"0.9rem",color:"var(--text-muted)" }}>{name}</td>
                        <td style={{ textAlign:"center",padding:"0.875rem" }}><CellValue val={s} /></td>
                        <td style={{ textAlign:"center",padding:"0.875rem" }}><CellValue val={p} /></td>
                        <td style={{ textAlign:"center",padding:"0.875rem" }}><CellValue val={e} /></td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────── */}
      <section style={{ background:"var(--surface)",padding:"5rem 0",borderTop:"1px solid var(--border)" }}>
        <div className="container" style={{ maxWidth:"52rem",margin:"0 auto" }}>
          <div className="reveal" style={{ textAlign:"center",marginBottom:"3rem" }}>
            <span className="section-badge shimmer-badge" style={{ marginBottom:"1rem" }}>FAQ</span>
            <h2 className="font-serif" style={{ fontSize:"clamp(1.75rem,3vw,2.5rem)",color:"var(--text-primary)" }}>
              Frequently asked <span className="shimmer-text">questions</span>
            </h2>
          </div>
          <div style={{ display:"flex",flexDirection:"column",gap:"0" }}>
            {faqs.map(({ q, a }, i) => (
              <div key={i} className="reveal" style={{ borderBottom:"1px solid var(--border)" }}>
                <button onClick={() => setOpenFaq(openFaq === i ? null : i)} style={{ width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",padding:"1.25rem 0",background:"none",border:"none",cursor:"pointer",textAlign:"left",gap:"1rem",borderLeft:openFaq===i?"3px solid var(--primary)":"3px solid transparent",paddingLeft:openFaq===i?"1rem":"0",transition:"all 0.25s var(--ease-spring)" }}>
                  <span style={{ fontSize:"1rem",fontWeight:500,color:"var(--text-primary)" }}>{q}</span>
                  <ChevronDown size={18} color="var(--text-muted)" style={{ flexShrink:0,transform:openFaq===i?"rotate(180deg)":"none",transition:"transform 0.3s" }} />
                </button>
                <div className={`faq-content${openFaq === i ? " open" : ""}`}>
                  <p style={{ fontSize:"0.9375rem",color:"var(--text-muted)",lineHeight:1.75,paddingBottom:"1.25rem" }}>{a}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Trust strip ──────────────────────────────────── */}
      <section style={{ background:"var(--background)",padding:"4rem 0",borderTop:"1px solid var(--border)" }}>
        <div className="container">
          <div className="grid-3col" style={{ gap:"2rem" }}>
            {[
              { icon: RefreshCw, title: "Cancel anytime",   desc: "No long-term contracts. Cancel or downgrade at any point — your data stays yours." },
              { icon: Shield,    title: "No hidden fees",   desc: "The price you see is the price you pay. No setup fees, no per-module charges." },
              { icon: Award,     title: "SOC 2 Certified",  desc: "WorkSyncPro is independently audited and certified to the highest security standards." },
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
    </>
  )
}
