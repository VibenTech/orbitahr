"use client"

import Link from "next/link"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { CalendarDays, Clock, ShieldCheck } from "lucide-react"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"

/** Cross-links from attendance to related modules (shifts, overtime, clock). */
export function AttendanceQuickLinks({ showClockIn = false }: { showClockIn?: boolean }) {
  const { t } = useTranslation("attendance")
  const user = useUser()
  const hasPermission = useHasPermission()
  const isEmployee = !hasPermission("attendance:view_team") && !hasPermission("attendance:view_all")

  return (
    <div className="flex flex-wrap gap-2">
      {showClockIn && (
        <Button variant="outline" size="sm" asChild>
          <Link href="/attendance/check-in">
            <Clock className="h-4 w-4 mr-1.5" />
            {t("quick_links.clock_in_out")}
          </Link>
        </Button>
      )}
      <Button variant="outline" size="sm" asChild>
        <Link href="/shifts">
          <CalendarDays className="h-4 w-4 mr-1.5" />
          {isEmployee ? t("quick_links.my_schedule") : t("quick_links.schedules")}
        </Link>
      </Button>
      <Button variant="outline" size="sm" asChild>
        <Link href="/overtime-approval">
          <ShieldCheck className="h-4 w-4 mr-1.5" />
          {t("quick_links.overtime_approval")}
        </Link>
      </Button>
    </div>
  )
}
