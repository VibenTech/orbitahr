"use client"

import { useUser } from "@/lib/stores/auth-store"
import { EmployeeAttendanceView } from "@/components/attendance/employee-attendance-view"
import { HRAttendanceView } from "@/components/attendance/hr-attendance-view"
import { ManagerAttendanceView } from "@/components/attendance/manager-attendance-view"
import { AdminAttendanceView } from "@/components/attendance/admin-attendance-view"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ListPageSkeleton } from "@/components/ui/skeletons"

export default function AttendancePage() {
  const user = useUser()

  // Show skeleton while user data is being fetched
  if (!user) {
    return <ListPageSkeleton statCount={4} rows={6} cols={5} />
  }

  // Render role-specific attendance view
  const renderAttendanceView = () => {
    switch (user.role) {
      case "EMPLOYEE":
        return <EmployeeAttendanceView key="employee-attendance" />
      case "HR":
        return <HRAttendanceView />
      case "MANAGER":
        return <ManagerAttendanceView />
      case "ADMIN":
        return <AdminAttendanceView />
      default:
        return (
          <Card>
            <CardHeader>
              <CardTitle>Access Denied</CardTitle>
              <CardDescription>
                You don't have permission to view attendance records.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Please contact your administrator if you believe this is an error.
              </p>
            </CardContent>
          </Card>
        )
    }
  }

  return (
    <div>
      {renderAttendanceView()}
    </div>
  )
}