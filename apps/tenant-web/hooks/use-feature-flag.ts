'use client'

import { useEffect } from 'react'
import Cookies from 'js-cookie'
import { useFeatureStore } from '@/lib/stores/feature-store'
import { useAuthStore } from '@/lib/stores/auth-store'

// Loads tenant features from the API (once per session) and exposes helpers.
export function useTenantFeatures() {
  const { features, isLoaded, setFeatures } = useFeatureStore()
  const { isAuthenticated, getToken } = useAuthStore()

  useEffect(() => {
    if (!isAuthenticated || isLoaded) return

    const token = getToken()
    if (!token) return

    // Mirror the same slug + base-URL logic as api.ts so the request goes to the right origin
    let tenantSlug = Cookies.get('tenant_slug') || ''
    if (!tenantSlug) {
      const parts = window.location.hostname.split('.')
      if (parts.length >= 3) tenantSlug = parts[0]!
    }

    const apiBase = window.location.hostname.split('.').length >= 3
      ? window.location.origin
      : (process.env['NEXT_PUBLIC_API_URL'] || 'http://localhost:4002')

    fetch(`${apiBase}/api/tenant/features`, {
      headers: {
        Authorization: `Bearer ${token}`,
        ...(tenantSlug ? { 'X-Tenant-Slug': tenantSlug } : {}),
      },
    })
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data?.features)) {
          setFeatures(json.data.features)
        }
      })
      .catch(() => {
        // Fail silently — features default to empty (all gated features hidden)
        setFeatures([])
      })
  }, [isAuthenticated, isLoaded, getToken, setFeatures])

  return { features, isLoaded }
}

// Lightweight hook for checking a single feature flag anywhere in the tree.
// Call useTenantFeatures() once near the root to ensure features are loaded.
export function useFeatureFlag(featureName: string): boolean {
  return useFeatureStore((s) => s.features.includes(featureName))
}
