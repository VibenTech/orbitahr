"use client"

import { useEffect, useMemo, useState } from "react"
import { apiClient, type Department } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { useEmployees } from "@/lib/hooks/use-employees"
import { useTranslation } from "react-i18next"

function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1)
}

function toDayKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

type CalEvent = {
  id: string
  employeeName: string
  leaveType: string
  startDate: string
  endDate: string
  departmentName?: string | null
}

export function LeaveTeamCalendar() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const isHrOrAdmin = hasPermission("leave:view_all")
  const [cursor, setCursor] = useState(() => startOfMonth(new Date()))
  const [events, setEvents] = useState<CalEvent[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [departments, setDepartments] = useState<Department[]>([])
  const [departmentId, setDepartmentId] = useState<string>("")
  const [managerId, setManagerId] = useState<string>("")
  const { data: employees = [] } = useEmployees({ limit: 400 })

  const managers = useMemo(
    () => employees.filter((e: { role?: string }) => e.role === "MANAGER"),
    [employees],
  )

  useEffect(() => {
    if (!isHrOrAdmin) return
    void apiClient.getDepartments({ isActive: true }).then((r) => {
      if (r.success && r.data) setDepartments(r.data)
    })
  }, [isHrOrAdmin])

  const windowFrom = useMemo(() => {
    const s = startOfMonth(cursor)
    const from = new Date(s.getFullYear(), s.getMonth(), s.getDate() - s.getDay())
    from.setHours(0, 0, 0, 0)
    return from
  }, [cursor])

  const windowTo = useMemo(() => {
    const end = new Date(windowFrom)
    end.setDate(end.getDate() + 41)
    end.setHours(23, 59, 59, 999)
    return end
  }, [windowFrom])

  useEffect(() => {
    setErr(null)
    const params: { from: string; to: string; departmentId?: string; managerId?: string } = {
      from: windowFrom.toISOString(),
      to: windowTo.toISOString(),
    }
    if (isHrOrAdmin && departmentId) params.departmentId = departmentId
    if (isHrOrAdmin && managerId) params.managerId = managerId

    void apiClient
      .getLeaveCalendar(params)
      .then((r) => {
        if (r.success && r.data?.events) setEvents(r.data.events as CalEvent[])
        else setErr(r.message || t("leave.calendar.load_failed"))
      })
      .catch(() => setErr(t("leave.calendar.load_failed")))
  }, [windowFrom, windowTo, departmentId, managerId, isHrOrAdmin, t])

  const byDay = useMemo(() => {
    const map = new Map<string, CalEvent[]>()
    const dayMs = 86400000
    for (const ev of events) {
      const a = new Date(ev.startDate).setHours(0, 0, 0, 0)
      const b = new Date(ev.endDate).setHours(0, 0, 0, 0)
      for (let t = a; t <= b; t += dayMs) {
        const key = toDayKey(new Date(t))
        const list = map.get(key) ?? []
        if (!list.some((x) => x.id === ev.id)) list.push(ev)
        map.set(key, list)
      }
    }
    return map
  }, [events])

  const gridDays = useMemo(() => {
    const days: Date[] = []
    const d = new Date(windowFrom)
    for (let i = 0; i < 42; i++) {
      days.push(new Date(d))
      d.setDate(d.getDate() + 1)
    }
    return days
  }, [windowFrom])

  const labelMonth = cursor.toLocaleString("default", { month: "long", year: "numeric" })

  return (
    <Card className="mt-6">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle>{t("leave.calendar.title")}</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Approved leave overlaid on the month. Managers see their team; HR/Admin can narrow by department or manager.
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setCursor((c) => addMonths(c, -1))}>
            {t("leave.calendar.prev")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setCursor(startOfMonth(new Date()))}>
            {t("leave.panel.shared.this_month")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setCursor((c) => addMonths(c, 1))}>
            {t("leave.calendar.next")}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isHrOrAdmin && (
          <div className="flex flex-wrap gap-3 mb-4 items-end">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("leave.calendar.department")}</p>
              <Select value={departmentId || "__all__"} onValueChange={(v) => setDepartmentId(v === "__all__" ? "" : v)}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder={t("leave.calendar.all_departments")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">{t("leave.calendar.all_departments")}</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("leave.calendar.manager")}</p>
              <Select value={managerId || "__all__"} onValueChange={(v) => setManagerId(v === "__all__" ? "" : v)}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder={t("leave.calendar.all_managers")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">{t("leave.calendar.all_managers")}</SelectItem>
                  {managers.map((m: any) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.firstName} {m.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setDepartmentId("")
                setManagerId("")
              }}
            >
              Clear filters
            </Button>
          </div>
        )}

        {err && <p className="text-destructive text-sm mb-4">{err}</p>}
        <div className="text-sm font-medium mb-2">{labelMonth}</div>
        <div className="grid grid-cols-7 gap-px rounded-md border border-border bg-border text-xs">
          {[
            { key: "sun", label: t("leave.calendar.days.sun", "Sun") },
            { key: "mon", label: t("leave.calendar.days.mon", "Mon") },
            { key: "tue", label: t("leave.calendar.days.tue", "Tue") },
            { key: "wed", label: t("leave.calendar.days.wed", "Wed") },
            { key: "thu", label: t("leave.calendar.days.thu", "Thu") },
            { key: "fri", label: t("leave.calendar.days.fri", "Fri") },
            { key: "sat", label: t("leave.calendar.days.sat", "Sat") }
          ].map((w) => (
            <div key={w.key} className="bg-muted/50 px-2 py-1 text-center font-medium">
              {w.label}
            </div>
          ))}
          {gridDays.map((d) => {
            const key = toDayKey(d)
            const inMonth = d.getMonth() === cursor.getMonth()
            const list = byDay.get(key) ?? []
            return (
              <div
                key={key}
                className={`min-h-[76px] bg-background p-1 ${inMonth ? "" : "opacity-45"}`}
              >
                <div className="text-[10px] text-muted-foreground mb-0.5">{d.getDate()}</div>
                <ul className="space-y-0.5 max-h-[52px] overflow-hidden">
                  {list.slice(0, 3).map((ev) => (
                    <li
                      key={`${ev.id}-${key}`}
                      className="truncate rounded bg-primary/15 px-0.5 text-[10px]"
                      title={`${ev.employeeName} — ${ev.leaveType}${ev.departmentName ? ` (${ev.departmentName})` : ""}`}
                    >
                      {ev.employeeName.split(" ")[0]} · {ev.leaveType}
                    </li>
                  ))}
                  {list.length > 3 && (
                    <li className="text-[9px] text-muted-foreground">
                      {t("leave.calendar.more", "+{{count}} more", { count: list.length - 3 })}
                    </li>
                  )}
                </ul>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
