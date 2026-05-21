"use client"

import { useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import { useUser, useIsAuthenticated, useIsInitialized, useInitError } from "@/lib/stores/auth-store"
import { checkRouteAccess } from "@/lib/stores/navigation-store"
import { userMatchesRoleList } from "@/lib/role-utils"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2 } from "lucide-react"

interface ProtectedRouteProps {
  children: React.ReactNode
  requiredRole?: string[]
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const user = useUser()
  const isAuthenticated = useIsAuthenticated()
  const isInitialized = useIsInitialized()
  const initError = useInitError()
  const router = useRouter()
  const pathname = usePathname()

  // Use the auth store's user role directly so we don't depend on the navigation
  // store's userRole (which is set asynchronously and may still be null when this
  // component first renders, causing a spurious redirect to /dashboard).
  const canAccessRoute = checkRouteAccess(pathname, user?.role)

  useEffect(() => {
    if (!isInitialized) return

    if (!isAuthenticated) {
      router.push("/login")
      return
    }

    if (user && requiredRole && !userMatchesRoleList(user.role, requiredRole)) {
      router.push("/dashboard")
      return
    }

    if (user && !canAccessRoute) {
      router.push("/dashboard")
      return
    }
  }, [isInitialized, isAuthenticated, user, router, pathname, requiredRole, canAccessRoute])

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex items-center justify-center p-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <span className="ml-2 text-muted-foreground">Loading...</span>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Stale initError can linger if initialize() failed on a pre-login probe but login then succeeded
  if (initError && (!isAuthenticated || !user)) {
    return (
      <div className="flex items-center justify-center h-screen px-4">
        <p className="text-destructive text-center">{initError}</p>
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return null
  }

  if (requiredRole && !userMatchesRoleList(user.role, requiredRole)) {
    return null
  }

  return <>{children}</>
}
