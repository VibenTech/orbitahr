"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  ArrowRight, ArrowUpRight, BarChart3, BookOpen, BriefcaseBusiness,
  Building2, CalendarDays, ChevronDown, Clock3, FileText, Globe2,
  LifeBuoy, Menu, ShieldCheck, Users, X,
} from "lucide-react"
import { BrandLogo } from "@/components/brand-logo"
import { DEFAULT_SITE_NAVIGATION, type CmsNavigation } from "@/lib/site-chrome"

const NAV_ICONS: Record<string, React.ElementType> = { Users, FileText, Clock3, CalendarDays, Building2, BriefcaseBusiness, BarChart3, Globe2, BookOpen, ShieldCheck, LifeBuoy }

export default function PublicNavbar({ siteNavigation }: { siteNavigation?: CmsNavigation }) {
  const navigation = siteNavigation
    ? { ...DEFAULT_SITE_NAVIGATION, ...siteNavigation }
    : DEFAULT_SITE_NAVIGATION
  const menus = navigation.menus
  const pathname = usePathname()
  const navRef = useRef<HTMLElement>(null)
  const mobileCloseRef = useRef<HTMLButtonElement>(null)
  const mobileTriggerRef = useRef<HTMLButtonElement>(null)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileGroup, setMobileGroup] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const updateScrollState = () => setScrolled(window.scrollY > 12)
    updateScrollState()
    window.addEventListener("scroll", updateScrollState, { passive: true })
    return () => window.removeEventListener("scroll", updateScrollState)
  }, [])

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
  const closeMenus = () => { setOpenMenu(null); setMobileOpen(false); setMobileGroup(null) }
  const activeMenu = menus.find((menu) => menu.id === openMenu)
  const navPricingLabel = navigation.pricingLabel
  const navPricingHref = navigation.pricingHref
  const navCtaLabel = navigation.ctaLabel
  const navCtaHref = navigation.ctaHref
  const exploreLabel = navigation.platformExploreLabel
  const exploreHref = navigation.platformExploreHref

  return (
    <header className={`public-header${scrolled ? " has-scrolled" : ""}`}>
      <nav ref={navRef} className="public-nav-shell" aria-label={navigation.mainNavigationLabel}>
        <div className="public-nav-row">
          <Link href="/" className="public-brand" aria-label={navigation.brandHomeLabel} onClick={closeMenus}>
            {navigation.brandLogoUrl ? <img className="public-brand-image" src={navigation.brandLogoUrl} alt={navigation.brandLogoAlt || 'OrbitaHR'} /> : <BrandLogo />}
          </Link>

          <div className="public-nav-desktop">
            {menus.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={`public-nav-menu-button${openMenu === id ? " is-open" : ""}`}
                aria-expanded={openMenu === id}
                aria-controls="public-nav-dropdown"
                onClick={() => setOpenMenu(current => current === id ? null : id)}
              >
                {label} <ChevronDown size={14} aria-hidden="true" />
              </button>
            ))}
            {navPricingHref && navPricingLabel && <Link href={navPricingHref} className={`public-nav-link${isActive(navPricingHref) ? " is-active" : ""}`}>{navPricingLabel}</Link>}
          </div>

          <div className="public-nav-actions">
            {navCtaHref && navCtaLabel && <Link className="public-nav-cta" href={navCtaHref}>{navCtaLabel} <ArrowRight size={15} aria-hidden="true" /></Link>}
          </div>

          <button
            ref={mobileTriggerRef}
            className="public-mobile-menu-button"
            type="button"
            aria-label={mobileOpen ? navigation.mobileMenuCloseLabel : navigation.mobileMenuOpenLabel}
            aria-expanded={mobileOpen}
            aria-controls="public-mobile-overlay"
            onClick={() => setMobileOpen(value => !value)}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {activeMenu && (
          <div id="public-nav-dropdown" className={`public-nav-dropdown public-nav-dropdown-${activeMenu.id.toLowerCase() === 'product' ? 'product' : activeMenu.id.toLowerCase()}`}>
            <div className="public-nav-dropdown-columns">
              {activeMenu.groups.map(group => (
                <div className="public-nav-dropdown-group" key={group.heading}>
                  <h2>{group.heading}</h2>
                  {group.items.map(({ label, description, href, icon }) => {
                    const Icon = NAV_ICONS[icon] ?? ArrowUpRight
                    return (
                    <Link href={href} key={label} onClick={closeMenus}>
                      <Icon size={16} aria-hidden="true" />
                      <span className="public-nav-item-copy"><strong>{label}</strong><small>{description}</small></span>
                      <ArrowUpRight size={13} className="public-nav-item-arrow" aria-hidden="true" />
                    </Link>
                  )})}
                </div>
              ))}
            </div>
            {activeMenu.id === "Product" && exploreHref && exploreLabel && <Link href={exploreHref} className="public-nav-dropdown-all" onClick={closeMenus}>{exploreLabel} <ArrowRight size={14} /></Link>}
          </div>
        )}
      </nav>

      {mobileOpen && (
        <div id="public-mobile-overlay" className="public-mobile-overlay" role="dialog" aria-modal="true" aria-label={navigation.mobileMenuLabel}>
          <div className="public-mobile-topbar">
            <Link href="/" className="public-brand" aria-label={navigation.brandHomeLabel} onClick={closeMenus}>
              {navigation.brandLogoUrl ? <img className="public-brand-image" src={navigation.brandLogoUrl} alt={navigation.brandLogoAlt || 'OrbitaHR'} /> : <BrandLogo />}
            </Link>
            <button ref={mobileCloseRef} type="button" className="public-mobile-close" aria-label={navigation.mobileMenuCloseLabel} onClick={() => {
              closeMenus()
              window.requestAnimationFrame(() => mobileTriggerRef.current?.focus())
            }}><X size={21} /></button>
          </div>
          <nav aria-label={navigation.mobileNavigationLabel} className="public-mobile-links">
            {menus.map(({ id, label, groups }) => (
              <div className="public-mobile-group" key={id}>
                <button type="button" aria-expanded={mobileGroup === id} onClick={() => setMobileGroup(current => current === id ? null : id)}>
                  {label}<ChevronDown size={17} aria-hidden="true" />
                </button>
                {mobileGroup === id && <div className="public-mobile-subnav">
                  {groups.map(group => <section key={group.heading}><h2>{group.heading}</h2>{group.items.map(({ label: itemLabel, description, href }) => (
                    <Link key={href} href={href} onClick={closeMenus}><span>{itemLabel}<small>{description}</small></span><ArrowUpRight size={15} aria-hidden="true" /></Link>
                  ))}</section>)}
                </div>}
              </div>
            ))}
            {navPricingHref && navPricingLabel && <Link href={navPricingHref} onClick={closeMenus}>{navPricingLabel} <ArrowRight size={18} /></Link>}
          </nav>
          <div className="public-mobile-actions">
            {navCtaHref && navCtaLabel && <Link href={navCtaHref} className="public-nav-cta public-mobile-cta" onClick={closeMenus}>{navCtaLabel} <ArrowRight size={16} aria-hidden="true" /></Link>}
          </div>
        </div>
      )}
    </header>
  )
}
