"use client"

import { useUser, useIsInitialized } from "@/lib/stores/auth-store"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { DashboardSkeleton } from "@/components/ui/skeletons"
import { AdminDashboard } from "@/components/dashboard/admin-dashboard"
import { EmployeeDashboard } from "@/components/dashboard/employee-dashboard"
import { HRDashboard } from "@/components/dashboard/hr-dashboard"
import { ManagerDashboard } from "@/components/dashboard/manager-dashboard"

function DashboardContent() {
  const user = useUser()
  const isInitialized = useIsInitialized()

  if (!isInitialized || !user) {
    return <DashboardSkeleton />
  }

  // Render role-specific dashboard component
  switch (user.role) {
    case 'ADMIN':
      return <AdminDashboard />
    case 'MANAGER':
      return <ManagerDashboard />
    case 'HR':
      return <HRDashboard />
    case 'EMPLOYEE':
      return <EmployeeDashboard />
    default:
      return <EmployeeDashboard />
  }
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <ClientOnly fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
