"use client"

import { useUser } from "@/lib/stores/auth-store"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { AdminLeavePanel } from "@/components/leave/admin-leave-panel"
import { ManagerLeavePanel } from "@/components/leave/manager-leave-panel"
import { HRLeavePanel } from "@/components/leave/hr-leave-panel"
import { EmployeeLeavePanel } from "@/components/leave/employee-leave-panel"
import { LeaveTeamCalendar } from "@/components/leave/leave-team-calendar"
import { BrandSpinner } from "@/components/ui/brand-spinner"

function LeaveContent() {
  const user = useUser()

  if (!user) return null

  if (user.role === "ADMIN") {
    return (
      <>
        <AdminLeavePanel />
        <LeaveTeamCalendar />
      </>
    )
  }
  if (user.role === "MANAGER") {
    return (
      <>
        <ManagerLeavePanel />
        <LeaveTeamCalendar />
      </>
    )
  }
  if (user.role === "HR") {
    return (
      <>
        <HRLeavePanel />
        <LeaveTeamCalendar />
      </>
    )
  }
  return (
    <>
      <EmployeeLeavePanel />
      <LeaveTeamCalendar />
    </>
  )
}

export default function LeavePage() {
  return (
    <ProtectedRoute>
      <ClientOnly
        fallback={
          <div className="flex min-h-[40vh] items-center justify-center">
            <BrandSpinner />
          </div>
        }
      >
        <LeaveContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
