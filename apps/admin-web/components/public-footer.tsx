"use client"

import Link from "next/link"
import { Globe, Lock, Shield, Star } from "lucide-react"

const COLS = [
  {
    heading: "Product",
    links: [
      { href: "/products", label: "Products" },
      { href: "/pricing",  label: "Pricing" },
      { href: "/products", label: "Integrations" },
      { href: "/demo",     label: "Changelog" },
      { href: "/demo",     label: "Security" },
    ],
  },
  {
    heading: "Company",
    links: [
      { href: "/about",   label: "About" },
      { href: "/demo",    label: "Blog" },
      { href: "/demo",    label: "Careers" },
      { href: "/contact", label: "Contact" },
      { href: "/demo",    label: "Press" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/terms",   label: "Terms of Service" },
      { href: "/privacy", label: "Cookie Policy" },
      { href: "/privacy", label: "GDPR" },
    ],
  },
]

export default function PublicFooter() {
  return (
    <footer style={{ background: "var(--background)", borderTop: "1px solid var(--border)" }}>
      <div className="container" style={{ paddingTop: "3.5rem", paddingBottom: "3rem" }}>

        {/* Main grid */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-10 mb-12">

          {/* Brand — 2 cols */}
          <div className="col-span-2">
            <Link href="/" className="flex items-center gap-2 mb-4" style={{ textDecoration: "none" }}>
              <div style={{
                width: "1.75rem", height: "1.75rem", borderRadius: "0.5rem",
                background: "var(--primary)", color: "var(--background)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "0.75rem", fontWeight: 700,
              }}>W</div>
              <span style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--text-primary)", fontFamily: "var(--font-sans, system-ui, sans-serif)", letterSpacing: "-0.01em" }}>
                WorkSyncPro
              </span>
            </Link>

            <p style={{ fontSize: "0.875rem", color: "var(--text-muted)", lineHeight: 1.75, maxWidth: "260px", marginBottom: "1.25rem" }}>
              The modern HR platform for teams that want to spend less time on admin and more time on people.
            </p>

            {/* Star rating */}
            <div className="flex items-center gap-2 mb-4">
              <div className="flex gap-0.5">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={11} className="fill-yellow-400 text-yellow-400" />
                ))}
              </div>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>4.8 on G2 &amp; Capterra</span>
            </div>

            {/* Compliance badges */}
            <div className="flex flex-wrap gap-2">
              {["SOC 2 Type II", "GDPR", "ISO 27001"].map(c => (
                <span key={c} style={{
                  fontSize: "0.625rem", fontFamily: "'JetBrains Mono', monospace",
                  padding: "3px 8px", borderRadius: "4px",
                  background: "var(--surface)", border: "1px solid var(--border)",
                  color: "var(--text-muted)",
                }}>{c}</span>
              ))}
            </div>
          </div>

          {/* Nav columns */}
          {COLS.map(({ heading, links }) => (
            <div key={heading}>
              <p style={{
                fontSize: "0.6875rem", fontWeight: 700,
                textTransform: "uppercase", letterSpacing: "0.1em",
                color: "var(--text-muted)", marginBottom: "1rem",
              }}>{heading}</p>
              <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {links.map(({ href, label }) => (
                  <li key={label}>
                    <Link
                      href={href}
                      className="hover:text-primary transition-colors"
                      style={{ fontSize: "0.875rem", color: "var(--text-muted)", textDecoration: "none" }}
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-8"
          style={{ borderTop: "1px solid var(--border)" }}>
          <p style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
            © {new Date().getFullYear()} WorkSyncPro, Inc. All rights reserved.
          </p>
          <div className="flex items-center gap-5" style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
            <span className="flex items-center gap-1.5"><Shield size={11} /> SOC 2 Type II</span>
            <span className="flex items-center gap-1.5"><Globe size={11} /> GDPR Ready</span>
            <span className="flex items-center gap-1.5"><Lock size={11} /> ISO 27001</span>
          </div>
        </div>

      </div>
    </footer>
  )
}
