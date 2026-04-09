"use client"

import Link from "next/link"

const cols = [
  {
    heading: "Product",
    links: [
      { href:"/features", label:"Features" },
      { href:"/pricing",  label:"Pricing"  },
      { href:"/demo",     label:"Request Demo" },
      { href:"/about",    label:"About"    },
    ],
  },
  {
    heading: "Legal",
    links: [
      { href:"/privacy", label:"Privacy Policy"    },
      { href:"/terms",   label:"Terms of Service"  },
    ],
  },
]

export default function PublicFooter() {
  return (
    <footer style={{ background:"var(--background)", borderTop:"1px solid var(--border)", padding:"4rem 0 2rem" }}>
      <div className="container">
        <div style={{ display:"grid", gridTemplateColumns:"2fr repeat(2,1fr)", gap:"3rem", marginBottom:"3rem" }}>
          {/* Brand */}
          <div>
            <Link href="/" style={{ display:"inline-flex", alignItems:"center", gap:"0.625rem", textDecoration:"none", marginBottom:"1rem" }}>
              <div style={{ width:"1.75rem", height:"1.75rem", borderRadius:"0.5rem", background:"var(--primary)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"0.75rem", fontWeight:700, color:"var(--background)" }}>W</div>
              <span className="font-serif" style={{ fontSize:"1.125rem", fontWeight:700, color:"var(--text-primary)" }}>WorkSyncPro</span>
            </Link>
            <p style={{ fontSize:"0.875rem", color:"var(--text-muted)", lineHeight:1.7, maxWidth:"22rem", marginBottom:"1.25rem" }}>
              The operating system for modern people teams. Automate the work so you can focus on your people.
            </p>
            {/* Certifications */}
            <div style={{ display:"flex", gap:"0.625rem", flexWrap:"wrap" }}>
              {["SOC 2 Type II","GDPR","ISO 27001"].map(c=>(
                <span key={c} style={{ fontSize:"0.6875rem", fontFamily:"monospace", padding:"3px 8px", borderRadius:"4px", background:"var(--surface)", border:"1px solid var(--border)", color:"var(--text-muted)" }}>{c}</span>
              ))}
            </div>
          </div>

          {/* Nav columns */}
          {cols.map(({ heading, links }) => (
            <div key={heading}>
              <p style={{ fontSize:"0.75rem", fontWeight:600, color:"var(--text-primary)", textTransform:"uppercase", letterSpacing:"0.08em", fontFamily:"monospace", marginBottom:"1rem" }}>{heading}</p>
              <ul style={{ listStyle:"none", padding:0, display:"flex", flexDirection:"column", gap:"0.625rem" }}>
                {links.map(({ href, label }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      style={{ fontSize:"0.875rem", color:"var(--text-muted)", textDecoration:"none", transition:"color 0.2s" }}
                      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = "var(--primary)" }}
                      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = "var(--text-muted)" }}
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
        <div style={{ borderTop:"1px solid var(--border)", paddingTop:"1.5rem", display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:"0.75rem" }}>
          <p style={{ fontSize:"0.8125rem", color:"var(--text-muted)" }}>
            © {new Date().getFullYear()} WorkSyncPro, Inc. All rights reserved.
          </p>
          <p style={{ fontSize:"0.8125rem", color:"var(--text-muted)" }}>
            Built with{" "}
            <span style={{ color:"var(--primary)" }}>♥</span>
            {" "}by the WorkSyncPro team · San Francisco
          </p>
        </div>
      </div>
    </footer>
  )
}
