import type React from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"

export default function ManagerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ProtectedRoute requiredRole={["MANAGER"]}>
      {children}
    </ProtectedRoute>
  )
}
