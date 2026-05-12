import type React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { FeatureGuard } from "@/components/feature-guard"

export default function AssetsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
      <FeatureGuard feature="assets">
        {children}
      </FeatureGuard>
    </ProtectedRoute>
  )
}
