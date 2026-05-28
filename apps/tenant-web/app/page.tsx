"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useIsAuthenticated, useIsInitialized } from "@/lib/stores/auth-store"
import { Button } from "@/components/ui/button"
import { getTenantDisplayName } from "@/lib/tenant-display-name"
import { useTranslation } from "react-i18next"

export default function TenantHome() {
  const { t } = useTranslation()
  const router = useRouter()
  const isAuthenticated = useIsAuthenticated()
  const isInitialized = useIsInitialized()
  const [tenantName, setTenantName] = useState("WorkSyncPro")

  useEffect(() => {
    if (!isInitialized) return
    if (isAuthenticated) {
      router.replace("/dashboard")
    }
  }, [isInitialized, isAuthenticated, router])

  useEffect(() => {
    setTenantName(getTenantDisplayName(window.location.hostname))
  }, [])

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="text-center space-y-4">
        <img src="/logo.png" alt={t("home.brand_alt")} className="h-12 w-auto mx-auto mb-4" />
        <h1 className="text-3xl font-bold text-foreground font-serif">{tenantName}</h1>
        <p className="text-muted-foreground">{t("home.sign_in_prompt")}</p>
        <div className="pt-2">
          <Button size="lg" asChild className="min-w-32">
            <Link href="/login">{t("home.sign_in")}</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
