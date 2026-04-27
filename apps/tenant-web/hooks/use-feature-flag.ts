'use client'

import { useEffect, useCallback, useRef } from 'react'
import Cookies from 'js-cookie'
import { useFeatureStore } from '@/lib/stores/feature-store'
import { useAuthStore } from '@/lib/stores/auth-store'

// Matches the Redis cache TTL in tenantResolver — ensures we always get fresh
// features within one TTL window after an admin changes them.
const REFRESH_INTERVAL_MS = 5 * 60 * 1000

export function useTenantFeatures() {
  const { features, isLoaded, setFeatures } = useFeatureStore()
  const { isAuthenticated, getToken } = useAuthStore()

  // Ref so the fetch callback can check isLoaded without becoming a dependency
  const isLoadedRef = useRef(isLoaded)
  isLoadedRef.current = isLoaded

  const refresh = useCallback(async () => {
    if (!isAuthenticated) return
    const token = getToken()
    if (!token) return

    let tenantSlug = Cookies.get('tenant_slug') || ''
    if (!tenantSlug) {
      const parts = window.location.hostname.split('.')
      if (parts.length >= 3) tenantSlug = parts[0]!
    }

    const apiBase =
      window.location.hostname.split('.').length >= 3
        ? window.location.origin
        : process.env['NEXT_PUBLIC_API_URL'] || 'http://localhost:4002'

    try {
      const res = await fetch(`${apiBase}/api/tenant/features`, {
        headers: {
          Authorization: `Bearer ${token}`,
          ...(tenantSlug ? { 'X-Tenant-Slug': tenantSlug } : {}),
        },
      })
      const json = await res.json()
      if (json.success && Array.isArray(json.data?.features)) {
        setFeatures(json.data.features)
      }
    } catch {
      // On initial load failure mark as loaded with empty features so UI
      // doesn't stay in a perpetual loading state.
      if (!isLoadedRef.current) setFeatures([])
    }
  }, [isAuthenticated, getToken, setFeatures])

  useEffect(() => {
    if (!isAuthenticated) return

    // Initial fetch
    if (!isLoaded) refresh()

    // Poll every 5 min to pick up admin feature changes within one Redis TTL
    const interval = setInterval(refresh, REFRESH_INTERVAL_MS)

    // Immediate refresh when user switches back to this tab
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [isAuthenticated, isLoaded, refresh])

  return { features, isLoaded }
}

// Lightweight hook for checking a single feature flag anywhere in the tree.
// Call useTenantFeatures() once near the root to ensure features are loaded.
export function useFeatureFlag(featureName: string): boolean {
  return useFeatureStore((s) => s.features.includes(featureName))
}
