import type React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { FeatureGuard } from "@/components/feature-guard"

export default function DevTestLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "EMPLOYEE"]}>
      <FeatureGuard feature="dev-test">
        {children}
      </FeatureGuard>
    </ProtectedRoute>
  )
}
