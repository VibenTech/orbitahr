'use client'

import { useEffect } from 'react'
import { useFeatureStore } from '@/lib/stores/feature-store'
import { useAuthStore } from '@/lib/stores/auth-store'

const API_BASE_URL = process.env['NEXT_PUBLIC_API_URL'] || 'http://localhost:4002'

// Loads tenant features from the API (once per session) and exposes helpers.
export function useTenantFeatures() {
  const { features, isLoaded, setFeatures } = useFeatureStore()
  const { isAuthenticated, getToken } = useAuthStore()

  useEffect(() => {
    if (!isAuthenticated || isLoaded) return

    const token = getToken()
    if (!token) return

    // Determine tenant slug the same way api.ts does
    let tenantSlug = ''
    if (typeof window !== 'undefined') {
      const { default: Cookies } = require('js-cookie') as typeof import('js-cookie')
      tenantSlug = Cookies.get('tenant_slug') || ''
      if (!tenantSlug) {
        const parts = window.location.hostname.split('.')
        if (parts.length >= 3) tenantSlug = parts[0]!
      }
    }

    fetch(`${API_BASE_URL}/api/tenant/features`, {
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
