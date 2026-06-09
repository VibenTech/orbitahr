"use client"

import React, { useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, Users, Star, Zap, Shield, TrendingUp } from "lucide-react"

export const plans = [
  {
    name: "Starter",
    tag: "For small teams",
    perMo: 9,
    perAnnualMo: 7,
    maxSeats: 50,
    features: ["Core HR & employee profiles", "Basic attendance tracking", "Standard payroll (1 country)", "Email support", "50GB document storage"],
    cta: "Book a demo",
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
    cta: "Book a demo",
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

export function PricingCalculator() {
  const [annual, setAnnual] = useState(false)
  const [headcount, setHeadcount] = useState(25)

  return (
    <section style={{ background: "var(--surface)", padding: "3rem 0 5rem", borderTop: "1px solid var(--border)" }}>
      <div className="container">

        {/* Controls: segmented toggle + headcount slider */}
        <div className="reveal visible" style={{ maxWidth: "36rem", margin: "0 auto 3rem", display: "flex", flexDirection: "column", gap: "1.25rem", alignItems: "center" }}>

          {/* Segmented toggle */}
          <div
            role="group"
            aria-label="Billing period"
            style={{ position: "relative", display: "inline-flex", padding: "4px", borderRadius: "999px", border: "1px solid var(--border)", background: "var(--surface)", boxShadow: "0 4px 16px rgba(0,0,0,0.08)" }}
          >
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                top: "4px",
                bottom: "4px",
                left: annual ? "calc(50%)" : "4px",
                width: "calc(50% - 4px)",
                borderRadius: "999px",
                background: "linear-gradient(135deg, var(--primary), var(--accent-secondary, var(--primary-hover)))",
                boxShadow: "0 4px 14px var(--primary-glow)",
                transition: "left 0.35s var(--ease-spring)",
              }}
            />
            <button
              onClick={() => setAnnual(false)}
              aria-pressed={!annual}
              style={{ position: "relative", zIndex: 1, padding: "0.5rem 1.5rem", border: "none", background: "transparent", color: !annual ? "var(--background)" : "var(--text-muted)", fontWeight: 600, fontSize: "0.875rem", cursor: "pointer", transition: "color 0.3s", fontFamily: "inherit" }}
            >
              Monthly
            </button>
            <button
              onClick={() => setAnnual(true)}
              aria-pressed={annual}
              style={{ position: "relative", zIndex: 1, padding: "0.5rem 1.5rem", border: "none", background: "transparent", color: annual ? "var(--background)" : "var(--text-muted)", fontWeight: 600, fontSize: "0.875rem", cursor: "pointer", transition: "color 0.3s", display: "inline-flex", alignItems: "center", gap: "0.5rem", fontFamily: "inherit" }}
            >
              Annual
              <span style={{ fontSize: "0.625rem", fontWeight: 700, padding: "2px 6px", borderRadius: "4px", background: annual ? "rgba(255,255,255,0.22)" : "var(--primary-glow)", color: annual ? "var(--background)" : "var(--primary)", transition: "background 0.3s, color 0.3s" }}>
                −20%
              </span>
            </button>
          </div>

          {/* Headcount slider */}
          <div className="sheen" style={{ width: "100%", padding: "1.25rem 1.5rem", borderRadius: "1rem", background: "var(--surface)", border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.875rem" }}>
              <span className="font-mono" style={{ fontSize: "0.6875rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                <Users size={11} style={{ display: "inline", marginRight: "6px", verticalAlign: "-1px" }} />
                Team size
              </span>
              <span style={{ display: "flex", alignItems: "baseline", gap: "0.25rem" }}>
                <span className="font-serif" style={{ fontSize: "1.625rem", color: "var(--primary)", lineHeight: 1, fontWeight: 400 }}>
                  {headcount}{headcount >= 500 ? "+" : ""}
                </span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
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
              style={{ width: "100%", "--fill": `${((headcount - 5) / (500 - 5)) * 100}%` } as React.CSSProperties}
            />
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.5rem", fontSize: "0.6875rem", color: "var(--text-faint)", fontFamily: "monospace" }}>
              <span>5</span><span>50</span><span>200</span><span>500+</span>
            </div>
          </div>
        </div>

        {/* Plan cards */}
        <div className="grid-pricing" style={{ gap: "1.25rem", maxWidth: "62rem", margin: "0 auto" }}>
          {plans.map(({ name, tag, perMo, perAnnualMo, maxSeats, features, cta, href, featured }, i) => {
            const per = annual ? perAnnualMo : perMo
            const seats = Math.min(headcount, maxSeats === Infinity ? headcount : maxSeats)
            const fits = headcount <= maxSeats
            const monthlyTotal = per !== null ? seats * per : null
            return (
              <div
                key={name}
                className={`reveal sheen delay-${i + 1} ${featured ? "" : "lift card-glow"} visible`}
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
                    <div aria-hidden="true" style={{ position: "absolute", top: "-50%", right: "-20%", width: "70%", height: "100%", background: "radial-gradient(circle, rgba(255,255,255,0.18) 0%, transparent 60%)", pointerEvents: "none", filter: "blur(20px)", zIndex: 0 }} />
                    <div aria-hidden="true" style={{ position: "absolute", bottom: "-60%", left: "-10%", width: "80%", height: "100%", background: "radial-gradient(circle, rgba(255,255,255,0.12) 0%, transparent 60%)", pointerEvents: "none", filter: "blur(24px)", zIndex: 0 }} />
                    <div aria-hidden="true" style={{ position: "absolute", top: 0, left: 0, right: 0, height: "1.5px", background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent)", backgroundSize: "200% 100%", animation: "color-flow 4s ease-in-out infinite", pointerEvents: "none", zIndex: 1 }} />
                  </>
                )}

                <div style={{ position: "relative", zIndex: 2 }}>
                  {/* Badge */}
                  {featured ? (
                    <span className="shimmer-badge" style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", padding: "0.25rem 0.75rem", background: "rgba(255,255,255,0.18)", border: "1px solid rgba(255,255,255,0.3)", borderRadius: "999px", fontSize: "0.6875rem", fontWeight: 700, color: "#ffffff", fontFamily: "'JetBrains Mono', monospace", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: "1rem", backdropFilter: "blur(8px)" }}>
                      <Star size={10} fill="#ffffff" stroke="none" />
                      Most popular
                    </span>
                  ) : (
                    <p style={{ fontSize: "0.6875rem", color: "var(--text-muted)", fontFamily: "'JetBrains Mono', monospace", marginBottom: "0.625rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                      {tag}
                    </p>
                  )}

                  {/* Name */}
                  <p className="font-serif" style={{ fontSize: "1.625rem", fontWeight: 400, color: featured ? "#ffffff" : "var(--text-primary)", marginBottom: "0.25rem", letterSpacing: "-0.01em" }}>
                    {name}
                  </p>
                  <p style={{ fontSize: "0.8125rem", color: featured ? "rgba(255,255,255,0.8)" : "var(--text-muted)", marginBottom: "1.25rem", lineHeight: 1.5 }}>
                    {features[0]}
                  </p>

                  {/* Price */}
                  <div style={{ marginBottom: "1.25rem", paddingBottom: "1.25rem", borderBottom: featured ? "1px solid rgba(255,255,255,0.18)" : "1px solid var(--border)" }}>
                    {per !== null ? (
                      <>
                        <div style={{ display: "flex", alignItems: "baseline", gap: "0.25rem" }}>
                          <span style={{ fontSize: "0.9375rem", color: featured ? "rgba(255,255,255,0.7)" : "var(--text-muted)" }}>$</span>
                          <span className="font-serif" style={{ fontSize: "3.25rem", lineHeight: 1, fontWeight: 400, color: featured ? "#ffffff" : "var(--text-primary)", letterSpacing: "-0.02em", transition: "color 0.3s" }}>
                            {per}
                          </span>
                          <span style={{ fontSize: "0.8125rem", color: featured ? "rgba(255,255,255,0.7)" : "var(--text-muted)" }}>/emp/mo</span>
                        </div>
                        <p style={{ marginTop: "0.5rem", fontSize: "0.8125rem", fontFamily: "'JetBrains Mono', monospace", color: featured ? "rgba(255,255,255,0.85)" : "var(--text-primary)", fontWeight: 500 }}>
                          {fits ? (
                            <>
                              <span style={{ color: featured ? "rgba(255,255,255,0.6)" : "var(--text-muted)" }}>Your team:</span>{" "}
                              ${(monthlyTotal ?? 0).toLocaleString()}/mo
                              {annual && <span style={{ color: featured ? "rgba(255,255,255,0.6)" : "var(--text-muted)" }}> · billed yearly</span>}
                            </>
                          ) : (
                            <span style={{ color: featured ? "rgba(255,255,255,0.65)" : "var(--text-muted)" }}>
                              Beyond {maxSeats} seats — see Enterprise →
                            </span>
                          )}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-serif" style={{ fontSize: "2.5rem", lineHeight: 1, color: "var(--text-primary)", fontWeight: 400, letterSpacing: "-0.02em" }}>Custom</p>
                        <p style={{ marginTop: "0.5rem", fontSize: "0.8125rem", fontFamily: "'JetBrains Mono', monospace", color: "var(--text-muted)" }}>Volume pricing & custom terms</p>
                      </>
                    )}
                  </div>

                  {/* Features */}
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, marginBottom: "1.5rem", display: "flex", flexDirection: "column", gap: "0.625rem" }}>
                    {features.slice(1).map((f, fi) => (
                      <li key={fi} style={{ display: "flex", gap: "0.625rem", alignItems: "flex-start" }}>
                        <span style={{ width: "1rem", height: "1rem", borderRadius: "50%", background: featured ? "rgba(255,255,255,0.22)" : "var(--primary-glow)", border: featured ? "1px solid rgba(255,255,255,0.3)" : "1px solid color-mix(in srgb, var(--primary) 25%, transparent)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "2px" }}>
                          <Check size={9} color={featured ? "#ffffff" : "var(--primary)"} strokeWidth={3} />
                        </span>
                        <span style={{ fontSize: "0.875rem", color: featured ? "rgba(255,255,255,0.92)" : "var(--text-muted)", lineHeight: 1.55 }}>{f}</span>
                      </li>
                    ))}
                  </ul>

                  {/* CTA */}
                  <Link
                    href={href}
                    className={featured ? "" : "btn-ghost"}
                    style={{
                      width: "100%", justifyContent: "center", display: "inline-flex", alignItems: "center", gap: "0.5rem",
                      padding: "0.875rem 1.25rem", borderRadius: "0.625rem", fontWeight: 600, fontSize: "0.9375rem",
                      textDecoration: "none", transition: "all 0.25s var(--ease-spring)",
                      ...(featured ? { background: "#ffffff", color: "var(--primary-dark)", boxShadow: "0 8px 22px -6px rgba(0,0,0,0.18)" } : {}),
                    }}
                  >
                    {cta} <ArrowRight size={15} />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>

        {/* Inline trust strip */}
        <div className="reveal visible" style={{ marginTop: "2.5rem", display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: "1.75rem", fontSize: "0.8125rem", color: "var(--text-muted)" }}>
          {[
            { icon: Shield,      label: "No credit card required" },
            { icon: Zap,         label: "Setup in 48 hours" },
            { icon: TrendingUp,  label: "Cancel anytime" },
          ].map(({ icon: Icon, label }, i) => (
            <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
              <Icon size={13} color="var(--primary)" />
              {label}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
