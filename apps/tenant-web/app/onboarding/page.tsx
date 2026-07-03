"use client"

import { useState, useEffect, useCallback } from "react"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { toast } from "sonner"
import { z } from "zod"
import { LIMITS, requiredText, optionalLongText, validateForm } from "@/lib/validation/limits"

const onboardingSchema = z.object({
  userId: requiredText("Employee", LIMITS.SHORT),
  startDate: requiredText("Start date", LIMITS.TINY),
  targetDate: optionalLongText("Target date", LIMITS.TINY),
  notes: optionalLongText("Notes", LIMITS.LONG),
})
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Card, CardContent } from "@/components/ui/card"
import { ListPageSkeleton } from "@/components/ui/skeletons"
import {
  UserPlus2,
  Plus,
  CheckCircle2,
  Circle,
  ClipboardList,
} from "lucide-react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { useTranslation } from "react-i18next"

// ── Types ──────────────────────────────────────────────────────────────────────

interface OnboardingTask {
  id: string
  title: string
  category: string
  completedAt: string | null
  dueDate: string | null
  notes: string | null
  assignedTo?: { firstName: string; lastName: string } | null
}

interface OnboardingProcess {
  id: string
  status: string
  startDate: string
  targetDate: string | null
  notes: string | null
  createdAt: string
  employee: {
    id: string
    firstName: string
    lastName: string
    email: string
    department?: { name: string } | null
    position?: { title: string } | null
  }
  initiatedBy: { firstName: string; lastName: string }
  tasks: OnboardingTask[]
}

// ── Constants ──────────────────────────────────────────────────────────────────

const CATEGORY_COLORS: Record<string, string> = {
  IT: "bg-blue-100 text-blue-800 border-blue-200",
  HR: "bg-green-100 text-green-800 border-green-200",
  FINANCE: "bg-amber-100 text-amber-800 border-amber-200",
  MANAGER: "bg-purple-100 text-purple-800 border-purple-200",
  LEGAL: "bg-rose-100 text-rose-800 border-rose-200",
  GENERAL: "bg-slate-100 text-slate-800 border-slate-200",
}

const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800 border-yellow-200",
  IN_PROGRESS: "bg-blue-100 text-blue-800 border-blue-200",
  COMPLETED: "bg-green-100 text-green-800 border-green-200",
  CANCELLED: "bg-muted text-muted-foreground border-border",
}

