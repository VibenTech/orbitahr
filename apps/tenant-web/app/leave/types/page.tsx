"use client"

import { LeaveSettings } from "@/components/settings/leave-settings"
import { useUser } from "@/lib/stores/auth-store"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ShieldAlert } from "lucide-react"

export default function LeaveTypesPage() {
  const user = useUser()
  const canManageLeaveTypes = user?.role === "ADMIN" || user?.role === "HR"

  if (!canManageLeaveTypes) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Leave Types</CardTitle>
          <CardDescription>Manage leave type definitions and policies</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-10">
            <div className="text-center space-y-2">
              <ShieldAlert className="h-10 w-10 mx-auto text-muted-foreground" />
              <p className="font-medium">Access denied</p>
              <p className="text-sm text-muted-foreground">
                Only Admin and HR can manage leave types.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return <LeaveSettings />
}
