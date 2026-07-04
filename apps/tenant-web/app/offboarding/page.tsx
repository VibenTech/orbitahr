"use client"

import { useState, useEffect, useCallback } from "react"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { toast } from "sonner"
import { z } from "zod"
import { LIMITS, requiredText, optionalLongText, validateForm } from "@/lib/validation/limits"

const offboardingSchema = z.object({
  userId: requiredText("Employee", LIMITS.SHORT),
  reason: requiredText("Reason", LIMITS.TINY),
  lastWorkingDate: requiredText("Last working date", LIMITS.TINY),
  notes: optionalLongText("Notes", LIMITS.LONG),
})

const exitInterviewSchema = z.object({
  responses: z.record(z.string().trim().max(LIMITS.LONG, "Exit interview responses must be at most 1000 characters")),
  rating: z.coerce.number().int().min(1, "Overall rating must be between 1 and 5").max(5, "Overall rating must be between 1 and 5").optional().nullable(),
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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ListPageSkeleton } from "@/components/ui/skeletons"
import {
  UserX,
  Plus,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
} from "lucide-react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { useTranslation } from "react-i18next"

// ── Types ──────────────────────────────────────────────────────────────────────

interface OffboardingTask {
  id: string
  title: string
  category: string
  completedAt: string | null
  dueDate: string | null
  notes: string | null
  assignedTo?: { firstName: string; lastName: string } | null
}

interface ExitInterview {
  id: string
  responses: Record<string, string>
  rating: number | null
  conductedAt: string | null
}

interface OffboardingProcess {
  id: string
  reason: string
  status: string
  lastWorkingDate: string
  notes: string | null
  createdAt: string
  employee: { id: string; firstName: string; lastName: string; email: string; department?: { name: string } | null; position?: { title: string } | null }
  initiatedBy: { firstName: string; lastName: string }
  tasks: OffboardingTask[]
  exitInterview: ExitInterview | null
}

// ── Constants ──────────────────────────────────────────────────────────────────

const REASONS = [
  { value: "RESIGNATION", labelKey: "offboarding.reasons.resignation" },
  { value: "TERMINATION", labelKey: "offboarding.reasons.termination" },
  { value: "RETIREMENT", labelKey: "offboarding.reasons.retirement" },
  { value: "END_OF_CONTRACT", labelKey: "offboarding.reasons.endOfContract" },
  { value: "OTHER", labelKey: "offboarding.reasons.other" },
] as const

const EXIT_QUESTION_KEYS = ["q0", "q1", "q2", "q3", "q4"] as const
const EXIT_QUESTIONS_EN = [
  "What was your primary reason for leaving?",
  "What did you enjoy most about working here?",
  "What could have been improved during your time here?",
  "How would you rate the management and leadership?",
  "Would you recommend this company to others?",
] as const

const RATING_LABEL_KEYS = [
  "offboarding.ratingPoor",
  "offboarding.ratingFair",
  "offboarding.ratingAverage",
  "offboarding.ratingGood",
  "offboarding.ratingExcellent",
] as const

function reasonLabel(value: string | undefined, t: (key: string) => string) {
  const match = REASONS.find((r) => r.value === value)
  return match ? t(match.labelKey) : value?.replace(/_/g, " ") ?? ""
}

const CATEGORY_COLORS: Record<string, string> = {
  IT: "bg-blue-100 text-blue-800 border-blue-200",
  HR: "bg-green-100 text-green-800 border-green-200",
  FINANCE: "bg-amber-100 text-amber-800 border-amber-200",
  MANAGER: "bg-purple-100 text-purple-800 border-purple-200",
  LEGAL: "bg-rose-100 text-rose-800 border-rose-200",
}

const STATUS_COLORS: Record<string, string> = {
  IN_PROGRESS: "bg-blue-100 text-blue-800 border-blue-200",
  COMPLETED: "bg-green-100 text-green-800 border-green-200",
  CANCELLED: "bg-muted text-muted-foreground border-border",
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

// ── Process Detail Panel ───────────────────────────────────────────────────────

function ProcessDetail({
  process,
  onTaskToggle,
  onStatusChange,
  onExitInterviewSaved,
  isHrAdmin,
  canEditExitInterview,
}: {
  process: OffboardingProcess
  onTaskToggle: (taskId: string) => void
  onStatusChange: (id: string, status: string) => void
  onExitInterviewSaved: (id: string) => void
  isHrAdmin: boolean
  canEditExitInterview: boolean
}) {
  const { t } = useTranslation()
  const [exitOpen, setExitOpen] = useState(false)
  const [exitResponses, setExitResponses] = useState<Record<string, string>>({})
  const [exitRating, setExitRating] = useState<string>("")
  const [submittingExit, setSubmittingExit] = useState(false)

  const tasksByCategory = (process.tasks || []).reduce<Record<string, OffboardingTask[]>>((acc, t) => {
    if (!acc[t.category]) acc[t.category] = []
    acc[t.category].push(t)
    return acc
  }, {})

  const completedCount = (process.tasks || []).filter((t) => t.completedAt).length
  const totalCount = (process.tasks || []).length
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  async function handleExitSubmit(e: React.FormEvent) {
    e.preventDefault()
    const validation = validateForm(exitInterviewSchema, {
      responses: exitResponses,
      rating: exitRating.trim() === "" ? null : exitRating,
    })
    if (!validation.success) {
      toast.error(validation.firstError)
      return
    }
    const ratingOut = validation.data?.rating ?? undefined
    setSubmittingExit(true)
    try {
      const r = await apiClient.submitExitInterview(process.id, {
        responses: exitResponses,
        rating: ratingOut,
      })
      if (r.success) {
        toast.success(t("offboarding.toast.exitSaved"))
        setExitOpen(false)
        onExitInterviewSaved(process.id)
      } else {
        toast.error(r.message || t("offboarding.toast.exitSaveFailed"))
      }
    } catch {
      toast.error(t("offboarding.toast.exitSaveFailed"))
    } finally {
      setSubmittingExit(false)
    }
  }

  useEffect(() => {
    if (process.exitInterview) {
      setExitResponses(process.exitInterview.responses || {})
      setExitRating(process.exitInterview.rating?.toString() ?? "")
    }
  }, [process.exitInterview])

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-lg">
            {process.employee?.firstName || t("offboarding.unknown")} {process.employee?.lastName || t("offboarding.employee")}
          </h3>
          <p className="text-sm text-muted-foreground">
            {process.employee?.email || t("offboarding.noEmail")}
            {process.employee?.department && ` · ${process.employee.department.name}`}
          </p>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("offboarding.lastWorkingDay")} <span className="font-medium text-foreground">{process.lastWorkingDate ? fmtDate(process.lastWorkingDate) : "N/A"}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={`border text-xs ${STATUS_COLORS[process.status ?? ""] ?? "bg-muted text-muted-foreground"}`}>
            {t(`common.status.${process.status.toLowerCase()}`)}
          </Badge>
          {isHrAdmin && process.status === "IN_PROGRESS" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onStatusChange(process.id, "COMPLETED")}
            >
              {t("offboarding.markComplete")}
            </Button>
          )}
        </div>
      </div>

      {/* Progress */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t("offboarding.checklistProgress")}</span>
          <span className="font-medium">{t("offboarding.tasksCount", { completed: completedCount, total: totalCount })}</span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${progressPct}%` }} />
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
                className="flex w-full items-center gap-3 p-2.5 rounded-lg border border-border hover:bg-muted/40 transition-colors text-left"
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

      {/* Exit interview */}
      <div className="border border-border/80 bg-card text-card-foreground shadow-sm rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">{t("offboarding.exitInterview")}</span>
          </div>
          {canEditExitInterview && (
            <Button size="sm" variant="outline" onClick={() => setExitOpen(true)}>
              {process.exitInterview ? t("offboarding.edit") : t("offboarding.conduct")}
            </Button>
          )}
        </div>
        {process.exitInterview ? (
          <div className="text-sm text-muted-foreground space-y-1">
            {process.exitInterview.rating && (
              <p>{t("offboarding.overallRating")} <span className="font-medium text-foreground">{process.exitInterview.rating}/5</span></p>
            )}
            {process.exitInterview.conductedAt && (
              <p>{t("offboarding.conducted")} {fmtDate(process.exitInterview.conductedAt)}</p>
            )}
            <p>{t("offboarding.responsesRecorded", { count: Object.keys(process.exitInterview.responses ?? {}).length })}</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("offboarding.notConducted")}</p>
        )}
      </div>

      {/* Exit interview sheet */}
      <Sheet open={exitOpen} onOpenChange={setExitOpen}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("offboarding.exitSheetTitle")}</SheetTitle>
            <SheetDescription>{t("offboarding.exitSheetDesc")}</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleExitSubmit} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {EXIT_QUESTIONS_EN.map((q, i) => (
                <div key={q} className="space-y-1.5">
                  <Label className="text-sm">{t(`offboarding.exitQuestions.${EXIT_QUESTION_KEYS[i]}`)}</Label>
                  <Textarea
                    rows={2}
                    value={exitResponses[q] ?? ""}
                    onChange={(e) => setExitResponses((prev) => ({ ...prev, [q]: e.target.value }))}
                    placeholder={t("offboarding.responsePlaceholder")}
                  />
                </div>
              ))}
              <div className="space-y-1.5">
                <Label>{t("offboarding.overallRatingLabel")}</Label>
                <Select value={exitRating} onValueChange={setExitRating}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("offboarding.selectRating")} />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5].map((v) => (
                      <SelectItem key={v} value={String(v)}>{v} – {t(RATING_LABEL_KEYS[v - 1])}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setExitOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" className="flex-1" disabled={submittingExit}>
                {submittingExit ? t("offboarding.saving") : t("offboarding.saveInterview")}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

function OffboardingContent() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const isHrAdmin = hasPermission("offboarding:process")
  const isManager = hasPermission("employees:view_details") && !isHrAdmin

  const [processes, setProcesses] = useState<OffboardingProcess[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [employees, setEmployees] = useState<{ id: string; firstName: string; lastName: string }[]>([])

  // Initiate offboarding sheet (right-side panel)
  const [newOpen, setNewOpen] = useState(false)
  const [form, setForm] = useState({ userId: "", reason: "", lastWorkingDate: "", notes: "" })
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const r = await apiClient.listOffboardingProcesses()
      if (r.success) setProcesses(Array.isArray(r.data) ? r.data as OffboardingProcess[] : [])
      else toast.error(r.message || t("offboarding.toast.loadFailed"))
    } catch {
      toast.error(t("offboarding.toast.loadFailed"))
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
    const validation = validateForm(offboardingSchema, form)
    if (!validation.success) {
      toast.error(validation.firstError)
      return
    }
    setSubmitting(true)
    try {
      const r = await apiClient.initiateOffboarding({ ...form, notes: form.notes || undefined })
      if (r.success) {
        toast.success(t("offboarding.toast.initiated"))
        setNewOpen(false)
        setForm({ userId: "", reason: "", lastWorkingDate: "", notes: "" })
        await load()
        setSelectedId((r.data as any).id)
      } else {
        toast.error(r.message || t("offboarding.toast.initiateFailed"))
      }
    } catch {
      toast.error(t("offboarding.toast.initiateFailed"))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleTaskToggle(taskId: string) {
    try {
      const r = await apiClient.toggleOffboardingTask(taskId)
      if (r.success) {
        setProcesses((prev) =>
          prev.map((p) => ({
            ...p,
            tasks: (p.tasks ?? []).map((t) =>
              t.id === taskId ? { ...t, completedAt: (r.data as any).completedAt } : t
            ),
          }))
        )
      }
    } catch {
      toast.error(t("offboarding.toast.taskFailed"))
    }
  }

  async function handleStatusChange(id: string, status: string) {
    try {
      const r = await apiClient.updateOffboardingStatus(id, status)
      if (r.success) {
        toast.success(t("offboarding.toast.statusUpdated"))
        await load()
      }
    } catch {
      toast.error(t("offboarding.toast.statusFailed"))
    }
  }

  async function handleExitInterviewSaved(id: string) {
    const r = await apiClient.getOffboardingProcess(id)
    if (r.success) {
      setProcesses((prev) => prev.map((p) => (p.id === id ? (r.data as OffboardingProcess) : p)))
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
            <UserX className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold">{t("offboarding.title")}</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isHrAdmin
              ? t("offboarding.subtitleHr")
              : isManager
                ? t("offboarding.subtitleManager")
                : t("offboarding.subtitleEmployee")}
          </p>
        </div>
        {isHrAdmin && (
          <Button onClick={() => setNewOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            {t("offboarding.initiate")}
          </Button>
        )}
      </div>

      {processes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
          <UserX className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">{t("offboarding.emptyTitle")}</p>
          {isHrAdmin ? (
            <p className="text-xs text-muted-foreground mt-1">{t("offboarding.emptyHr")}</p>
          ) : isManager ? (
            <p className="text-xs text-muted-foreground mt-1">{t("offboarding.emptyManager")}</p>
          ) : (
            <p className="text-xs text-muted-foreground mt-1">{t("offboarding.emptyEmployee")}</p>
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
                        {p.employee?.firstName || t("offboarding.unknown")} {p.employee?.lastName || t("offboarding.employee")}
                      </p>
                      <p className="text-xs text-muted-foreground">{reasonLabel(p.reason, t) || t("offboarding.noReason")}</p>
                      <p className="text-xs text-muted-foreground">{t("offboarding.lastDay")} {p.lastWorkingDate ? fmtDate(p.lastWorkingDate) : "N/A"}</p>
                    </div>
                    <Badge className={`border text-[10px] shrink-0 ${STATUS_COLORS[p.status ?? ""] ?? "bg-muted text-muted-foreground"}`}>
                      {(p.status ?? "UNKNOWN").replace(/_/g, " ")}
                    </Badge>
                  </div>
                  {total > 0 && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${Math.round((completed / total) * 100)}%` }} />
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
                    onExitInterviewSaved={handleExitInterviewSaved}
                    isHrAdmin={isHrAdmin}
                    canEditExitInterview={
                      isHrAdmin || (!!user?.id && user.id === selected.employee?.id)
                    }
                  />
                </CardContent>
              </Card>
            ) : (
              <div className="flex items-center justify-center h-48 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
                <div>
                  <ClipboardList className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">{t("offboarding.selectProcess")}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Initiate sheet — slides in from the right (same pattern as New Announcement) */}
      <Sheet
        open={newOpen}
        onOpenChange={(open) => {
          setNewOpen(open)
          if (!open) setForm({ userId: "", reason: "", lastWorkingDate: "", notes: "" })
        }}
      >
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("offboarding.initiateTitle")}</SheetTitle>
            <SheetDescription>{t("offboarding.initiateDesc")}</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreate} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="offboard-employee">
                  {t("offboarding.employeeLabel")} <span className="text-destructive">*</span>
                </Label>
                <Select value={form.userId} onValueChange={(v) => setForm((f) => ({ ...f, userId: v }))}>
                  <SelectTrigger id="offboard-employee">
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
                <Label htmlFor="offboard-reason">
                  {t("offboarding.reasonLabel")} <span className="text-destructive">*</span>
                </Label>
                <Select value={form.reason} onValueChange={(v) => setForm((f) => ({ ...f, reason: v }))}>
                  <SelectTrigger id="offboard-reason">
                    <SelectValue placeholder={t("offboarding.selectReason")} />
                  </SelectTrigger>
                  <SelectContent>
                    {REASONS.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {t(r.labelKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="offboard-last-day">
                  {t("offboarding.lastDayLabel")} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="offboard-last-day"
                  type="date"
                  value={form.lastWorkingDate}
                  onChange={(e) => setForm((f) => ({ ...f, lastWorkingDate: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="offboard-notes">{t("offboarding.notesOptional")}</Label>
                <Textarea
                  id="offboard-notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder={t("offboarding.notesPlaceholder")}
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
                disabled={submitting || !form.userId || !form.reason || !form.lastWorkingDate}
              >
                {submitting ? t("offboarding.initiating") : t("offboarding.initiateSubmit")}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}

export default function OffboardingPage() {
  return (
    <ProtectedRoute>
      <OffboardingContent />
    </ProtectedRoute>
  )
}
