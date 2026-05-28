"use client"

import { useState, useMemo } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { z } from "zod"
import { requiredText, optionalLongText, validateForm, LIMITS } from "@/lib/validation/limits"

const logTimeSchema = z.object({
  taskId: requiredText("Task", LIMITS.SHORT),
  date: requiredText("Date", LIMITS.TINY),
  hours: z.coerce.number().min(0.25, "Hours must be between 0.25 and 24").max(24, "Hours must be between 0.25 and 24"),
  description: optionalLongText("Description", LIMITS.LONG),
})

import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Pencil,
  Trash2,
  CalendarDays,
  Lock,
} from "lucide-react"
import {
  BarChart,
  Bar,
  XAxis,
  ResponsiveContainer,
  Tooltip,
  Cell,
} from "recharts"

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tooltip as UiTooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useTranslation } from "react-i18next"

// ── Types ──────────────────────────────────────────────────────────────────────

export interface TimeEntry {
  id: string
  taskId: string
  userId: string
  date: string // ISO date
  hours: number
  description: string | null
  task: { id: string; title: string; lockedForBilling: boolean; project: { id: string; name: string } }
}

interface AssignedTask {
  id: string
  title: string
  lockedForBilling: boolean
  project: { id: string; name: string }
}

// ── Date helpers ───────────────────────────────────────────────────────────────

/** Parse an ISO date string without timezone shift. */
function parseDate(iso: string): Date {
  return new Date(iso + "T00:00:00")
}

