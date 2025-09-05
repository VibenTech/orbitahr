import type React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { DashboardLayout } from "@/components/layout/dashboard-layout"

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "MANAGER", "HR", "EMPLOYEE"]}>
      <DashboardLayout>{children}</DashboardLayout>
    </ProtectedRoute>
  )
}


