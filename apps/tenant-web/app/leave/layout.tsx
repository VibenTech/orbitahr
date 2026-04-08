import { ProtectedRoute } from "@/components/auth/protected-route-v2"


export default function LeaveLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
      {children}
    </ProtectedRoute>
  )
}
