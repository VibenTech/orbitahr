"use client"

import { usePathname } from "next/navigation"
import { DashboardLayout } from "./responsive-sidebar"

interface ConditionalDashboardLayoutProps {
  children: React.ReactNode
}

export function ConditionalDashboardLayout({ children }: ConditionalDashboardLayoutProps) {
  const pathname = usePathname()

  // Define routes that should use the dashboard layout
  const dashboardRoutes = [
    '/dashboard',
    '/employees',
    '/attendance',
    '/leave',
    '/payroll',
    '/jobs',
    '/projects',
    '/assets',
    '/communication',
    '/dev-test',
    '/settings',
    '/profile',
    '/team'
  ]

  // Check if current path should use dashboard layout
  const shouldUseDashboardLayout = dashboardRoutes.some(route =>
    pathname.startsWith(route)
  )

  // If it's a dashboard route, wrap with DashboardLayout
  if (shouldUseDashboardLayout) {
    return <DashboardLayout>{children}</DashboardLayout>
  }

  // Otherwise, return children without dashboard layout
  return <>{children}</>
}
