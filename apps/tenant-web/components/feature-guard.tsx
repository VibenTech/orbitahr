'use client'

import { useFeatureFlag, useTenantFeatures } from '@/hooks/use-feature-flag'
import { Loader2 } from 'lucide-react'

interface FeatureGuardProps {
  feature: string
  children: React.ReactNode
  fallback?: React.ReactNode
}

// Wraps content that requires a specific feature flag to be enabled.
// Shows a friendly upgrade notice by default when the feature is not available.
export function FeatureGuard({ feature, children, fallback }: FeatureGuardProps) {
  const { isLoaded } = useTenantFeatures()
  const enabled = useFeatureFlag(feature)

  // While loading, show a spinner instead of nothing to avoid blank flash
  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!enabled) {
    return (
      <>
        {fallback ?? (
          <div className="flex flex-col items-center justify-center min-h-[40vh] text-center px-4">
            <div className="text-4xl mb-4">🔒</div>
            <h2 className="text-xl font-semibold text-foreground mb-2">Feature Not Available</h2>
            <p className="text-muted-foreground max-w-sm">
              The <span className="font-medium capitalize">{feature}</span> module is not enabled on
              your plan. Contact your workspace administrator to upgrade.
            </p>
          </div>
        )}
      </>
    )
  }

  return <>{children}</>
}
