"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useInitialize, useIsAuthenticated, useIsInitialized } from "@/lib/stores/auth-store"
import { Button } from "@/components/ui/button"
import { getTenantDisplayName } from "@/lib/tenant-display-name"

export default function TenantHome() {
  const router = useRouter()
  const initialize = useInitialize()
  const isAuthenticated = useIsAuthenticated()
  const isInitialized = useIsInitialized()
  const [tenantName, setTenantName] = useState("WorkSyncPro")

  useEffect(() => {
    initialize()
  }, [initialize])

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
        <img src="/logo.png" alt="WorkSyncPro" className="h-12 w-auto mx-auto mb-4" />
        <h1 className="text-3xl font-bold text-foreground font-serif">{tenantName}</h1>
        <p className="text-muted-foreground">Sign in to access your workspace</p>
        <div className="pt-2">
          <Button size="lg" asChild className="min-w-32">
            <Link href="/login">Sign In</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
