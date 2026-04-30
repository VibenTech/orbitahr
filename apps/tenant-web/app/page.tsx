"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useInitialize, useIsAuthenticated, useIsInitialized } from "@/lib/stores/auth-store"
import { Button } from "@/components/ui/button"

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
    // In production, slug comes from subdomain (e.g. acme.worksyncpro.com → Acme).
    // In local dev there's no subdomain; we fall back to the default name since
    // the slug cookie is now httpOnly (server-only) for security.
    const parts = window.location.hostname.split(".")
    if (parts.length >= 3) {
      const slug = parts[0]
      setTenantName(slug.charAt(0).toUpperCase() + slug.slice(1))
    }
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