const STATUS_LABEL_KEYS: Record<string, string> = {
  PENDING: "onboarding.status.pending",
  IN_PROGRESS: "onboarding.status.inProgress",
  COMPLETED: "onboarding.status.completed",
  CANCELLED: "onboarding.status.cancelled",
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

// ── Process Detail Panel ───────────────────────────────────────────────────────

function ProcessDetail({
  process,
  onTaskToggle,
  onStatusChange,
  isHrAdmin,
}: {
  process: OnboardingProcess
  onTaskToggle: (taskId: string) => void
  onStatusChange: (id: string, status: string) => void
  isHrAdmin: boolean
}) {
  const { t } = useTranslation()
  const tasksByCategory = (process.tasks || []).reduce<Record<string, OnboardingTask[]>>((acc, t) => {
    if (!acc[t.category]) acc[t.category] = []
    acc[t.category].push(t)
    return acc
  }, {})

  const completedCount = (process.tasks || []).filter((t) => t.completedAt).length
  const totalCount = (process.tasks || []).length
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-lg">
            {process.employee?.firstName} {process.employee?.lastName}
          </h3>
          <p className="text-sm text-muted-foreground">
            {process.employee?.email}
            {process.employee?.department && ` · ${process.employee.department.name}`}
            {process.employee?.position && ` · ${process.employee.position.title}`}
          </p>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("onboarding.startDate")} <span className="font-medium text-foreground">{fmtDate(process.startDate)}</span>
            {process.targetDate && (
              <> · {t("onboarding.target")} <span className="font-medium text-foreground">{fmtDate(process.targetDate)}</span></>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge className={`border text-xs ${STATUS_COLORS[process.status] ?? "bg-muted text-muted-foreground"}`}>
            {t(STATUS_LABEL_KEYS[process.status] ?? process.status)}
          </Badge>
          {isHrAdmin && process.status === "IN_PROGRESS" && (
            <Button size="sm" variant="outline" onClick={() => onStatusChange(process.id, "COMPLETED")}>
              {t("onboarding.markComplete")}
            </Button>
          )}
          {isHrAdmin && process.status === "IN_PROGRESS" && (
            <Button size="sm" variant="outline" onClick={() => onStatusChange(process.id, "CANCELLED")}>
              {t("onboarding.cancel")}
            </Button>
          )}
        </div>
      </div>

      {/* Progress */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t("onboarding.checklistProgress")}</span>
          <span className="font-medium">{t("onboarding.tasksCount", { completed: completedCount, total: totalCount })}</span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Tasks by category */}
      {Object.entries(tasksByCategory).map(([cat, tasks]) => (
        <div key={cat}>
          <div className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium mb-2 ${CATEGORY_COLORS[cat] ?? "bg-muted text-muted-foreground border-border"}`}>
            {cat}
          </div>
          <div className="space-y-1.5">
            {tasks.map((task) => (
              <button
                key={task.id}
                type="button"
                disabled={process.status === "COMPLETED" || process.status === "CANCELLED"}
                className="flex w-full items-center gap-3 p-2.5 rounded-lg border border-border hover:bg-muted/40 transition-colors text-left disabled:opacity-60 disabled:cursor-not-allowed"
                onClick={() => onTaskToggle(task.id)}
              >
                {task.completedAt ? (
                  <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                )}
                <span className={`text-sm flex-1 ${task.completedAt ? "line-through text-muted-foreground" : ""}`}>
                  {task.title}
                </span>
                {task.completedAt && (
                  <span className="text-xs text-muted-foreground">{fmtDate(task.completedAt)}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      ))}

      {process.notes && (
        <div className="rounded-lg border border-border p-3">
          <p className="text-xs text-muted-foreground font-medium mb-1">Notes</p>
          <p className="text-sm">{process.notes}</p>
        </div>
      )}
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

function OnboardingContent() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const isHrAdmin = hasPermission("employees:create")
  const isManager = hasPermission("employees:view_details") && !isHrAdmin

  const [processes, setProcesses] = useState<OnboardingProcess[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [employees, setEmployees] = useState<{ id: string; firstName: string; lastName: string }[]>([])

  const [newOpen, setNewOpen] = useState(false)
  const [form, setForm] = useState({ userId: "", startDate: "", targetDate: "", notes: "" })
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await apiClient.listOnboardingProcesses()
      if (r.success) setProcesses(Array.isArray(r.data) ? r.data as OnboardingProcess[] : [])
      else toast.error(r.message || t("onboarding.toast.loadFailed"))
    } catch {
      toast.error(t("onboarding.toast.loadFailed"))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (loading || processes.length !== 1 || selectedId !== null) return
    setSelectedId(processes[0].id)
  }, [loading, processes, selectedId])

  useEffect(() => {
    if (!isHrAdmin) return
    void apiClient.getEmployees({ limit: 200 }).then((r) => {
      if (r.success && Array.isArray(r.data)) {
        setEmployees(r.data.map((u: any) => ({ id: u.id, firstName: u.firstName, lastName: u.lastName })))
      }
    })
  }, [isHrAdmin])

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    const validation = validateForm(onboardingSchema, form)
    if (!validation.success) {
      toast.error(validation.firstError)
      return
    }
    if (form.targetDate && form.startDate && new Date(form.targetDate) < new Date(form.startDate)) {
      toast.error(t("onboarding.toast.targetBeforeStart"))
      return
    }
    setSubmitting(true)
    try {
      const r = await apiClient.initiateOnboarding({
        userId: form.userId,
        startDate: form.startDate,
        targetDate: form.targetDate || undefined,
        notes: form.notes || undefined,
      })
      if (r.success) {
        toast.success(t("onboarding.toast.initiated"))
        setNewOpen(false)
        setForm({ userId: "", startDate: "", targetDate: "", notes: "" })
        await load()
        setSelectedId((r.data as any).id)
      } else {
        toast.error(r.message || t("onboarding.toast.initiateFailed"))
      }
    } catch {
      toast.error(t("onboarding.toast.initiateFailed"))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleTaskToggle(taskId: string) {
    try {
      const r = await apiClient.toggleOnboardingTask(taskId)
      if (r.success) {
        setProcesses((prev) =>
          prev.map((p) => ({
            ...p,
            tasks: (p.tasks ?? []).map((t) =>
              t.id === taskId ? { ...t, completedAt: (r.data as any).completedAt } : t
            ),
          }))
        )
        // Refresh to catch auto-status change
        void load()
      }
    } catch {
      toast.error(t("onboarding.toast.taskFailed"))
    }
  }

  async function handleStatusChange(id: string, status: string) {
    try {
      const r = await apiClient.updateOnboardingStatus(id, status)
      if (r.success) {
        toast.success(t("onboarding.toast.statusUpdated"))
        await load()
      }
    } catch {
      toast.error(t("onboarding.toast.statusFailed"))
    }
  }

  const selected = processes.find((p) => p.id === selectedId)

  if (loading) {
    return <ListPageSkeleton stats={false} rows={6} cols={4} />
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <UserPlus2 className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold">{t("onboarding.title")}</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isHrAdmin
              ? t("onboarding.subtitleHr")
              : isManager
                ? t("onboarding.subtitleManager")
                : t("onboarding.subtitleEmployee")}
          </p>
        </div>
        {isHrAdmin && (
          <Button onClick={() => setNewOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            {t("onboarding.start")}
          </Button>
        )}
      </div>

      {processes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
          <UserPlus2 className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">{t("onboarding.emptyTitle")}</p>
          {isHrAdmin ? (
            <p className="text-xs text-muted-foreground mt-1">{t("onboarding.emptyHr")}</p>
          ) : isManager ? (
            <p className="text-xs text-muted-foreground mt-1">{t("onboarding.emptyManager")}</p>
          ) : (
            <p className="text-xs text-muted-foreground mt-1">{t("onboarding.emptyEmployee")}</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Process list */}
          <div className="space-y-2">
            {processes.map((p) => {
              const completed = (p.tasks || []).filter((t) => t.completedAt).length
              const total = (p.tasks || []).length
              const isActive = p.id === selectedId
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(isActive ? null : p.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${isActive ? "border-primary bg-primary/5" : "border-border hover:bg-muted/40"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {p.employee?.firstName} {p.employee?.lastName}
                      </p>
                      {p.employee?.position && (
                        <p className="text-xs text-muted-foreground truncate">{p.employee.position.title}</p>
                      )}
                      <p className="text-xs text-muted-foreground">{t("onboarding.started")} {fmtDate(p.startDate)}</p>
                    </div>
                    <Badge className={`border text-[10px] shrink-0 ${STATUS_COLORS[p.status] ?? "bg-muted text-muted-foreground"}`}>
                      {t(STATUS_LABEL_KEYS[p.status] ?? p.status)}
                    </Badge>
                  </div>
                  {total > 0 && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full"
                          style={{ width: `${Math.round((completed / total) * 100)}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-muted-foreground">{completed}/{total}</span>
                    </div>
                  )}
                </button>
              )
            })}
          </div>

          {/* Process detail */}
          <div className="lg:col-span-2">
            {selected ? (
              <Card>
                <CardContent className="p-5">
                  <ProcessDetail
                    process={selected}
                    onTaskToggle={handleTaskToggle}
                    onStatusChange={handleStatusChange}
                    isHrAdmin={isHrAdmin}
                  />
                </CardContent>
              </Card>
            ) : (
              <div className="flex items-center justify-center h-48 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
                <div>
                  <ClipboardList className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">{t("onboarding.selectProcess")}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Start onboarding sheet — slides in from the right (same as announcements / offboarding) */}
      <Sheet
        open={newOpen}
        onOpenChange={(open) => {
          setNewOpen(open)
          if (!open) setForm({ userId: "", startDate: "", targetDate: "", notes: "" })
        }}
      >
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("onboarding.startTitle")}</SheetTitle>
            <SheetDescription>{t("onboarding.startDesc")}</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreate} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="onboard-employee">
                  {t("offboarding.employeeLabel")} <span className="text-destructive">*</span>
                </Label>
                <Select value={form.userId} onValueChange={(v) => setForm((f) => ({ ...f, userId: v }))}>
                  <SelectTrigger id="onboard-employee">
                    <SelectValue placeholder={t("offboarding.selectEmployee")} />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.firstName} {e.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="onboard-start">
                  {t("onboarding.startDate").replace(":", "")} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="onboard-start"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="onboard-target">{t("onboarding.targetOptional")}</Label>
                <Input
                  id="onboard-target"
                  type="date"
                  value={form.targetDate}
                  min={form.startDate || undefined}
                  onChange={(e) => setForm((f) => ({ ...f, targetDate: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="onboard-notes">{t("offboarding.notesOptional")}</Label>
                <Textarea
                  id="onboard-notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder={t("onboarding.notesPlaceholder")}
                />
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setNewOpen(false)}
                disabled={submitting}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={submitting || !form.userId || !form.startDate}
              >
                {submitting ? t("onboarding.starting") : t("onboarding.startSubmit")}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}

export default function OnboardingPage() {
  return (
    <ProtectedRoute>
      <OnboardingContent />
    </ProtectedRoute>
  )
}
