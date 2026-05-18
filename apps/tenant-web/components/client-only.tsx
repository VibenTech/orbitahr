"use client"

import { useHydration } from '@/lib/hooks/use-hydration'

interface ClientOnlyProps {
  children: React.ReactNode
  fallback?: React.ReactNode
}

/**
 * Renders children on the client, fading in after hydration instead of
 * flashing from null → content (which caused the full-page blink on every
 * navigation because DashboardLayout is wrapped in this component).
 */
export function ClientOnly({ children, fallback = null }: ClientOnlyProps) {
  const isHydrated = useHydration()

  // During SSR render nothing (same as before).
  // After hydration: render children immediately — no blank intermediate state.
  // The opacity transition makes the appearance smooth rather than a hard flash.
  return (
    <div
      style={{
        opacity: isHydrated ? 1 : 0,
        transition: isHydrated ? 'opacity 0.15s ease' : 'none',
        // Ensure layout is still reserved during the fade-in so nothing jumps
        minHeight: isHydrated ? undefined : '100vh',
      }}
    >
      {isHydrated ? children : fallback}
    </div>
  )
}
