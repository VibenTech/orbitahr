"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, X } from "lucide-react"

const navLinks = [
  { href: "/features", label: "Features"  },
  { href: "/pricing",  label: "Pricing"   },
  { href: "/about",    label: "About"     },
  { href: "/contact",  label: "Contact"   },
]

export default function PublicNavbar() {
  const [scrolled,     setScrolled]     = useState(false)
  const [mobileOpen,   setMobileOpen]   = useState(false)
  const [linksVisible, setLinksVisible] = useState(false)
  const pathname = usePathname()
  const ctaRef = useRef<HTMLAnchorElement>(null)

  /* Transparent → frosted-glass on scroll */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  /* Stagger nav links in */
  useEffect(() => {
    const t = setTimeout(() => setLinksVisible(true), 100)
    return () => clearTimeout(t)
  }, [])

  /* Lock body scroll behind mobile overlay */
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : ""
    return () => { document.body.style.overflow = "" }
  }, [mobileOpen])

  /* #5 Magnetic CTA */
  useEffect(() => {
    const el = ctaRef.current
    if (!el) return
    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left - r.width  / 2) * 0.18
      const y = (e.clientY - r.top  - r.height / 2) * 0.12
      el.style.transform = `translate(${x}px,${y}px)`
    }
    const onLeave = () => { el.style.transform = "" }
    el.addEventListener("mousemove", onMove)
    el.addEventListener("mouseleave", onLeave)
    return () => { el.removeEventListener("mousemove", onMove); el.removeEventListener("mouseleave", onLeave) }
  }, [])

  return (
    <>
      {/* ── Desktop floating pill ─────────────────────────────── */}
      <header
        className="fixed top-4 left-0 right-0 z-50 flex justify-center px-4"
        style={{ pointerEvents: "none" }}
      >
        <nav
          className="flex items-center justify-between w-full max-w-5xl px-5 py-3 rounded-2xl"
          style={{
            pointerEvents: "auto",
            background: scrolled
              ? "color-mix(in srgb, var(--background) 88%, transparent)"
              : "color-mix(in srgb, var(--background) 45%, transparent)",
            backdropFilter: scrolled ? "blur(20px) saturate(180%)" : "blur(8px)",
            border: `1px solid ${scrolled
              ? "color-mix(in srgb, var(--primary) 15%, transparent)"
              : "color-mix(in srgb, var(--primary) 8%, transparent)"}`,
            transition: "background 0.4s ease, border-color 0.4s ease, backdrop-filter 0.4s ease",
          }}
        >
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 flex-shrink-0">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold"
              style={{ background: "var(--primary)", color: "var(--background)" }}
            >W</div>
            <span className="font-serif text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              WorkSyncPro
            </span>
          </Link>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map(({ href, label }, i) => {
              const active = pathname === href || pathname.startsWith(href + "/")
              return (
                <Link
                  key={href}
                  href={href}
                  className="px-3 py-1.5 rounded-lg text-sm font-medium"
                  style={{
                    color: active ? "var(--primary)" : "var(--text-muted)",
                    background: active ? "var(--primary-glow)" : "transparent",
                    opacity: linksVisible ? 1 : 0,
                    transform: linksVisible ? "translateY(0)" : "translateY(-6px)",
                    transition: `opacity 0.4s ease ${i * 60}ms, transform 0.4s var(--ease-spring) ${i * 60}ms, color 0.2s, background 0.2s`,
                  }}
                  onMouseEnter={e => {
                    if (!active) (e.currentTarget as HTMLElement).style.color = "var(--text-primary)"
                  }}
                  onMouseLeave={e => {
                    if (!active) (e.currentTarget as HTMLElement).style.color = "var(--text-muted)"
                  }}
                >
                  {label}
                </Link>
              )
            })}
          </div>

          {/* Desktop CTA */}
          <div className="hidden md:flex items-center">
            <Link
              ref={ctaRef}
              href="/demo"
              className="btn-primary text-sm py-2 px-5"
            >
              Request Demo
            </Link>
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden p-2 rounded-lg"
            style={{ color: "var(--text-primary)" }}
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        </nav>
      </header>

      {/* ── Mobile full-screen overlay ────────────────────────── */}
      <div
        className="fixed inset-0 z-[60] md:hidden flex flex-col"
        style={{
          background: "color-mix(in srgb, var(--background) 98%, transparent)",
          backdropFilter: "blur(24px)",
          opacity: mobileOpen ? 1 : 0,
          pointerEvents: mobileOpen ? "auto" : "none",
          transition: "opacity 0.3s ease",
        }}
        aria-hidden={!mobileOpen}
      >
        <div className="flex items-center justify-between p-6">
          <Link href="/" className="flex items-center gap-2" onClick={() => setMobileOpen(false)}>
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold"
              style={{ background: "var(--primary)", color: "var(--background)" }}
            >W</div>
            <span className="font-serif text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              WorkSyncPro
            </span>
          </Link>
          <button
            className="p-2 rounded-lg"
            style={{ color: "var(--text-muted)" }}
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex flex-col flex-1 justify-center px-8 gap-2">
          {[{ href: "/", label: "Home" }, ...navLinks].map(({ href, label }, i) => {
            const active = pathname === href
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className="py-4 text-3xl font-serif border-b"
                style={{
                  color: active ? "var(--primary)" : "var(--text-primary)",
                  borderColor: "var(--border)",
                  opacity: mobileOpen ? 1 : 0,
                  transform: mobileOpen ? "translateY(0)" : "translateY(16px)",
                  transition: `opacity 0.4s ease ${i * 70}ms, transform 0.4s var(--ease-spring) ${i * 70}ms, color 0.2s`,
                }}
              >
                {label}
              </Link>
            )
          })}
          <div
            className="pt-6"
            style={{
              opacity: mobileOpen ? 1 : 0,
              transform: mobileOpen ? "translateY(0)" : "translateY(16px)",
              transition: "opacity 0.4s ease 350ms, transform 0.4s var(--ease-spring) 350ms",
            }}
          >
            <Link
              href="/demo"
              className="btn-primary w-full justify-center text-base"
              onClick={() => setMobileOpen(false)}
            >
              Request a Demo
            </Link>
          </div>
        </nav>
      </div>
    </>
  )
}
