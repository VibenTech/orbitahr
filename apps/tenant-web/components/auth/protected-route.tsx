"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuthStore } from "@/lib/stores/auth-store"
import { userMatchesRoleList } from "@/lib/role-utils"

interface ProtectedRouteProps {
  children: React.ReactNode
  requiredRole?: string[]
  fallback?: React.ReactNode
}

export function ProtectedRoute({ 
  children, 
  requiredRole = [], 
  fallback = <div>Loading...</div> 
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuthStore()
  const router = useRouter()
  const [isAuthorized, setIsAuthorized] = useState(false)

  useEffect(() => {
    if (isLoading) return

    if (!isAuthenticated || !user) {
      router.push("/login")
      return
    }

    // Check if user has required role
    if (requiredRole.length > 0) {
      const hasRequiredRole = userMatchesRoleList(user.role, requiredRole)
      
      if (!hasRequiredRole) {
        router.push("/unauthorized")
        return
      }
    }

    setIsAuthorized(true)
  }, [isAuthenticated, user, requiredRole, router, isLoading])

  if (isLoading) {
    return <>{fallback}</>
  }

  if (!isAuthenticated || !user) {
    return null
  }

  if (!isAuthorized) {
    return null
  }

  return <>{children}</>
}
