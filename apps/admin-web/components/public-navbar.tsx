"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Menu, X, ChevronDown, ArrowRight,
  Users, Clock, FileText, Target, Briefcase, BarChart3,
  LayoutDashboard, Globe, Zap,
  Rocket, Building, TrendingUp, Layers, Code, ShoppingCart,
  Coffee, Heart, Settings, Wifi, MapPin,
} from "lucide-react"

/* ── Mega-menu data ─────────────────────────────────────────── */
const PLATFORM_COLS = [
  {
    heading: "Core HR",
    items: [
      { icon: Users,           label: "Employee Directory",    href: "/products/employee-directory" },
      { icon: LayoutDashboard, label: "Organization Chart",    href: "/products/org-chart" },
      { icon: FileText,        label: "Document Management",   href: "/products/document-vault" },
      { icon: Zap,             label: "Asset Management",      href: "/products/asset-management" },
      { icon: Globe,           label: "Global Compliance",     href: "/products/global-compliance" },
    ],
  },
  {
    heading: "Time & Leave",
    items: [
      { icon: Clock, label: "Attendance & QR Scan",  href: "/products/attendance" },
      { icon: Clock, label: "Leave Management",       href: "/products/leave-management" },
      { icon: Clock, label: "Shift Scheduling",       href: "/products/shift-scheduling" },
      { icon: Clock, label: "Timesheets & Overtime",  href: "/products/timesheets" },
    ],
  },
  {
    heading: "Payroll & Comp",
    items: [
      { icon: FileText, label: "Automated Payroll",         href: "/products/payroll" },
      { icon: FileText, label: "Expense Management",        href: "/products/expense-management" },
      { icon: FileText, label: "Benefits Administration",   href: "/products/benefits" },
      { icon: FileText, label: "Leave Encashment",          href: "/products/leave-encashment" },
    ],
  },
  {
    heading: "Talent & Recruitment",
    items: [
      { icon: Target,    label: "Performance Reviews",  href: "/products/performance-reviews" },
      { icon: Target,    label: "Goal & OKR Tracking",  href: "/products/okr-tracking" },
      { icon: TrendingUp,label: "Succession Planning",  href: "/products/succession-planning" },
      { icon: Layers,    label: "Workforce Planning",   href: "/products/workforce-planning" },
      { icon: Heart,     label: "Wellness & Engagement",href: "/products/wellness" },
      { icon: Briefcase, label: "Job Postings (ATS)",   href: "/products/job-postings" },
      { icon: BarChart3, label: "HR Analytics",         href: "/products/hr-analytics" },
    ],
  },
]

const USE_CASE_COLS = [
  {
    heading: "By Size",
    items: [
      { icon: Rocket,     label: "Startups",      href: "/use-cases#startup" },
      { icon: Building,   label: "Small Business", href: "/use-cases#small-business" },
      { icon: TrendingUp, label: "Mid-Market",     href: "/use-cases#mid-market" },
      { icon: Layers,     label: "Enterprise",     href: "/use-cases#enterprise" },
    ],
  },
  {
    heading: "By Industry",
    items: [
      { icon: Code,         label: "Tech & SaaS",   href: "/use-cases#tech-saas" },
      { icon: ShoppingCart, label: "E-commerce",    href: "/use-cases#ecommerce" },
      { icon: Target,       label: "Construction",  href: "/use-cases#construction" },
      { icon: Coffee,       label: "Hospitality",   href: "/use-cases#hospitality" },
      { icon: Heart,        label: "Healthcare",    href: "/use-cases#healthcare" },
      { icon: Settings,     label: "Manufacturing", href: "/use-cases#manufacturing" },
      { icon: FileText,     label: "Education",     href: "/use-cases#education" },
    ],
  },
  {
    heading: "By Workforce",
    items: [
      { icon: Wifi,    label: "Remote Teams", href: "/use-cases#remote-teams" },
      { icon: Zap,     label: "Hybrid Teams", href: "/use-cases#hybrid-teams" },
      { icon: MapPin,  label: "On-site",      href: "/use-cases#on-site" },
      { icon: Globe,   label: "Global Teams", href: "/use-cases#global-teams" },
    ],
  },
]

