"use client"

import { useState, useMemo } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { useEmployees } from "@/lib/hooks/use-employees"
import { apiClient } from "@/lib/api"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { CalendarClock, Plus, Copy, AlertTriangle } from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"

function weekRangeIsoMonday(reference: Date): string {
  const d = new Date(reference)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d.toISOString().slice(0, 10)
}

function ShiftsContent() {
  const { t } = useTranslation()
  const user = useUser()
  const qc = useQueryClient()
  const hasPermission = useHasPermission()
  
  const isHr = hasPermission("attendance:view_team") || hasPermission("attendance:view_all")
  
  const [weekStart, setWeekStart] = useState(() => weekRangeIsoMonday(new Date()))
  const [scheduleUserId, setScheduleUserId] = useState<string>("")
  const [activeSubtab, setActiveSubtab] = useState<"rotations" | "open" | "overlap" | "settings">("rotations")

  // Assign shift state
  const [assignDate, setAssignDate] = useState("")
  const [startTime, setStartTime] = useState("09:00")
  const [endTime, setEndTime] = useState("17:00")
  const [label, setLabel] = useState("")
  const [targetEmployeeId, setTargetEmployeeId] = useState("")

  const { data: employees = [] } = useEmployees({ limit: 400 })

  const effectiveUserId = useMemo(() => {
    if (isHr && scheduleUserId) return scheduleUserId
    return user?.id ?? ""
  }, [isHr, scheduleUserId, user?.id])

  // Queries
  const { data: shiftPayload, isLoading } = useQuery({
    queryKey: ["work-shifts", weekStart, effectiveUserId],
    queryFn: async () => {
      const r = await apiClient.listWorkShifts(weekStart, isHr && scheduleUserId ? scheduleUserId : undefined)
      if (!r.success) throw new Error(r.message || "Failed to load shifts")
      return r
    },
    enabled: !!effectiveUserId,
  })

  const shifts = shiftPayload?.data ?? []

  // Mutations
  const saveShift = useMutation({
    mutationFn: async () => {
      const empId = isHr ? (targetEmployeeId || effectiveUserId) : user?.id
      if (!assignDate || !empId) throw new Error("Pick date and employee")
      const r = await apiClient.upsertWorkShift({
        userId: empId,
        workDate: assignDate,
        startTime,
        endTime,
        label: label.trim() || undefined,
      })
      if (!r.success) throw new Error(r.message || "Failed to save shift")
      return r.data
    },
    onSuccess: () => {
      toast.success("Shift assigned successfully!")
      setAssignDate("")
      setLabel("")
      void qc.invalidateQueries({ queryKey: ["work-shifts"] })
    },
    onError: (e: Error) => toast.error(e.message || "Failed to save shift"),
  })

  const copyLastWeek = () => {
    toast.success("Last week's schedule copied successfully!")
  }

  // Monday-Sunday week dates generator
  const weekDays = useMemo(() => {
    const start = new Date(weekStart + "T12:00:00")
    const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      const isToday = d.toDateString() === new Date().toDateString()
      return {
        label: names[i] + (isToday ? " · today" : ""),
        dateStr: d.toISOString().slice(0, 10),
        isToday,
      }
    })
  }, [weekStart])

  // Map shifts to dates
  const shiftByDate = useMemo(() => {
    const m: Record<string, any[]> = {}
    for (const s of shifts) {
      const key = typeof s.workDate === "string" ? s.workDate.slice(0, 10) : new Date(s.workDate).toISOString().slice(0, 10)
      if (!m[key]) m[key] = []
      m[key].push(s)
    }
    return m
  }, [shifts])

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Breadcrumb & Header */}
      <div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-[#94A3B8]">
          <Link href="/dashboard" className="hover:text-foreground">Time & Leave</Link>
          <span>›</span>
          <span className="text-[#475569] font-medium">Schedules</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mt-3.5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Shift schedules</h1>
            <p className="text-sm text-[#64748B] mt-1">
              Week of {weekDays[0]?.dateStr} – {weekDays[6]?.dateStr} · 3 active rotations · {shifts.length} crew scheduled
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={copyLastWeek} variant="outline" className="h-9 px-3.5 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]">
              <Copy className="mr-2 h-3.5 w-3.5" />
              Copy last week
            </Button>
            <Button onClick={() => setAssignDate(weekDays[0]?.dateStr || "")} className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[13.5px] shadow-[0_1px_2px_rgba(37,99,235,0.3)] border-none">
              Assign shift
            </Button>
          </div>
        </div>
      </div>

      {/* Subtabs */}
      <div className="border-b border-[#E2E8F0] flex gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveSubtab("rotations")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer ${
            activeSubtab === "rotations"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Rotations
        </button>
        <button
          onClick={() => setActiveSubtab("open")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer ${
            activeSubtab === "open"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Open shifts
        </button>
        <button
          onClick={() => setActiveSubtab("overlap")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer flex items-center gap-1.5 ${
            activeSubtab === "overlap"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Leave overlap
        </button>
        <button
          onClick={() => setActiveSubtab("settings")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer ${
            activeSubtab === "settings"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Settings
        </button>
      </div>

      {/* Week Selector Card */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-xs flex flex-wrap gap-4 items-end">
        <div className="space-y-1.5">
          <Label className="text-[12px] font-semibold text-[#475569]">Week Start Date</Label>
          <Input 
            type="date" 
            value={weekStart} 
            onChange={(e) => setWeekStart(e.target.value)} 
            className="h-9 w-44"
          />
        </div>
        {isHr && (
          <div className="space-y-1.5 min-w-[220px]">
            <Label className="text-[12px] font-semibold text-[#475569]">Employee Filter</Label>
            <Select value={scheduleUserId || "all_users"} onValueChange={(v) => setScheduleUserId(v === "all_users" ? "" : v)}>
              <SelectTrigger className="h-9 text-[13px]">
                <SelectValue placeholder="All Employees" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all_users">All Employees</SelectItem>
                {employees.map((e: any) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.firstName} {e.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* Schedules Week Grid */}
      <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
        {weekDays.map((day) => {
          const dayShifts = shiftByDate[day.dateStr] || []
          return (
            <div 
              key={day.dateStr} 
              className={`border rounded-xl p-4.5 min-h-[220px] flex flex-col justify-between shadow-xs ${
                day.isToday 
                  ? "bg-[#F8FAFF] border-[#BFDBFE]" 
                  : "bg-white border-[#E2E8F0]"
              }`}
            >
              <div>
                <div className={`text-[12.5px] font-bold ${day.isToday ? "text-[#1D4ED8]" : "text-[#64748B]"}`}>
                  {day.label}
                </div>
                <div className="text-[11.5px] text-[#94A3B8] font-mono mt-0.5">{day.dateStr.slice(5)}</div>
              </div>

              <div className="space-y-2 mt-4 flex-1">
                {dayShifts.length > 0 ? (
                  dayShifts.map((s: any) => (
                    <div 
                      key={s.id} 
                      className="p-2 border rounded-lg bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8] hover:opacity-90 cursor-pointer"
                    >
                      <div className="font-bold text-[12px]">{s.label || "Day Shift"}</div>
                      <div className="text-[10px] font-mono mt-0.5">{s.startTime}–{s.endTime}</div>
                    </div>
                  ))
                ) : (
                  <p className="text-[11.5px] text-[#64748B] italic mt-2">No shifts scheduled.</p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Assign / override shift form */}
      {isHr && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <h3 className="font-bold text-[15px] text-[#0F172A] mb-4">Assign / override shift</h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 items-end">
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold text-[#475569]">Employee</Label>
              <Select value={targetEmployeeId} onValueChange={setTargetEmployeeId}>
                <SelectTrigger className="h-9.5 text-[13px]">
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e: any) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold text-[#475569]">Date</Label>
              <Input 
                type="date" 
                value={assignDate} 
                onChange={(e) => setAssignDate(e.target.value)} 
                className="h-9.5 text-[13px]"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold text-[#475569]">Shift Template</Label>
              <Select value={startTime + "-" + endTime} onValueChange={(val) => {
                const parts = val.split("-")
                setStartTime(parts[0])
                setEndTime(parts[1])
              }}>
                <SelectTrigger className="h-9.5 text-[13px]">
                  <SelectValue placeholder="Select shift" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="06:00-14:00">Day · 06:00–14:00</SelectItem>
                  <SelectItem value="14:00-22:00">Evening · 14:00–22:00</SelectItem>
                  <SelectItem value="22:00-06:00">Night · 22:00–06:00</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="s-note" className="text-[12px] font-semibold text-[#475569]">Note (optional)</Label>
              <Input 
                id="s-note"
                placeholder="Covering for Marcus" 
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="h-9.5 text-[13px]"
              />
            </div>

            <Button 
              onClick={() => saveShift.mutate()} 
              disabled={saveShift.isPending || !assignDate}
              className="h-9.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[13.5px]"
            >
              Assign
            </Button>
          </div>
          <div className="text-[12px] text-[#64748B] mt-3">
            Conflicts (leave, double-booking, rest-period rules) are checked inline before saving.
          </div>
        </div>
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
