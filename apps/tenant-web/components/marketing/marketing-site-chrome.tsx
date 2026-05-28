"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"

export type MarketingNavKey = "home" | "features" | "pricing" | "about" | "contact"

export function MarketingSiteChrome({
  children,
  active,
}: {
  children: ReactNode
  active?: MarketingNavKey
}) {
  const { t } = useTranslation()

  const linkClass = (key: MarketingNavKey) =>
    key === active
      ? "text-foreground hover:text-primary transition-colors"
      : "text-muted-foreground hover:text-primary transition-colors"

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center">
            <img src="/logo.png" alt={t("auth.common.brand_alt")} className="h-8 w-auto" />
          </div>

          <nav className="hidden md:flex items-center space-x-6">
            <Link href="/" className={linkClass("home")}>
              {t("public.marketing.nav.home")}
            </Link>
            <Link href="/features" className={linkClass("features")}>
              {t("public.marketing.nav.features")}
            </Link>
            <Link href="/pricing" className={linkClass("pricing")}>
              {t("public.marketing.nav.pricing")}
            </Link>
            <Link href="/about" className={linkClass("about")}>
              {t("public.marketing.nav.about")}
            </Link>
            <Link href="/contact" className={linkClass("contact")}>
              {t("public.marketing.nav.contact")}
            </Link>
          </nav>

          <div className="flex items-center space-x-3">
            <Button variant="ghost" asChild>
              <Link href="/login">{t("public.marketing.nav.login")}</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">{t("public.marketing.nav.get_started")}</Link>
            </Button>
          </div>
        </div>
      </header>
      {children}
    </div>
  )
}
