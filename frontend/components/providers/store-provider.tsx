"use client"

import { useEffect, useState } from 'react'
import { useUser, useIsInitialized, useInitialize, useAuthStore } from '@/lib/stores/auth-store'
import { useSetUserRole } from '@/lib/stores/navigation-store'
import { UserRole } from '@/lib/role-utils'

interface StoreProviderProps {
  children: React.ReactNode
}

export function StoreProvider({ children }: StoreProviderProps) {
  const [isHydrated, setIsHydrated] = useState(false)
  const user = useUser()
  const isInitialized = useIsInitialized()
  const initialize = useInitialize()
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
      initialize().catch((error) => {
        console.error('Store initialization failed:', error)
        // Don't throw - let the store handle the error state
      })
    }
  }, [isHydrated, initialize])

  // Update navigation store when user changes
  useEffect(() => {
    if (user && user.role) {
      setUserRole(user.role as UserRole)
    }
  }, [user?.role, setUserRole])

  // Don't render children until stores are hydrated and initialized
  if (!isHydrated || !isInitialized) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center space-x-2">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-serif font-bold text-lg">W</span>
          </div>
          <span className="font-serif font-bold text-xl">WorkSyncPro</span>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
