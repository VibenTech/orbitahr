"use client"

import { useEffect } from "react"
import { useRouter, usePathname } from "next/navigation"
import { useUser, useIsAuthenticated, useIsInitialized } from "@/lib/stores/auth-store"
import { useCanAccessRoute } from "@/lib/stores/navigation-store"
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
  const router = useRouter()
  const pathname = usePathname()
  const canAccessRoute = useCanAccessRoute(pathname)

  useEffect(() => {
    if (!isInitialized) return

    if (!isAuthenticated) {
      router.push("/login")
      return
    }

    if (user && requiredRole && !requiredRole.includes(user.role)) {
      // Redirect to dashboard if user doesn't have required role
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

  if (!isAuthenticated || !user) {
    return null
  }

  if (requiredRole && !requiredRole.includes(user.role)) {
    return null
  }

  return <>{children}</>
}
