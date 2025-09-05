
import type React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { DashboardLayout } from "@/components/layout/dashboard-layout"

export default function ProjectsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
      <DashboardLayout>{children}</DashboardLayout>
    </ProtectedRoute>
  )
}
