"use client"

import { useEffect, useState } from 'react'
import { useUser, useIsInitialized, useInitialize, useAuthStore, useRefreshPermissions } from '@/lib/stores/auth-store'
import { useSetUserRole } from '@/lib/stores/navigation-store'
import { toUserRole } from '@/lib/role-utils'
import { BrandSpinner } from '@/components/ui/brand-spinner'

interface StoreProviderProps {
  children: React.ReactNode
}

export function StoreProvider({ children }: StoreProviderProps) {
  const [isHydrated, setIsHydrated] = useState(false)
  const user = useUser()
  const isInitialized = useIsInitialized()
  const initialize = useInitialize()
  const refreshPermissions = useRefreshPermissions()
  const setUserRole = useSetUserRole()

  // Handle hydration manually
  useEffect(() => {
    // Hydrate the store on client side
    useAuthStore.persist.rehydrate()
    setIsHydrated(true)
  }, [])

  // Initialize auth store after hydration
  useEffect(() => {
    if (isHydrated) {
      void initialize()
    }
  }, [isHydrated, initialize])

  // Refresh role + permissions when the user returns to this tab
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isInitialized) {
        refreshPermissions()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [isInitialized, refreshPermissions])

  // Force logout if user has not completed onboarding via invite link
  useEffect(() => {
    if (isInitialized && user && user.isOnboarded === false) {
      void useAuthStore.getState().logout()
    }
  }, [isInitialized, user])

  // Update navigation store when user changes
  useEffect(() => {
    if (user && user.role) {
      setUserRole(toUserRole(user.role))
    }
  }, [user?.role, setUserRole])

  // Don't render children until stores are hydrated and initialized
  if (!isHydrated || !isInitialized) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <BrandSpinner showText={true} />
      </div>
    )
  }

  return <>{children}</>
}
