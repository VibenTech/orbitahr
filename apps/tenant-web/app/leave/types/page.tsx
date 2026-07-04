"use client"

import { LeaveSettings } from "@/components/settings/leave-settings"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ShieldAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

export default function LeaveTypesPage() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const canManageLeaveTypes = hasPermission("settings:edit")

  if (!canManageLeaveTypes) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("leaveTypes.title")}</CardTitle>
          <CardDescription>{t("leaveTypes.description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-10">
            <div className="text-center space-y-2">
              <ShieldAlert className="h-10 w-10 mx-auto text-muted-foreground" />
              <p className="font-medium">{t("leaveTypes.accessDeniedTitle")}</p>
              <p className="text-sm text-muted-foreground">
                {t("leaveTypes.accessDeniedDescription")}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return <LeaveSettings />
}
