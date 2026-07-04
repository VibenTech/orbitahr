"use client"

import { useUser, useIsInitialized } from "@/lib/stores/auth-store"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { DashboardSkeleton } from "@/components/ui/skeletons"
import { AdminDashboard } from "@/components/dashboard/admin-dashboard"
import { EmployeeDashboard } from "@/components/dashboard/employee-dashboard"
import { HRDashboard } from "@/components/dashboard/hr-dashboard"
import { ManagerDashboard } from "@/components/dashboard/manager-dashboard"
import { useHasPermission } from "@/components/auth/permission-guard"

function DashboardContent() {
  const user = useUser()
  const isInitialized = useIsInitialized()
  const hasPermission = useHasPermission()

  if (!isInitialized || !user) {
    return <DashboardSkeleton />
  }

  // Admins always see the admin dashboard configuration console
  if (user.role === 'ADMIN' || user.isSuperAdmin) {
    return <AdminDashboard />
  }

  // Users with employee or payroll creation rights see the HR workspace dashboard
  if (hasPermission('employees:create') || hasPermission('payroll:create') || hasPermission('jobs:create')) {
    return <HRDashboard />
  }

  // Users with team or department visibility see the manager dashboard workspace
  if (hasPermission('team:view') || hasPermission('attendance:view_team') || hasPermission('payroll:view_team')) {
    return <ManagerDashboard />
  }

  // Standard fallback dashboard for standard employees
  return <EmployeeDashboard />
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
