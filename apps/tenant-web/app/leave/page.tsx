"use client"

import { useUser, useIsInitialized } from "@/lib/stores/auth-store"
import { AdminLeavePanel } from "@/components/leave/admin-leave-panel"
import { ManagerLeavePanel } from "@/components/leave/manager-leave-panel"
import { HRLeavePanel } from "@/components/leave/hr-leave-panel"
import { EmployeeLeavePanel } from "@/components/leave/employee-leave-panel"
import { LeaveTeamCalendar } from "@/components/leave/leave-team-calendar"
import { BrandSpinner } from "@/components/ui/brand-spinner"

export default function LeavePage() {
  const user = useUser()
  const isInitialized = useIsInitialized()

  if (!isInitialized) return <div className="flex min-h-[40vh] items-center justify-center"><BrandSpinner /></div>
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
