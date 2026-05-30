'use client'

import { useFeatureFlag, useTenantFeatures } from '@/hooks/use-feature-flag'
import { Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface FeatureGuardProps {
  feature: string
  children: React.ReactNode
  fallback?: React.ReactNode
}

/** Maps feature-flag slugs to existing sidebar / module i18n keys. */
const FEATURE_LABEL_KEYS: Record<string, string> = {
  attendance: 'sidebar.attendance_label',
  assets: 'sidebar.assets',
  payroll: 'sidebar.payroll',
  recruitment: 'features.modules.recruitment',
  'dev-test': 'sidebar.dev_test',
  communication: 'sidebar.communication',
  leave: 'sidebar.leave_management',
  'job-api-tester': 'features.modules.job_api_tester',
}

function featureModuleLabel(feature: string, t: (key: string) => string): string {
  const key = FEATURE_LABEL_KEYS[feature]
  if (key) return t(key)
  const moduleKey = `features.modules.${feature.replace(/-/g, '_')}`
  const translated = t(moduleKey)
  if (translated !== moduleKey) return translated
  return feature.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

// Wraps content that requires a specific feature flag to be enabled.
// Shows a friendly upgrade notice by default when the feature is not available.
export function FeatureGuard({ feature, children, fallback }: FeatureGuardProps) {
  const { t } = useTranslation()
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
    const moduleLabel = featureModuleLabel(feature, t)

    return (
      <>
        {fallback ?? (
          <div className="flex flex-col items-center justify-center min-h-[40vh] text-center px-4">
            <div className="text-4xl mb-4">🔒</div>
            <h2 className="text-xl font-semibold text-foreground mb-2">{t('features.guard.title')}</h2>
            <p className="text-muted-foreground max-w-sm">
              {t('features.guard.description', { module: moduleLabel })}
            </p>
          </div>
        )}
      </>
    )
  }

  return <>{children}</>
}
