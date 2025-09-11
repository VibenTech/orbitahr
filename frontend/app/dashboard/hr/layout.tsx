import type React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"

export default function HRLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ProtectedRoute requiredRole={["HR"]}>
      {children}
    </ProtectedRoute>
  )
}
