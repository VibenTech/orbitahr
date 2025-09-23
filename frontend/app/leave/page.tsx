"use client"

import { useUser } from "@/lib/stores/auth-store"
import { AdminLeavePanel } from "@/components/leave/admin-leave-panel"
import { ManagerLeavePanel } from "@/components/leave/manager-leave-panel"
import { HRLeavePanel } from "@/components/leave/hr-leave-panel"
import { EmployeeLeavePanel } from "@/components/leave/employee-leave-panel"

export default function LeavePage() {
  const user = useUser()

  // Render role-specific leave management panels
  if (user?.role === 'ADMIN') {
    return <AdminLeavePanel />
  } else if (user?.role === 'MANAGER') {
    return <ManagerLeavePanel />
  } else if (user?.role === 'HR') {
    return <HRLeavePanel />
  } else {
    return <EmployeeLeavePanel />
  }
}
