import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { FeatureGuard } from "@/components/feature-guard"

export default function LeaveLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
      <FeatureGuard feature="leave">
        {children}
      </FeatureGuard>
    </ProtectedRoute>
  )
}
