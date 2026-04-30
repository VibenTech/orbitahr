"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { ArrowRight, Check, Minus, ChevronDown, Shield, RefreshCw, Award } from "lucide-react"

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

const plans = [
  { name: "Starter",      monthlyPrice: 9,  annualPrice: 7,  tag: "For small teams",    featured: false, cta: "Start free trial", href: "/demo" },
  { name: "Professional", monthlyPrice: 25, annualPrice: 20, tag: "Most popular",        featured: true,  cta: "Start free trial", href: "/demo" },
  { name: "Enterprise",   monthlyPrice: null, annualPrice: null, tag: "For large orgs",  featured: false, cta: "Contact sales",    href: "/contact" },
]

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

export default function PricingPage() {
  useScrollReveal()
  const [annual, setAnnual] = useState(false)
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
          <div>
            <div className="hero-eyebrow" style={{ marginBottom:"1.25rem" }}>
              <span className="section-badge shimmer-badge">
                <span className="pulse-dot" />
                Transparent pricing
              </span>
            </div>
            <h1 className="hero-title font-serif" style={{ fontSize:"clamp(2.5rem, 5vw, 4rem)",color:"var(--text-primary)",lineHeight:1.1,marginBottom:"1rem" }}>
              Simple pricing,<br /><span className="shimmer-text">no surprises</span>
            </h1>
            <p className="hero-sub" style={{ fontSize:"1.125rem",color:"var(--text-muted)",maxWidth:"36rem",margin:"0 auto 2rem",lineHeight:1.75 }}>
              Every plan includes a 14-day free trial. Pick the tier that fits your team, switch any time.
            </p>
            {/* Billing toggle */}
            <div style={{ display:"inline-flex",alignItems:"center",gap:"0.875rem",background:"var(--surface)",border:"1px solid var(--border)",borderRadius:"999px",padding:"0.5rem 1rem" }}>
              <span style={{ fontSize:"0.875rem",color:annual?"var(--text-muted)":"var(--text-primary)",fontWeight:annual?400:600 }}>Monthly</span>
              <button onClick={()=>setAnnual(a=>!a)} style={{ width:"2.75rem",height:"1.5rem",borderRadius:"999px",background:annual?"var(--primary)":"var(--border)",border:"none",cursor:"pointer",position:"relative",transition:"background 0.25s" }} aria-label="Toggle annual billing">
                <span style={{ position:"absolute",top:"3px",left:annual?"calc(100% - 18px)":"3px",width:"18px",height:"18px",borderRadius:"50%",background:"white",transition:"left 0.25s var(--ease-spring)",boxShadow:"0 1px 4px rgba(0,0,0,0.25)" }} />
              </button>
              <span style={{ display:"flex",alignItems:"center",gap:"0.375rem" }}>
                <span style={{ fontSize:"0.875rem",color:annual?"var(--text-primary)":"var(--text-muted)",fontWeight:annual?600:400 }}>Annual</span>
                {annual&&<span style={{ fontSize:"0.625rem",fontWeight:700,color:"var(--primary)",background:"var(--primary-glow)",padding:"2px 6px",borderRadius:"4px" }}>SAVE 20%</span>}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Pricing cards ────────────────────────────────── */}
      <section style={{ background:"var(--surface)",padding:"3rem 0 5rem",borderTop:"1px solid var(--border)" }}>
        <div className="container">
          <div className="grid-pricing" style={{ gap:"1.5rem" }}>
            {plans.map(({name,monthlyPrice,annualPrice,tag,featured,cta,href},i)=>(
              <div key={i} className={`reveal card-glow sheen delay-${i+1} ${featured?"conic-border":"lift"}`}
                style={{ background:"var(--surface)",border:featured?"none":"1px solid var(--border)",borderRadius:"1.125rem",padding:"2.25rem",position:"relative",transform:featured?"scale(1.05)":undefined,boxShadow:featured?"var(--glow-hover)":undefined }}>
                {featured&&(
                  <div className="shimmer-badge" style={{ position:"absolute",top:"-1rem",left:"50%",transform:"translateX(-50%)",background:"var(--primary)",color:"var(--background)",fontSize:"0.6875rem",fontWeight:700,padding:"0.3125rem 0.875rem",borderRadius:"999px",whiteSpace:"nowrap" }}>
                    MOST POPULAR
                  </div>
                )}
                <p style={{ fontSize:"0.6875rem",fontFamily:"monospace",color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:"0.5rem" }}>{tag}</p>
                <p style={{ fontSize:"1.5rem",fontWeight:700,color:"var(--text-primary)",marginBottom:"1rem" }}>{name}</p>
                <div style={{ marginBottom:"0.5rem" }}>
                  {monthlyPrice!==null?(
                    <div style={{ display:"flex",alignItems:"baseline",gap:"0.25rem" }}>
                      <span style={{ fontSize:"0.875rem",color:"var(--text-muted)" }}>$</span>
                      <span className="font-serif" style={{ fontSize:"3.25rem",color:"var(--text-primary)",lineHeight:1,transition:"all 0.3s" }}>
                        {annual?annualPrice:monthlyPrice}
                      </span>
                      <span style={{ fontSize:"0.8125rem",color:"var(--text-muted)" }}>/emp/mo</span>
                    </div>
                  ):(
                    <p className="font-serif" style={{ fontSize:"2.5rem",color:"var(--text-primary)",lineHeight:1 }}>Custom</p>
                  )}
                  {annual&&monthlyPrice!==null&&(
                    <p style={{ fontSize:"0.75rem",color:"var(--primary)",marginTop:"0.25rem" }}>
                      Save ${((monthlyPrice-annualPrice!)*12).toFixed(0)}/employee/year
                    </p>
                  )}
                </div>
                <p style={{ fontSize:"0.8125rem",color:"var(--text-muted)",marginBottom:"2rem",lineHeight:1.6 }}>
                  {name==="Starter"?"Everything you need to get started. Up to 50 employees.":name==="Professional"?"Full-featured HRMS for growing companies. Up to 500 employees.":"Custom deployment, SLA guarantees, and white-glove support."}
                </p>
                <Link href={href} className={featured?"btn-primary":"btn-ghost"} style={{ width:"100%",justifyContent:"center",display:"flex" }}>
                  {cta} {featured&&<ArrowRight size={15}/>}
                </Link>
              </div>
            ))}
          </div>
          <p className="reveal" style={{ textAlign:"center",marginTop:"2rem",fontSize:"0.8125rem",color:"var(--text-muted)" }}>
            All plans include 14-day free trial · No credit card · Cancel anytime
          </p>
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
              {/* Sticky header */}
              <thead>
                <tr style={{ position:"sticky",top:0,background:"var(--background)",zIndex:10,borderBottom:"2px solid var(--border)" }}>
                  <th style={{ width:"40%",textAlign:"left",padding:"1rem 0",fontSize:"0.8125rem",color:"var(--text-muted)",fontWeight:500 }}>Feature</th>
                  {plans.map(({name,featured},i)=>(
                    <th key={i} style={{ textAlign:"center",padding:"1rem",fontSize:"0.9375rem",fontWeight:700,color:featured?"var(--primary)":"var(--text-primary)" }}>{name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {featureRows.map(({category,features})=>(
                  <React.Fragment key={category}>
                    <tr style={{ background:"var(--surface)" }}>
                      <td colSpan={4} style={{ padding:"0.75rem 0",fontSize:"0.75rem",fontWeight:700,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.08em",fontFamily:"monospace" }}>
                        {category}
                      </td>
                    </tr>
                    {features.map(({name,s,p,e},fi)=>(
                      <tr key={fi} className="reveal" style={{ borderBottom:"1px solid var(--border)",transition:"background 0.15s" }}
                        onMouseEnter={ev=>{(ev.currentTarget as HTMLElement).style.background="var(--surface)"}}
                        onMouseLeave={ev=>{(ev.currentTarget as HTMLElement).style.background=""}}
                      >
                        <td style={{ padding:"0.875rem 0",fontSize:"0.9rem",color:"var(--text-muted)" }}>{name}</td>
                        <td style={{ textAlign:"center",padding:"0.875rem" }}><CellValue val={s}/></td>
                        <td style={{ textAlign:"center",padding:"0.875rem" }}><CellValue val={p}/></td>
                        <td style={{ textAlign:"center",padding:"0.875rem" }}><CellValue val={e}/></td>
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
            {faqs.map(({q,a},i)=>(
              <div key={i} className="reveal" style={{ borderBottom:"1px solid var(--border)" }}>
                <button onClick={()=>setOpenFaq(openFaq===i?null:i)} style={{ width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",padding:"1.25rem 0",background:"none",border:"none",cursor:"pointer",textAlign:"left",gap:"1rem",borderLeft:openFaq===i?`3px solid var(--primary)`:"3px solid transparent",paddingLeft:openFaq===i?"1rem":"0",transition:"all 0.25s var(--ease-spring)" }}>
                  <span style={{ fontSize:"1rem",fontWeight:500,color:"var(--text-primary)" }}>{q}</span>
                  <ChevronDown size={18} color="var(--text-muted)" style={{ flexShrink:0,transform:openFaq===i?"rotate(180deg)":"none",transition:"transform 0.3s" }}/>
                </button>
                <div className={`faq-content${openFaq===i?" open":""}`}>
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
              {icon:RefreshCw,title:"Cancel anytime",desc:"No long-term contracts. Cancel or downgrade at any point — your data stays yours."},
              {icon:Shield,title:"No hidden fees",desc:"The price you see is the price you pay. No setup fees, no per-module charges."},
              {icon:Award,title:"SOC 2 Certified",desc:"WorkSyncPro is independently audited and certified to the highest security standards."},
            ].map(({icon:Icon,title,desc},i)=>(
              <div key={i} className={`reveal sheen lift delay-${i+1}`} style={{ textAlign:"center",padding:"1.5rem 1rem",borderRadius:"1rem",border:"1px solid var(--border)",background:"var(--surface)" }}>
                <div style={{ width:"3rem",height:"3rem",borderRadius:"1rem",background:"linear-gradient(135deg, var(--primary-glow), color-mix(in srgb, var(--accent-secondary, var(--primary-hover)) 12%, transparent))",border:"1px solid color-mix(in srgb, var(--primary) 25%, transparent)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 1rem",transition:"transform 0.3s var(--ease-spring)" }}>
                  <Icon size={20} color="var(--primary)"/>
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
