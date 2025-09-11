"use client"

import { useUser } from "@/lib/stores/auth-store"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

function DashboardContent() {
  const user = useUser()
  const router = useRouter()

  useEffect(() => {
    if (user) {
      // Redirect to role-specific dashboard
      switch (user.role) {
        case 'ADMIN':
          router.push('/dashboard/admin')
          break
        case 'MANAGER':
          router.push('/dashboard/manager')
          break
        case 'HR':
          router.push('/dashboard/hr')
          break
        case 'EMPLOYEE':
          router.push('/dashboard/employee')
          break
        default:
          router.push('/dashboard/employee')
      }
    }
  }, [user, router])

  if (!user) return null

  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-muted-foreground">Redirecting to your dashboard...</p>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
        <ClientOnly>
          <DashboardContent />
        </ClientOnly>
    </ProtectedRoute>
  )
}
