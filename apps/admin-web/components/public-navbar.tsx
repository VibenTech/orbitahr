"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ArrowRight, ArrowUpRight, BarChart3, BookOpen, BriefcaseBusiness,
  Building2, CalendarDays, ChevronDown, Clock3, FileText, Globe2,
  LifeBuoy, Menu, ShieldCheck, Users, X,
} from "lucide-react"
import { OrbitaMark } from "@/components/orbita-mark"

const MENUS = {
  Product: [
    {
      heading: "People",
      items: [
        { label: "Employee records", href: "/products/employee-directory", icon: Users },
        { label: "Documents", href: "/products/document-vault", icon: FileText },
      ],
    },
    {
      heading: "Time and pay",
      items: [
        { label: "Attendance", href: "/products/attendance", icon: Clock3 },
        { label: "Leave management", href: "/products/leave-management", icon: CalendarDays },
        { label: "Payroll", href: "/products/payroll", icon: Building2 },
      ],
    },
    {
      heading: "Talent and insights",
      items: [
        { label: "Recruitment", href: "/products/job-postings", icon: BriefcaseBusiness },
        { label: "Performance", href: "/products/performance-reviews", icon: BarChart3 },
      ],
    },
  ],
  Solutions: [
    {
      heading: "Use cases",
      items: [
        { label: "Explore all use cases", href: "/use-cases", icon: Users },
      ],
    },
    {
      heading: "Common workflows",
      items: [
        { label: "Attendance and shifts", href: "/products/attendance", icon: Clock3 },
        { label: "Leave approvals", href: "/products/leave-management", icon: CalendarDays },
        { label: "Payroll preparation", href: "/products/payroll", icon: FileText },
      ],
    },
  ],
  Resources: [
    {
      heading: "Explore",
      items: [
        { label: "Integrations", href: "/integrations", icon: Globe2 },
        { label: "Product updates", href: "/changelog", icon: BookOpen },
        { label: "Security", href: "/security", icon: ShieldCheck },
        { label: "Company blog", href: "/blog", icon: LifeBuoy },
      ],
    },
  ],
} as const

type MenuName = keyof typeof MENUS

const LOGIN_URL = "https://app.orbitahr.app/login"

export default function PublicNavbar() {
  const pathname = usePathname()
  const navRef = useRef<HTMLElement>(null)
  const mobileCloseRef = useRef<HTMLButtonElement>(null)
  const mobileTriggerRef = useRef<HTMLButtonElement>(null)
  const [openMenu, setOpenMenu] = useState<MenuName | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (!openMenu) return
    const onPointerDown = (event: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) setOpenMenu(null)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null)
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [openMenu])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : ""
    return () => { document.body.style.overflow = "" }
  }, [mobileOpen])

  useEffect(() => {
    if (!mobileOpen) return
    mobileCloseRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false)
        window.requestAnimationFrame(() => mobileTriggerRef.current?.focus())
        return
      }
      if (event.key !== "Tab") return
      const overlay = document.querySelector<HTMLElement>(".public-mobile-overlay")
      const focusable = overlay?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [mobileOpen])

  useEffect(() => {
    setOpenMenu(null)
    setMobileOpen(false)
  }, [pathname])

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
  const closeMenus = () => { setOpenMenu(null); setMobileOpen(false) }

  return (
    <header className="public-header">
      <nav ref={navRef} className="public-nav-shell" aria-label="Main navigation">
        <div className="public-nav-row">
          <Link href="/" className="public-brand" aria-label="OrbitaHR home" onClick={closeMenus}>
            <OrbitaMark />
            <span>OrbitaHR</span>
          </Link>

          <div className="public-nav-desktop">
            {(Object.keys(MENUS) as MenuName[]).map(name => (
              <button
                key={name}
                type="button"
                className={`public-nav-menu-button${openMenu === name ? " is-open" : ""}`}
                aria-expanded={openMenu === name}
                aria-controls="public-nav-dropdown"
                onClick={() => setOpenMenu(current => current === name ? null : name)}
              >
                {name} <ChevronDown size={14} aria-hidden="true" />
              </button>
            ))}
            <Link href="/pricing" className={`public-nav-link${isActive("/pricing") ? " is-active" : ""}`}>Pricing</Link>
          </div>

          <div className="public-nav-actions">
            <a className="public-nav-login" href={LOGIN_URL}>Log in</a>
            <Link className="public-nav-cta" href="/demo">Book a demo <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>

          <button
            ref={mobileTriggerRef}
            className="public-mobile-menu-button"
            type="button"
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileOpen}
            aria-controls="public-mobile-overlay"
            onClick={() => setMobileOpen(value => !value)}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {openMenu && (
          <div id="public-nav-dropdown" className={`public-nav-dropdown public-nav-dropdown-${openMenu.toLowerCase()}`}>
            <div className="public-nav-dropdown-columns">
              {MENUS[openMenu].map(group => (
                <div className="public-nav-dropdown-group" key={group.heading}>
                  <h2>{group.heading}</h2>
                  {group.items.map(({ label, href, icon: Icon }) => (
                    <Link href={href} key={label} onClick={closeMenus}>
                      <Icon size={16} aria-hidden="true" />
                      <span>{label}</span>
                      <ArrowUpRight size={13} className="public-nav-item-arrow" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              ))}
            </div>
            {openMenu === "Product" && <Link href="/products" className="public-nav-dropdown-all" onClick={closeMenus}>Explore all products <ArrowRight size={14} /></Link>}
          </div>
        )}
      </nav>

      {mobileOpen && (
        <div id="public-mobile-overlay" className="public-mobile-overlay" role="dialog" aria-modal="true" aria-label="Main menu">
          <div className="public-mobile-topbar">
            <Link href="/" className="public-brand" aria-label="OrbitaHR home" onClick={closeMenus}>
              <OrbitaMark />
              <span>OrbitaHR</span>
            </Link>
            <button ref={mobileCloseRef} type="button" className="public-mobile-close" aria-label="Close navigation" onClick={() => {
              closeMenus()
              window.requestAnimationFrame(() => mobileTriggerRef.current?.focus())
            }}><X size={21} /></button>
          </div>
          <nav aria-label="Mobile navigation" className="public-mobile-links">
            <Link href="/products" onClick={closeMenus}>Product <ArrowRight size={18} /></Link>
            <Link href="/use-cases" onClick={closeMenus}>Solutions <ArrowRight size={18} /></Link>
            <Link href="/pricing" onClick={closeMenus}>Pricing <ArrowRight size={18} /></Link>
            <Link href="/integrations" onClick={closeMenus}>Integrations <ArrowRight size={18} /></Link>
            <Link href="/about" onClick={closeMenus}>About <ArrowRight size={18} /></Link>
            <a href={LOGIN_URL}>Log in <ArrowUpRight size={18} /></a>
          </nav>
          <Link href="/demo" className="public-nav-cta public-mobile-cta" onClick={closeMenus}>Book a demo <ArrowRight size={16} /></Link>
        </div>
      )}
    </header>
  )
}
