import type React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"

export default function AssetsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
      {children}
    </ProtectedRoute>
  )
}