/** Return the Monday of the week containing `date`. */
function getMondayOf(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay() // 0=Sun…6=Sat
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

/** Format a Date as "YYYY-MM-DD". */
function toISODate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

/** Format a Date like "May 12". */
function formatShort(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

/** Format a Date as full display "May 12, 2026". */
function formatFull(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const DAY_FULL  = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

/** Return an array of the 7 Date objects for the week starting on `monday`. */
function getWeekDays(monday: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

// ── Skeleton ───────────────────────────────────────────────────────────────────

function TimesheetSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-32" />
      </div>
      {/* Week grid skeleton */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <Skeleton className="h-4 w-8" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      {/* Summary skeleton */}
      <Card>
        <CardContent className="p-4 space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-1">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-4 w-12" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

// ── Log Time Dialog ────────────────────────────────────────────────────────────

interface LogTimeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tasks: AssignedTask[]
  /** Pre-filled date ("YYYY-MM-DD"). */
  initialDate?: string
  /** If set, we're editing an existing entry. */
  editingEntry?: TimeEntry | null
  onSuccess: () => void
}

function LogTimeDialog({
  open,
  onOpenChange,
  tasks,
  initialDate,
  editingEntry,
  onSuccess,
}: LogTimeDialogProps) {
  const { t } = useTranslation()
  const [taskId, setTaskId] = useState(editingEntry?.taskId ?? "")
  const [date, setDate] = useState(editingEntry?.date ?? initialDate ?? toISODate(new Date()))
  const [hours, setHours] = useState<string>(editingEntry ? String(editingEntry.hours) : "1")
  const [description, setDescription] = useState(editingEntry?.description ?? "")
  const [submitting, setSubmitting] = useState(false)

  // Re-initialise when the dialog opens
  const resetForm = (entry?: TimeEntry | null, preDate?: string) => {
    setTaskId(entry?.taskId ?? "")
    setDate(entry?.date ?? preDate ?? toISODate(new Date()))
    setHours(entry ? String(entry.hours) : "1")
    setDescription(entry?.description ?? "")
  }

  // Keep state in sync when `editingEntry` / `initialDate` change
  useMemo(() => {
    if (open) resetForm(editingEntry, initialDate)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingEntry, initialDate])

  const isEditing = !!editingEntry

  const handleSubmit = async () => {
    const form = {
      taskId: isEditing ? (editingEntry?.taskId ?? "fixed") : taskId,
      date: isEditing ? (editingEntry?.date ?? "fixed") : date,
      hours,
      description: description.trim() || undefined,
    }

    const check = validateForm(logTimeSchema, form)
    if (!check.success) {
      toast.error(check.firstError)
      return
    }

    const h = parseFloat(hours)

    setSubmitting(true)
    try {
      if (isEditing) {
        const res = await apiClient.updateTimeEntry(editingEntry!.id, {
          hours: h,
          description: description.trim() || undefined,
        })
        if (!res.success) throw new Error(res.message || t("timesheet.updateFailed"))
        toast.success(t("timesheet.updated"))
      } else {
        const res = await apiClient.logTime({
          taskId,
          date,
          hours: h,
          description: description.trim() || undefined,
        })
        if (!res.success) throw new Error(res.message || t("timesheet.logFailed"))
        toast.success(t("timesheet.logged"))
      }
      onSuccess()
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!submitting) onOpenChange(v) }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? t("timesheet.editTitle") : t("timesheet.logTitle")}</DialogTitle>
          <DialogDescription>
            {isEditing ? t("timesheet.editDesc") : t("timesheet.logDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-select">{t("timesheet.task")}</Label>
            <Select
              value={taskId}
              onValueChange={setTaskId}
              disabled={isEditing}
            >
              <SelectTrigger id="task-select">
                <SelectValue placeholder={t("timesheet.selectTask")} />
              </SelectTrigger>
              <SelectContent>
                {tasks.filter(t => !t.lockedForBilling).length === 0 && (
                  <SelectItem value="__none__" disabled>
                    {t("timesheet.noTasks")}
                  </SelectItem>
                )}
                {tasks.filter(t => !t.lockedForBilling).map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.project.name} — {t.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date — read-only when clicking a specific day cell */}
          <div className="space-y-1.5">
            <Label htmlFor="log-date">{t("timesheet.date")}</Label>
            <Input
              id="log-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={isEditing}
            />
          </div>

          {/* Hours */}
          <div className="space-y-1.5">
            <Label htmlFor="log-hours">{t("timesheet.hours")}</Label>
            <Input
              id="log-hours"
              type="number"
              step={0.25}
              min={0.25}
              max={24}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder={t("timesheet.hoursPlaceholder")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="log-desc">{t("common.description")} <span className="text-muted-foreground">{t("timesheet.descOptional")}</span></Label>
            <Textarea
              id="log-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("timesheet.descPlaceholder")}
              rows={3}
              className="resize-none"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              {t("common.cancel")}
            </Button>
            <Button
              className="flex-1"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? t("timesheet.saving") : isEditing ? t("timesheet.saveChanges") : t("timesheet.logTime")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Weekly bar chart ───────────────────────────────────────────────────────────

function WeeklyBarChart({ data }: { data: { day: string; hours: number; isToday: boolean }[] }) {
  const { t } = useTranslation()
  return (
    <ResponsiveContainer width="100%" height={80}>
      <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 4 }} barSize={20}>
        <XAxis
          dataKey="day"
          tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: "hsl(var(--muted)/0.3)" }}
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null
            return (
              <div className="rounded-lg border bg-popover/95 px-3 py-2 text-xs shadow-lg">
                <p className="font-semibold mb-0.5">{label}</p>
                <p className="text-muted-foreground">{t("timesheet.hoursLogged", { value: payload[0]?.value })}</p>
              </div>
            )
          }}
        />
        <Bar dataKey="hours" radius={[3, 3, 0, 0]}>
          {data.map((entry, i) => (
            <Cell
              key={i}
              fill={
                entry.isToday
                  ? "hsl(var(--primary))"
                  : entry.hours > 0
                  ? "hsl(var(--primary)/0.55)"
                  : "hsl(var(--muted)/0.5)"
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

// ── Main content ───────────────────────────────────────────────────────────────

function TimesheetContent() {
  const { t } = useTranslation()
  const _user = useUser()
  const queryClient = useQueryClient()

  // Week navigation state — starts on the current Monday
  const [weekStart, setWeekStart] = useState<string>(() =>
    toISODate(getMondayOf(new Date()))
  )

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogDate, setDialogDate] = useState<string | undefined>()
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null)

  // ── Data fetching ────────────────────────────────────────────────────────────

  const { data: timesheetRes, isLoading: timesheetLoading } = useQuery({
    queryKey: ["timesheet", weekStart],
    queryFn: () => apiClient.getTimesheetWeek(weekStart),
  })

  const { data: tasksRes, isLoading: tasksLoading } = useQuery({
    queryKey: ["myAssignedTasks"],
    queryFn: () => apiClient.request<AssignedTask[]>("/api/tasks?assignedToMe=true"),
    staleTime: 5 * 60 * 1000,
  })

  const entries: TimeEntry[] = (timesheetRes?.data?.entries ?? []).map((e: any) => ({
    ...e,
    task: {
      ...e.task,
      lockedForBilling: !!e.task?.lockedForBilling
    }
  }))
  const totalHours: number   = timesheetRes?.data?.totalHours ?? 0
  const assignedTasks: AssignedTask[] = (tasksRes?.data ?? []) as AssignedTask[]

  // ── Delete mutation ──────────────────────────────────────────────────────────

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteTimeEntry(id),
    onSuccess: () => {
      toast.success(t("timesheet.deleted"))
      void queryClient.invalidateQueries({ queryKey: ["timesheet", weekStart] })
    },
    onError: (err: Error) => toast.error(err.message),
  })

  // ── Derived week data ────────────────────────────────────────────────────────

  const monday = useMemo(() => parseDate(weekStart), [weekStart])
  const weekDays = useMemo(() => getWeekDays(monday), [monday])
  const sunday  = weekDays[6]
  const todayIso = toISODate(new Date())

  /** Hours per day map: ISO date → total hours */
  const hoursPerDay = useMemo(() => {
    const map: Record<string, number> = {}
    for (const e of entries) {
      map[e.date] = (map[e.date] ?? 0) + e.hours
    }
    return map
  }, [entries])

  /** Entries grouped by day, sorted newest-first */
  const entriesByDay = useMemo(() => {
    const groups: Record<string, TimeEntry[]> = {}
    for (const e of entries) {
      if (!groups[e.date]) groups[e.date] = []
      groups[e.date].push(e)
    }
    return groups
  }, [entries])

  /** Bar chart data */
  const chartData = useMemo(() =>
    weekDays.map((d, i) => ({
      day: DAY_NAMES[i],
      hours: hoursPerDay[toISODate(d)] ?? 0,
      isToday: toISODate(d) === todayIso,
    })),
    [weekDays, hoursPerDay, todayIso]
  )

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const goToPrevWeek = () => {
    const d = parseDate(weekStart)
    d.setDate(d.getDate() - 7)
    setWeekStart(toISODate(d))
  }

  const goToNextWeek = () => {
    const d = parseDate(weekStart)
    d.setDate(d.getDate() + 7)
    setWeekStart(toISODate(d))
  }

  const goToCurrentWeek = () => {
    setWeekStart(toISODate(getMondayOf(new Date())))
  }

  const openLogDialog = (date: string) => {
    setEditingEntry(null)
    setDialogDate(date)
    setDialogOpen(true)
  }

  const openEditDialog = (entry: TimeEntry) => {
    setEditingEntry(entry)
    setDialogDate(undefined)
    setDialogOpen(true)
  }

  const handleDialogSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: ["timesheet", weekStart] })
  }

  const handleDelete = (id: string) => {
    if (!confirm(t("timesheet.deleteConfirm"))) return
    deleteMutation.mutate(id)
  }

  const isCurrentWeek = weekStart === toISODate(getMondayOf(new Date()))

  // ── Render ────────────────────────────────────────────────────────────────────

  if (timesheetLoading) {
    return <TimesheetSkeleton />
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t("timesheet.title")}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {t("timesheet.subtitle")}
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => openLogDialog(todayIso)}
          disabled={tasksLoading}
        >
          <Plus className="w-4 h-4 mr-1.5" />
          {t("timesheet.logTime")}
        </Button>
      </div>

      {/* Week navigation */}
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" aria-label={t("timesheet.prevWeek")} onClick={goToPrevWeek}>
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <div className="flex-1 text-center">
          <span className="font-semibold text-sm sm:text-base">
            {formatShort(monday)} – {formatFull(sunday)}
          </span>
        </div>
        <Button variant="outline" size="icon" aria-label={t("timesheet.nextWeek")} onClick={goToNextWeek}>
          <ChevronRight className="w-4 h-4" />
        </Button>
        {!isCurrentWeek && (
          <Button variant="outline" size="sm" onClick={goToCurrentWeek}>
            {t("common.today")}
          </Button>
        )}
      </div>

      {/* Weekly summary + bar chart */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">{t("timesheet.weeklySummary")}</CardTitle>
              <CardDescription>{t("timesheet.hoursPerDay")}</CardDescription>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold">{totalHours.toFixed(1)}</p>
              <p className="text-xs text-muted-foreground">{t("timesheet.totalHours")}</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <WeeklyBarChart data={chartData} />
        </CardContent>
      </Card>

      {/* 7-column grid */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {weekDays.map((day, i) => {
          const iso = toISODate(day)
          const dayHours = hoursPerDay[iso] ?? 0
          const isToday = iso === todayIso

          return (
            <button
              key={iso}
              type="button"
              onClick={() => openLogDialog(iso)}
              className={[
                "flex flex-col items-center gap-1 rounded-xl border p-1.5 sm:p-2 transition-colors cursor-pointer text-left",
                "hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isToday
                  ? "border-primary bg-primary/5"
                  : dayHours > 0
                  ? "border-border bg-muted/20"
                  : "border-dashed border-muted-foreground/30",
              ].join(" ")}
            >
              <span
                className={[
                  "text-[10px] sm:text-xs font-semibold uppercase tracking-wider",
                  isToday ? "text-primary" : "text-muted-foreground",
                ].join(" ")}
              >
                {DAY_NAMES[i]}
              </span>
              <span
                className={[
                  "text-xs sm:text-sm font-bold",
                  isToday ? "text-primary" : "text-foreground",
                ].join(" ")}
              >
                {day.getDate()}
              </span>
              <span
                className={[
                  "text-[10px] sm:text-xs",
                  dayHours > 0 ? "text-foreground font-medium" : "text-muted-foreground",
                ].join(" ")}
              >
                {dayHours > 0 ? `${dayHours}h` : "—"}
              </span>
              <Plus className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100" />
            </button>
          )
        })}
      </div>

      {/* Entries list */}
      {entries.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-16">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="rounded-full bg-muted p-4">
                <Clock className="w-8 h-8 text-muted-foreground" />
              </div>
              <p className="text-base font-medium">{t("timesheet.emptyTitle")}</p>
              <p className="text-sm text-muted-foreground max-w-xs">
                {t("timesheet.emptyDesc")}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-1"
                onClick={() => openLogDialog(todayIso)}
                disabled={tasksLoading}
              >
                <CalendarDays className="w-4 h-4 mr-1.5" />
                {t("timesheet.logFirst")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {weekDays.map((day, i) => {
            const iso = toISODate(day)
            const dayEntries = entriesByDay[iso]
            if (!dayEntries?.length) return null

            return (
              <Card key={iso}>
                <CardHeader className="pb-3 pt-4 px-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{DAY_FULL[i]}</span>
                      <span className="text-xs text-muted-foreground">{formatShort(day)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">
                        {dayEntries.reduce((s, e) => s + e.hours, 0).toFixed(1)}h
                      </Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => openLogDialog(iso)}
                        title={t("timesheet.addEntry")}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0 space-y-2">
                  {dayEntries.map((entry, idx) => (
                    <div key={entry.id}>
                      {idx > 0 && <Separator className="my-2" />}
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium truncate">{entry.task.title}</span>
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 shrink-0"
                            >
                              {entry.task.project.name}
                            </Badge>
                          </div>
                          {entry.description && (
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                              {entry.description}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-sm font-semibold tabular-nums">
                            {entry.hours}h
                          </span>
                          {entry.task.lockedForBilling ? (
                            <TooltipProvider>
                              <UiTooltip>
                                <TooltipTrigger asChild>
                                  <div className="flex h-7 w-7 items-center justify-center text-muted-foreground/50">
                                    <Lock className="h-3.5 w-3.5" />
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>{t("timesheet.lockedBilling")}</TooltipContent>
                              </UiTooltip>
                            </TooltipProvider>
                          ) : (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => openEditDialog(entry)}
                                title={t("common.edit")}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive hover:text-destructive"
                                onClick={() => handleDelete(entry.id)}
                                disabled={deleteMutation.isPending}
                                title={t("common.delete")}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Log / Edit dialog */}
      <LogTimeDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        tasks={assignedTasks}
        initialDate={dialogDate}
        editingEntry={editingEntry}
        onSuccess={handleDialogSuccess}
      />
    </div>
  )
}

// ── Page export ────────────────────────────────────────────────────────────────

export default function TimesheetPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <TimesheetContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
