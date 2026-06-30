"use client"

import { usePathname } from "next/navigation"
import { DashboardLayout } from "./responsive-sidebar"
import { PageTransition } from "@/components/motion/page-transition"
import { AUTH_ROUTE_PERMISSIONS } from "@/lib/role-utils"

interface ConditionalDashboardLayoutProps {
  children: React.ReactNode
}

export function ConditionalDashboardLayout({ children }: ConditionalDashboardLayoutProps) {
  const pathname = usePathname()
  const dashboardRoutes = [
    "/dashboard",
    "/profile",
    "/notifications",
    ...Object.keys(AUTH_ROUTE_PERMISSIONS)
  ]

  const shouldUseDashboardLayout = dashboardRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  )

  if (shouldUseDashboardLayout) {
    return (
      <DashboardLayout>
        {children}
      </DashboardLayout>
    )
  }

  return <PageTransition><main id="main-content" tabIndex={-1} className="outline-none min-h-[50vh]">{children}</main></PageTransition>
}
