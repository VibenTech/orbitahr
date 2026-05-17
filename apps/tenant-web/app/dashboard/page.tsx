"use client"

import { useUser } from "@/lib/stores/auth-store"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { AdminDashboard } from "@/components/dashboard/admin-dashboard"
import { EmployeeDashboard } from "@/components/dashboard/employee-dashboard"
import { HRDashboard } from "@/components/dashboard/hr-dashboard"
import { ManagerDashboard } from "@/components/dashboard/manager-dashboard"

function DashboardContent() {
  const user = useUser()

  if (!user) return null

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
      <ClientOnly
        fallback={
          <div className="flex min-h-[40vh] items-center justify-center">
            <BrandSpinner />
          </div>
        }
      >
        <DashboardContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