const NAV_LINKS = [
  { href: "/pricing", label: "Pricing" },
  { href: "/about",   label: "About" },
  { href: "/careers", label: "Careers" },
  { href: "/contact", label: "Contact" },
]

/* ══════════════════════════════════════════════════════════════
   NAVBAR
══════════════════════════════════════════════════════════════ */
export default function PublicNavbar() {
  const [scrolled,   setScrolled]   = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mounted,    setMounted]    = useState(false)
  const pathname = usePathname()
  const ctaRef   = useRef<HTMLAnchorElement>(null)

  /* Mounted guard (avoids SSR mismatch) */
  useEffect(() => { setMounted(true) }, [])

  /* Transparent → frosted on scroll */
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 24)
    window.addEventListener("scroll", fn, { passive: true })
    return () => window.removeEventListener("scroll", fn)
  }, [])

  /* Lock body scroll when mobile menu open */
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : ""
    return () => { document.body.style.overflow = "" }
  }, [mobileOpen])

  /* Magnetic CTA */
  useEffect(() => {
    const el = ctaRef.current; if (!el) return
    const move  = (e: MouseEvent) => {
      const r = el.getBoundingClientRect()
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.15}px,${(e.clientY - r.top - r.height / 2) * 0.1}px)`
    }
    const leave = () => { el.style.transform = "" }
    el.addEventListener("mousemove", move)
    el.addEventListener("mouseleave", leave)
    return () => { el.removeEventListener("mousemove", move); el.removeEventListener("mouseleave", leave) }
  }, [])

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/")

  return (
    <>
      {/* ── Floating pill navbar ───────────────────────────────── */}
      <header className="fixed top-4 left-0 right-0 z-50 flex justify-center px-4" style={{ pointerEvents: "none" }}>
        <nav
          className="relative flex items-center justify-between w-full px-5 py-3 rounded-2xl"
          style={{
            maxWidth: "80rem",
            pointerEvents: "auto",
            background: scrolled
              ? "color-mix(in srgb, var(--background) 90%, transparent)"
              : "color-mix(in srgb, var(--background) 50%, transparent)",
            backdropFilter: "blur(20px) saturate(180%)",
            border: `1px solid ${scrolled
              ? "color-mix(in srgb, var(--primary) 18%, var(--border))"
              : "color-mix(in srgb, var(--border) 70%, transparent)"}`,
            transition: "background 0.4s, border-color 0.4s",
            boxShadow: scrolled ? "0 8px 32px rgba(0,0,0,0.12)" : "none",
          }}
        >
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 flex-shrink-0">
            <div style={{
              width: "1.875rem", height: "1.875rem", borderRadius: "0.5rem",
              background: "var(--primary)", color: "var(--background)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "0.8125rem", fontWeight: 700,
              boxShadow: "0 0 12px color-mix(in srgb, var(--primary) 40%, transparent)",
            }}>W</div>
            <span style={{ fontSize: "1.0625rem", fontWeight: 700, color: "var(--text-primary)", fontFamily: "var(--font-sans, system-ui, sans-serif)", letterSpacing: "-0.01em" }}>
              WorkSyncPro
            </span>
          </Link>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-1">

            {/* Platform mega-menu */}
            <MegaMenu
              label="Platform"
              active={pathname.startsWith("/products")}
              mounted={mounted}
              delay={0}
            >
              <div className="grid grid-cols-4 gap-6 p-7" style={{ width: "860px" }}>
                {PLATFORM_COLS.map(({ heading, items }) => (
                  <div key={heading}>
                    <p className="mb-3" style={{
                      fontSize: "0.6875rem", fontWeight: 700,
                      textTransform: "uppercase", letterSpacing: "0.1em",
                      color: "var(--primary)",
                    }}>{heading}</p>
                    <ul className="flex flex-col gap-2">
                      {items.map(({ icon: Icon, label, href }) => (
                        <li key={label}>
                          <Link
                            href={href}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-primary/5 transition-colors group"
                            style={{ textDecoration: "none" }}
                          >
                            <Icon size={13} style={{ color: "var(--primary)", flexShrink: 0 }} />
                            <span style={{ fontSize: "0.875rem", color: "var(--text-primary)" }}>{label}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </MegaMenu>

            {/* Use Cases mega-menu */}
            <MegaMenu
              label="Use Cases"
              active={pathname.startsWith("/use-cases")}
              mounted={mounted}
              delay={60}
            >
              <div className="grid grid-cols-3 gap-6 p-7" style={{ width: "700px" }}>
                {USE_CASE_COLS.map(({ heading, items }) => (
                  <div key={heading}>
                    <p className="mb-3" style={{
                      fontSize: "0.6875rem", fontWeight: 700,
                      textTransform: "uppercase", letterSpacing: "0.1em",
                      color: "var(--primary)",
                    }}>{heading}</p>
                    <ul className="flex flex-col gap-2">
                      {items.map(({ icon: Icon, label, href }) => (
                        <li key={label}>
                          <Link
                            href={href}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-primary/5 transition-colors group"
                            style={{ textDecoration: "none" }}
                          >
                            <Icon size={13} style={{ color: "var(--primary)", flexShrink: 0 }} />
                            <span style={{ fontSize: "0.875rem", color: "var(--text-primary)" }}>{label}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </MegaMenu>

            {/* Regular links */}
            {NAV_LINKS.map(({ href, label }, i) => (
              <NavLink key={href} href={href} active={isActive(href)} delay={(i + 2) * 60} mounted={mounted}>
                {label}
              </NavLink>
            ))}
          </div>

          {/* Desktop right side */}
          <div className="hidden md:flex items-center gap-2">
            <Link
              ref={ctaRef}
              href="/demo"
              className="btn-primary"
              style={{ fontSize: "0.875rem", padding: "0.5rem 1.125rem" }}
            >
              Get Started <ArrowRight size={14} />
            </Link>
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden flex items-center justify-center p-2 rounded-lg transition-colors"
            style={{ color: "var(--text-primary)", background: "transparent", border: "none", cursor: "pointer" }}
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
        </nav>
      </header>

      {/* ── Mobile full-screen overlay ─────────────────────────── */}
      <div
        className="fixed inset-0 z-[60] flex flex-col md:hidden"
        style={{
          background: "color-mix(in srgb, var(--background) 97%, transparent)",
          backdropFilter: "blur(24px)",
          opacity: mobileOpen ? 1 : 0,
          pointerEvents: mobileOpen ? "auto" : "none",
          transition: "opacity 0.3s var(--ease-spring)",
        }}
        aria-hidden={!mobileOpen}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 py-5">
          <Link href="/" className="flex items-center gap-2" onClick={() => setMobileOpen(false)}>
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
          <button
            className="flex items-center justify-center p-2 rounded-lg"
            style={{ color: "var(--text-muted)", background: "transparent", border: "none", cursor: "pointer" }}
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Nav items */}
        <nav className="flex flex-col flex-1 justify-center px-8 gap-1">
          {[
            { href: "/",          label: "Home" },
            { href: "/products",  label: "Platform" },
            { href: "/use-cases", label: "Use Cases" },
            { href: "/pricing",   label: "Pricing" },
            { href: "/about",     label: "About" },
            { href: "/contact",   label: "Contact" },
          ].map(({ href, label }, i) => {
            const active = pathname === href
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className="py-4 border-b font-serif"
                style={{
                  fontSize: "1.875rem",
                  color: active ? "var(--primary)" : "var(--text-primary)",
                  borderColor: "var(--border)",
                  textDecoration: "none",
                  opacity: mobileOpen ? 1 : 0,
                  transform: mobileOpen ? "translateY(0)" : "translateY(14px)",
                  transition: `opacity 0.4s ease ${i * 60}ms, transform 0.4s var(--ease-spring) ${i * 60}ms, color 0.2s`,
                }}
              >
                {label}
              </Link>
            )
          })}

          {/* CTA */}
          <div
            className="pt-8"
            style={{
              opacity: mobileOpen ? 1 : 0,
              transform: mobileOpen ? "translateY(0)" : "translateY(14px)",
              transition: "opacity 0.4s ease 400ms, transform 0.4s var(--ease-spring) 400ms",
            }}
          >
            <Link
              href="/demo"
              className="btn-primary w-full justify-center text-base"
              style={{ padding: "0.875rem" }}
              onClick={() => setMobileOpen(false)}
            >
              Start Free Trial <ArrowRight size={16} />
            </Link>
          </div>
        </nav>
      </div>
    </>
  )
}

/* ── Sub-components ─────────────────────────────────────────── */

function NavLink({
  href, active, delay, mounted, children,
}: {
  href: string; active: boolean; delay: number; mounted: boolean; children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
      style={{
        color: active ? "var(--primary)" : "var(--text-muted)",
        background: active ? "var(--primary-glow)" : "transparent",
        opacity: mounted ? 1 : 0,
        transform: mounted ? "translateY(0)" : "translateY(-6px)",
        transition: `opacity 0.4s ease ${delay}ms, transform 0.4s var(--ease-spring) ${delay}ms, color 0.2s, background 0.2s`,
        textDecoration: "none",
      }}
      onMouseEnter={e => { if (!active) (e.currentTarget as HTMLElement).style.color = "var(--text-primary)" }}
      onMouseLeave={e => { if (!active) (e.currentTarget as HTMLElement).style.color = "var(--text-muted)" }}
    >
      {children}
    </Link>
  )
}

function MegaMenu({
  label, active, mounted, delay, children,
}: {
  label: string; active: boolean; mounted: boolean; delay: number; children: React.ReactNode
}) {
  return (
    <div className="group relative">
      <button
        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
        style={{
          color: active ? "var(--primary)" : "var(--text-muted)",
          background: active ? "var(--primary-glow)" : "transparent",
          border: "none", cursor: "pointer",
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateY(0)" : "translateY(-6px)",
          transition: `opacity 0.4s ease ${delay}ms, transform 0.4s var(--ease-spring) ${delay}ms, color 0.2s`,
        }}
        onMouseEnter={e => { if (!active) (e.currentTarget as HTMLElement).style.color = "var(--text-primary)" }}
        onMouseLeave={e => { if (!active) (e.currentTarget as HTMLElement).style.color = "var(--text-muted)" }}
      >
        {label}
        <ChevronDown
          size={13}
          style={{
            transition: "transform 0.25s var(--ease-spring)",
          }}
          className="group-hover:rotate-180"
        />
      </button>

      {/* Dropdown */}
      <div
        className="absolute top-full left-1/2 -translate-x-1/2 pt-2 z-50"
        style={{
          opacity: 0, visibility: "hidden", pointerEvents: "none",
          transform: "translateY(6px)",
          transition: "opacity 0.22s ease, transform 0.22s var(--ease-spring), visibility 0.22s",
        }}
        onMouseEnter={e => {
          const el = e.currentTarget as HTMLElement
          el.style.opacity = "1"; el.style.visibility = "visible"
          el.style.pointerEvents = "auto"; el.style.transform = "translateY(0)"
        }}
        onMouseLeave={e => {
          const el = e.currentTarget as HTMLElement
          el.style.opacity = "0"; el.style.visibility = "hidden"
          el.style.pointerEvents = "none"; el.style.transform = "translateY(6px)"
        }}
      >
        <div style={{
          background: "var(--background)", border: "1px solid var(--border)",
          borderRadius: "1rem",
          boxShadow: "0 24px 48px -12px rgba(0,0,0,0.18), 0 0 0 1px color-mix(in srgb, var(--primary) 6%, transparent)",
        }}>
          {children}
        </div>
      </div>

      {/* Invisible hover bridge (button → dropdown) */}
      <style>{`
        .group:hover > div[class*="absolute"] {
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
          transform: translateY(0) !important;
        }
        .group-hover\\:rotate-180 {
          transition: transform 0.25s var(--ease-spring, cubic-bezier(0.16,1,0.3,1));
        }
        .group:hover .group-hover\\:rotate-180 {
          transform: rotate(180deg);
        }
      `}</style>
    </div>
  )
}
