"use client"

import { useMemo, useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { CalendarClock, Plus } from "lucide-react"
import { toast } from "sonner"

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useEmployees } from "@/lib/hooks/use-employees"
import { useTranslation } from "react-i18next"

function weekRangeIsoMonday(reference: Date): string {
  const d = new Date(reference)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d.toISOString().slice(0, 10)
}

function ShiftsContent() {
  const { t } = useTranslation()

  const DAYS = [
    t("common.mon", "Mon"),
    t("common.tue", "Tue"),
    t("common.wed", "Wed"),
    t("common.thu", "Thu"),
    t("common.fri", "Fri"),
    t("common.sat", "Sat"),
    t("common.sun", "Sun")
  ]

  const user = useUser()
  const hasPermission = useHasPermission()
  const qc = useQueryClient()
  const isHr = hasPermission("attendance:view_team") || hasPermission("attendance:view_all")
  const [weekStart, setWeekStart] = useState(() => weekRangeIsoMonday(new Date()))
  const [scheduleUserId, setScheduleUserId] = useState<string>("")
  const { data: employees = [] } = useEmployees({ limit: 400 })

  const effectiveUserId = useMemo(() => {
    if (isHr && scheduleUserId) return scheduleUserId
    return user?.id ?? ""
  }, [isHr, scheduleUserId, user?.id])

  const { data: shiftPayload, isLoading } = useQuery({
    queryKey: ["work-shifts", weekStart, effectiveUserId],
    queryFn: async () => {
      const r = await apiClient.listWorkShifts(weekStart, isHr && scheduleUserId ? scheduleUserId : undefined)
      if (!r.success) throw new Error(r.message || t("common.failed", "Failed"))
      return r as { success: boolean; data?: any[]; meta?: { userId: string } }
    },
    enabled: !!effectiveUserId,
  })

  const shifts = shiftPayload?.data ?? []

  const weekDates = useMemo(() => {
    const start = new Date(weekStart + "T12:00:00")
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      return d.toISOString().slice(0, 10)
    })
  }, [weekStart])

  const [assignDate, setAssignDate] = useState("")
  const [startTime, setStartTime] = useState("09:00")
  const [endTime, setEndTime] = useState("17:00")
  const [label, setLabel] = useState("")

  const saveShift = useMutation({
    mutationFn: async () => {
      if (!assignDate || !effectiveUserId) throw new Error(t("shifts.pickDateAndEmployee", "Pick date and employee"))
      const r = await apiClient.upsertWorkShift({
        userId: effectiveUserId,
        workDate: assignDate,
        startTime,
        endTime,
        label: label.trim() || undefined,
      })
      if (!r.success) throw new Error(r.message || t("shifts.toast.saveFailed"))
      return r.data
    },
    onSuccess: () => {
      toast.success(t("shifts.toast.saved"))
      void qc.invalidateQueries({ queryKey: ["work-shifts"] })
    },
    onError: (e: Error) => toast.error(e.message || t("shifts.toast.saveFailed")),
  })

  const shiftByDate = useMemo(() => {
    const m: Record<string, any> = {}
    for (const s of shifts) {
      const key =
        typeof s.workDate === "string" ? s.workDate.slice(0, 10) : new Date(s.workDate).toISOString().slice(0, 10)
      m[key] = s
    }
    return m
  }, [shifts])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-primary" />
          {isHr ? t("shifts.titleSchedules") : t("shifts.titleMySchedule")}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {t("shifts.subtitle")}
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{t("shifts.weekOf")}</CardTitle>
          <CardDescription>{t("shifts.weekDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4 items-end">
          <div className="space-y-2">
            <Label htmlFor="ws">{t("shifts.weekStart")}</Label>
            <Input id="ws" type="date" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />
          </div>
          {isHr && (
            <div className="space-y-2 min-w-[220px]">
              <Label>{t("common.employees")}</Label>
              <Select value={scheduleUserId || "_self_none"} onValueChange={(v) => setScheduleUserId(v === "_self_none" ? "" : v)}>
                <SelectTrigger>
                  <SelectValue placeholder={t("shifts.employeePlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_self_none">{t("shifts.selectEmployee")}</SelectItem>
                  {employees.map((e: any) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("shifts.thisWeek")}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="min-h-[88px] w-full" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {weekDates.map((date, i) => {
                const s = shiftByDate[date]
                return (
                  <div key={date} className="border rounded-lg p-2 text-center min-h-[88px]">
                    <p className="text-[10px] uppercase text-muted-foreground">{DAYS[i]}</p>
                    <p className="text-xs font-mono mb-1">{date.slice(5)}</p>
                    {s ? (
                      <>
                        <p className="text-xs font-semibold">
                          {s.startTime}–{s.endTime}
                        </p>
                        {s.label && <p className="text-[10px] text-muted-foreground truncate">{s.label}</p>}
                      </>
                    ) : (
                      <p className="text-[10px] text-muted-foreground">{t("shifts.defaultUnset")}</p>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {isHr && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Plus className="h-4 w-4" />
              {t("shifts.assignOverride")}
            </CardTitle>
            <CardDescription>{t("shifts.assignDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label>{t("common.date")}</Label>
              <Input type="date" value={assignDate} onChange={(e) => setAssignDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t("shifts.startTime")}</Label>
              <Input value={startTime} onChange={(e) => setStartTime(e.target.value)} placeholder="09:00" />
            </div>
            <div className="space-y-2">
              <Label>{t("shifts.endTime")}</Label>
              <Input value={endTime} onChange={(e) => setEndTime(e.target.value)} placeholder="17:00" />
            </div>
            <div className="space-y-2 sm:col-span-2 lg:col-span-3">
              <Label>{t("shifts.labelOptional")}</Label>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t("shifts.labelPlaceholder")} />
            </div>
            <Button
              disabled={saveShift.isPending || !assignDate || !effectiveUserId || !isHr}
              onClick={() => saveShift.mutate()}
            >
              {t("shifts.saveShift")}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export default function ShiftsPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <ShiftsContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
