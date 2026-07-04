"use client"

import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { AdminLeavePanel } from "@/components/leave/admin-leave-panel"
import { ManagerLeavePanel } from "@/components/leave/manager-leave-panel"
import { HRLeavePanel } from "@/components/leave/hr-leave-panel"
import { EmployeeLeavePanel } from "@/components/leave/employee-leave-panel"
import { LeaveTeamCalendar } from "@/components/leave/leave-team-calendar"
import { ListPageSkeleton } from "@/components/ui/skeletons"

function LeaveContent() {
  const user = useUser()
  const hasPermission = useHasPermission()

  if (!user) return null

  if (user.role === "ADMIN" || user.isSuperAdmin) {
    return (
      <>
        <AdminLeavePanel />
        <LeaveTeamCalendar />
      </>
    )
  }
  if (hasPermission("leave:approve_all")) {
    return (
      <>
        <HRLeavePanel />
        <LeaveTeamCalendar />
      </>
    )
  }
  if (hasPermission("leave:approve_team")) {
    return (
      <>
        <ManagerLeavePanel />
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
      <ClientOnly fallback={<ListPageSkeleton statCount={4} rows={6} cols={5} />}>
        <div className="space-y-6 pt-2 pb-12">
          <LeaveContent />
        </div>
      </ClientOnly>
    </ProtectedRoute>
  )
}
