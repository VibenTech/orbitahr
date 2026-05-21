"use client"

import { usePathname } from "next/navigation"
import { DashboardLayout } from "./responsive-sidebar"
import { PageTransition } from "@/components/motion/page-transition"

interface ConditionalDashboardLayoutProps {
  children: React.ReactNode
}

export function ConditionalDashboardLayout({ children }: ConditionalDashboardLayoutProps) {
  const pathname = usePathname()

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
    '/team',
    '/org-chart',
    '/documents',
    '/analytics',
    '/performance-reviews',
    '/announcements',
    '/notifications',
    '/audit-logs',
    '/timesheet',
    '/pulse',
    '/succession',
    '/shifts',
    '/expenses',
    '/overtime-approval',
    '/leave-encashment',
    '/disciplinary',
    '/offboarding',
    '/benefits',
    '/my-interviews',
    '/onboarding',
    '/recognition',
    '/disciplinary',
  ]

  const shouldUseDashboardLayout = dashboardRoutes.some((route) => pathname.startsWith(route))

  if (shouldUseDashboardLayout) {
    return (
      <DashboardLayout>
        {children}
      </DashboardLayout>
    )
  }

  return <PageTransition><main id="main-content" tabIndex={-1} className="outline-none min-h-[50vh]">{children}</main></PageTransition>
}
