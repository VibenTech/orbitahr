"use client"

import React, { useState } from "react"
import Link from "next/link"
import { ArrowRight, Check, Users, Star, Zap, Shield, TrendingUp } from "lucide-react"
import type { Plan } from "@/lib/pricing-data"
import type { PublishedCmsPage } from '@/lib/cms-public'
import { originalText } from '@/lib/cms-original-content'

/** Original pre-CMS markup; only content values are CMS-backed. */
export default function OriginalPage({ page, plans }: { page: PublishedCmsPage; plans: Plan[]; copy?: Record<string, string> }) {
  const text = (key: string) => originalText(page, "calculator", key)


function OriginalView() {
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
            aria-label={text("copy-a4a987fb16d9")}
            style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", width: "20rem", maxWidth: "100%", padding: "4px", borderRadius: "999px", border: "1px solid var(--border)", background: "var(--surface)", boxShadow: "0 4px 16px rgba(0,0,0,0.08)" }}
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
                background: "var(--primary-hover)",
                boxShadow: "0 4px 14px var(--primary-glow)",
                transition: "left 0.35s var(--ease-spring)",
              }}
            />
            <button
              type="button"
              onClick={() => setAnnual(false)}
              aria-pressed={!annual}
              style={{ position: "relative", zIndex: 1, minHeight: "2.75rem", minWidth: 0, padding: "0.5rem 1rem", whiteSpace: "nowrap", borderRadius: "999px", border: "none", background: "transparent", color: !annual ? "#ffffff" : "var(--text-muted)", fontWeight: 600, fontSize: "0.875rem", cursor: "pointer", transition: "color 0.3s", display: "inline-flex", alignItems: "center", justifyContent: "center", fontFamily: "inherit" }}
            >
              {text("copy-260dca935acd")}</button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              aria-pressed={annual}
              style={{ position: "relative", zIndex: 1, minHeight: "2.75rem", minWidth: 0, padding: "0.5rem 1rem", whiteSpace: "nowrap", borderRadius: "999px", border: "none", background: "transparent", color: annual ? "#ffffff" : "var(--text-muted)", fontWeight: 600, fontSize: "0.875rem", cursor: "pointer", transition: "color 0.3s", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", fontFamily: "inherit" }}
            >
              {text("copy-04afb99480bd")}<span style={{ fontSize: "0.625rem", fontWeight: 700, flexShrink: 0, padding: "2px 6px", borderRadius: "4px", background: annual ? "rgba(255,255,255,0.22)" : "var(--primary-glow)", color: annual ? "#ffffff" : "var(--primary)", transition: "background 0.3s, color 0.3s" }}>
                {text("copy-32b7d1848b54")}</span>
            </button>
          </div>

          {/* Headcount slider */}
          <div className="sheen" style={{ width: "100%", padding: "1.25rem 1.5rem", borderRadius: "1rem", background: "var(--surface)", border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.875rem" }}>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600 }}>
                <Users size={11} style={{ display: "inline", marginRight: "6px", verticalAlign: "-1px" }} />
                {text("copy-65032decf76e")}</span>
              <span style={{ display: "flex", alignItems: "baseline", gap: "0.25rem" }}>
                <span className="font-serif" style={{ fontSize: "1.625rem", color: "var(--primary)", lineHeight: 1, fontWeight: 400 }}>
                  {headcount}{headcount >= 500 ? text("copy-a318c24216de") : ""}
                </span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  {text("copy-2fdc0177057d")}{headcount === 1 ? "" : text("copy-043a718774c5")}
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
              aria-label={text("copy-62bc7da1d31a")}
              className="pricing-range"
              style={{ width: "100%", "--fill": `${((headcount - 5) / (500 - 5)) * 100}%` } as React.CSSProperties}
            />
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.5rem", fontSize: "0.6875rem", color: "var(--text-muted)" }}>
              <span>{text("copy-ef2d127de37b")}</span><span>{text("copy-1a6562590ef1")}</span><span>{text("copy-27badc983df1")}</span><span>{text("copy-3d5e9acf0f56")}</span>
            </div>
          </div>
        </div>

        {/* Plan cards */}
        <div className="grid-pricing" style={{ gap: "1.25rem", maxWidth: "62rem", margin: "0 auto" }}>
          {plans.map(({ name, tag, perMo, perAnnualMo, maxSeats, features, cta, href, featured, billingBasis, currency = "USD" }, i) => {
            const per = annual ? perAnnualMo : perMo
            const seats = Math.min(headcount, maxSeats == null || maxSeats === Infinity ? headcount : maxSeats)
            const fits = headcount <= (maxSeats ?? Infinity)
            const symbol = currency === "USD" ? text("copy-09fc96082d34") : new Intl.NumberFormat("en", { style: "currency", currency }).formatToParts(0).find(part => part.type === "currency")?.value ?? currency
            const unit = billingBasis === "FLAT_FEE" ? page.content.sections.find(section => section.id === "pricing-ui-copy")?.items?.find(item => item.id === "pricePerMonthUnit")?.body ?? '' : text("copy-3e9cd5819231")
            const monthlyTotal = per !== null ? (billingBasis === "FLAT_FEE" ? per : seats * per) : null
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
                    <span className="shimmer-badge" style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", padding: "0.25rem 0.75rem", background: "rgba(255,255,255,0.18)", border: "1px solid rgba(255,255,255,0.3)", borderRadius: "999px", fontSize: "0.6875rem", fontWeight: 700, color: "#ffffff", marginBottom: "1rem", backdropFilter: "blur(8px)" }}>
                      <Star size={10} fill="#ffffff" stroke="none" />
                      {text("copy-1660476e9787")}</span>
                  ) : (
                    <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600, marginBottom: "0.625rem" }}>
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
                          <span style={{ fontSize: "0.9375rem", color: featured ? "rgba(255,255,255,0.7)" : "var(--text-muted)" }}>{symbol}</span>
                          <span className="font-serif" style={{ fontSize: "3.25rem", lineHeight: 1, fontWeight: 400, color: featured ? "#ffffff" : "var(--text-primary)", letterSpacing: "-0.02em", transition: "color 0.3s" }}>
                            {per}
                          </span>
                          <span style={{ fontSize: "0.8125rem", color: featured ? "rgba(255,255,255,0.7)" : "var(--text-muted)" }}>{unit}</span>
                        </div>
                        <p style={{ marginTop: "0.5rem", fontSize: "0.8125rem", color: featured ? "rgba(255,255,255,0.85)" : "var(--text-primary)", fontWeight: 500 }}>
                          {fits ? (
                            <>
                              <span style={{ color: featured ? "rgba(255,255,255,0.6)" : "var(--text-muted)" }}>{text("copy-5fa9e87234f6")}</span>{" "}
                              {symbol}{(monthlyTotal ?? 0).toLocaleString()}{text("copy-e41c8c24999a")}{annual && <span style={{ color: featured ? "rgba(255,255,255,0.6)" : "var(--text-muted)" }}> {text("copy-1b616829874e")}</span>}
                            </>
                          ) : (
                            <span style={{ color: featured ? "rgba(255,255,255,0.65)" : "var(--text-muted)" }}>
                              {text("copy-3d951aef0e43")}{maxSeats} {text("copy-54afc79ab4e4")}{i === 0 ? text("copy-19c73a5cdf34") : text("copy-3fbe5ed156f1")} {text("copy-a53933592425")}</span>
                          )}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-serif" style={{ fontSize: "2.5rem", lineHeight: 1, color: "var(--text-primary)", fontWeight: 400, letterSpacing: "-0.02em" }}>{text("copy-494ca78f7374")}</p>
                        <p style={{ marginTop: "0.5rem", fontSize: "0.8125rem", color: "var(--text-muted)" }}>{text("copy-e08271446913")}</p>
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
            { icon: Shield,      label: text("copy-5d313f217ca1") },
            { icon: Zap,         label: text("copy-816916575b6b") },
            { icon: TrendingUp,  label: text("copy-0e043e9c9664") },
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
  return <OriginalView />
}
