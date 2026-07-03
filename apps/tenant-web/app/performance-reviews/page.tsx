"use client"

import { useCallback, useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { z } from "zod"
import { requiredText, optionalText, optionalLongText, validateForm, LIMITS } from "@/lib/validation/limits"

const completeReviewSchema = z.object({
  overallRating: z.number().min(1, "Rating must be at least 1").max(5, "Rating must be at most 5"),
  strengths: optionalLongText("Strengths", LIMITS.LONG),
  improvements: optionalLongText("Areas for improvement", LIMITS.LONG),
})

const goalSchema = z.object({
  userId: requiredText("Employee", LIMITS.SHORT),
  title: requiredText("Title", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
  target: optionalText("Key result / target", LIMITS.MEDIUM),
  dueDate: optionalText("Due date", LIMITS.TINY),
  cycleId: optionalText("Cycle", LIMITS.SHORT),
})

const ratingScaleSchema = z.object({
  name: requiredText("Scale name", LIMITS.NAME),
  levels: z.array(
    z.object({
      label: requiredText("Level label", LIMITS.SHORT),
      value: z.coerce.number().min(1, "Value must be at least 1").max(10, "Value must be at most 10"),
    })
  ).min(1, "At least one level is required"),
})

const reviewCycleSchema = z.object({
  name: requiredText("Name", LIMITS.NAME),
  startsAt: requiredText("Start date", LIMITS.TINY),
  endsAt: requiredText("End date", LIMITS.TINY),
  ratingScaleId: optionalText("Rating scale", LIMITS.SHORT),
})

const seedAssignmentsSchema = z.object({
  cycleId: requiredText("Cycle", LIMITS.SHORT),
  subjectUserId: requiredText("Subject", LIMITS.SHORT),
})

const addAssignmentSchema = z.object({
  cycleId: requiredText("Cycle", LIMITS.SHORT),
  subjectUserId: requiredText("Subject", LIMITS.SHORT),
  reviewerUserId: requiredText("Reviewer", LIMITS.SHORT),
  relationship: requiredText("Relationship", LIMITS.SHORT),
})

const nominatePeerSchema = z.object({
  cycleId: requiredText("Cycle", LIMITS.SHORT),
  reviewerUserId: requiredText("Colleague", LIMITS.SHORT),
})
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { useEmployees } from "@/lib/hooks/use-employees"
import { CheckCircle2, Clock, ClipboardList, Loader2, Plus, Star, Trash2, Users, Target, Pencil } from "lucide-react"
import { toast } from "sonner"

function cycleStatusBadge(status: string) {
  if (status === "ACTIVE") return <Badge className="bg-emerald-500/15 text-emerald-700 border-emerald-300/40 dark:text-emerald-300">{status}</Badge>
  if (status === "CLOSED") return <Badge variant="secondary">{status}</Badge>
  return <Badge variant="outline">{status}</Badge>
}

function relationshipLabel(rel: string) {
  return rel.replace(/_/g, " ")
}

function CompleteReviewDialog({
  assignment,
  open,
  onClose,
  onDone,
}: {
  assignment: any
  open: boolean
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useTranslation()
  const [strengths, setStrengths] = useState("")
  const [improvements, setImprovements] = useState("")
  const [rating, setRating] = useState(3)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function reset() {
    setStrengths("")
    setImprovements("")
    setRating(3)
    setError(null)
  }

  function handleClose() {
    reset()
    onClose()
  }

  function handleSubmit() {
    const form = {
      overallRating: rating,
      strengths: strengths.trim() || undefined,
      improvements: improvements.trim() || undefined,
    }
    const check = validateForm(completeReviewSchema, form)
    if (!check.success) {
      setError(check.firstError ?? null)
      return
    }

    setBusy(true)
    setError(null)
    void apiClient
      .submitPerformanceReview(assignment.id, {
        strengths: strengths.trim() || undefined,
        improvements: improvements.trim() || undefined,
        overallRating: rating,
      })
      .then((r) => {
        if (r.success) {
          toast.success(t("performance_reviews.toast.review_submitted"))
          reset()
          onDone()
          onClose()
        } else {
          setError(r.message || t("performance_reviews.toast.failed_submit"))
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setBusy(false))
  }

  if (!assignment) return null

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) handleClose() }}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle>
            {t("performance_reviews.dialogs.complete_review_title")} — {assignment.subject?.firstName} {assignment.subject?.lastName}
          </SheetTitle>
          <SheetDescription>{t("performance_reviews.dialogs.submit_desc")}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{relationshipLabel(assignment.relationship)}</span>
            {assignment.cycle?.name && (
              <span>· {assignment.cycle.name}</span>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>{t("performance_reviews.dialogs.overall_rating")}</Label>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                    rating === n
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${rating >= n ? "fill-current" : ""}`} />
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="strengths">{t("performance_reviews.dialogs.strengths_label")}</Label>
            <Textarea
              id="strengths"
              placeholder={t("performance_reviews.dialogs.strengths_placeholder")}
              value={strengths}
              onChange={(e) => setStrengths(e.target.value)}
              rows={3}
              disabled={busy}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="improvements">{t("performance_reviews.dialogs.improvements_label")}</Label>
            <Textarea
              id="improvements"
              placeholder={t("performance_reviews.dialogs.improvements_placeholder")}
              value={improvements}
              onChange={(e) => setImprovements(e.target.value)}
              rows={3}
              disabled={busy}
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
            <Button type="button" variant="outline" className="flex-1" onClick={handleClose} disabled={busy}>
              {t("common.cancel")}
            </Button>
            <Button type="button" className="flex-1" onClick={handleSubmit} disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("performance_reviews.dialogs.submit_review")}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function GoalDialog({
  open,
  onClose,
  onDone,
  cycles,
  employees,
  currentUserId,
  isHr,
  editGoal,
}: {
  open: boolean
  onClose: () => void
  onDone: () => void
  cycles: any[]
  employees: any[]
  currentUserId?: string
  isHr: boolean
  editGoal?: any
}) {
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [target, setTarget] = useState("")
  const [dueDate, setDueDate] = useState("")
  const [cycleId, setCycleId] = useState("")
  const [userId, setUserId] = useState(currentUserId ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      if (editGoal) {
        setTitle(editGoal.title ?? "")
        setDescription(editGoal.description ?? "")
        setTarget(editGoal.target ?? "")
        setDueDate(editGoal.dueDate ? editGoal.dueDate.slice(0, 10) : "")
        setCycleId(editGoal.cycleId ?? "")
        setUserId(editGoal.userId ?? currentUserId ?? "")
      } else {
        setTitle("")
        setDescription("")
        setTarget("")
        setDueDate("")
        setCycleId("")
        setUserId(currentUserId ?? "")
        setError(null)
      }
    }
  }, [open, editGoal, currentUserId])

  function handleClose() {
    setError(null)
    onClose()
  }

  function handleSubmit() {
    const form = {
      userId,
      title,
      description: description.trim() || undefined,
      target: target.trim() || undefined,
      dueDate: dueDate || undefined,
      cycleId: cycleId || undefined,
    }
    const check = validateForm(goalSchema, form)
    if (!check.success) {
      setError(check.firstError ?? null)
      return
    }

    setBusy(true)
    setError(null)
    const promise = editGoal
      ? apiClient.updatePerformanceGoal(editGoal.id, {
          title: title.trim(),
          description: description.trim() || null,
          target: target.trim() || null,
          dueDate: dueDate || null,
        })
      : apiClient.createPerformanceGoal({
          userId,
          title: title.trim(),
          ...(description.trim() && { description: description.trim() }),
          ...(target.trim() && { target: target.trim() }),
          ...(dueDate && { dueDate }),
          ...(cycleId && { cycleId }),
        })
    void promise
      .then((r) => {
        if (r.success) {
          onDone()
          onClose()
          toast.success(editGoal ? "Goal updated" : "Goal created")
        } else {
          setError(r.message || "Failed")
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setBusy(false))
  }

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) handleClose() }}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle>{editGoal ? "Edit goal" : "Add goal"}</SheetTitle>
          <SheetDescription>
            {editGoal ? "Update this performance goal." : "Create a new goal for an employee."}
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {isHr && !editGoal && (
            <div className="space-y-1.5">
              <Label htmlFor="goal-user">Employee <span className="text-destructive">*</span></Label>
              <select
                id="goal-user"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                disabled={busy}
              >
                <option value="">Select employee…</option>
                {employees.map((e: any) => (
                  <option key={e.id} value={e.id}>{e.firstName} {e.lastName}{e.id === currentUserId ? " (you)" : ""}</option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="goal-title">Title <span className="text-destructive">*</span></Label>
            <Input
              id="goal-title"
              placeholder="e.g. Complete React certification"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={busy}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goal-description">Description</Label>
            <Textarea
              id="goal-description"
              placeholder="What does success look like?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              disabled={busy}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goal-target">Key result / target</Label>
            <Input
              id="goal-target"
              placeholder="e.g. Score 90%+ on final exam"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              disabled={busy}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="goal-due-date">Due date</Label>
              <Input
                id="goal-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={busy}
              />
            </div>

            {!editGoal && (
              <div className="space-y-1.5">
                <Label htmlFor="goal-cycle">Cycle (optional)</Label>
                <select
                  id="goal-cycle"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={cycleId}
                  onChange={(e) => setCycleId(e.target.value)}
                  disabled={busy}
                >
                  <option value="">None</option>
                  {cycles.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
            <Button type="button" variant="outline" className="flex-1" onClick={handleClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="button" className="flex-1" onClick={handleSubmit} disabled={busy}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editGoal ? "Save changes" : "Create goal"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function CycleSummaryCard({ cycle, assignments }: { key?: React.Key; cycle: any; assignments: any[] }) {
  const cycleAssignments = assignments.filter((a) => a.cycleId === cycle.id || a.cycle?.id === cycle.id)
  const total = cycleAssignments.length
  const completed = cycleAssignments.filter(
    (a) => a.status === "SUBMITTED" || a.response?.submittedAt,
  ).length
  const pending = total - completed
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0

  const ratings = cycleAssignments
    .map((a) => a.response?.overallRating)
    .filter((r): r is number => typeof r === "number" && r > 0)
  const avgRating = ratings.length > 0
    ? (ratings.reduce((s, r) => s + r, 0) / ratings.length).toFixed(1)
    : null

  return (
    <Card className="border-emerald-200/60 bg-emerald-50/30 dark:border-emerald-800/40 dark:bg-emerald-950/20">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Users className="h-4 w-4 text-emerald-600" />
          Cycle summary — {cycle.name}
          {cycleStatusBadge(cycle.status)}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div>
            <p className="text-xl font-bold">{total}</p>
            <p className="text-xs text-muted-foreground">Total assignments</p>
          </div>
          <div>
            <p className="text-xl font-bold text-emerald-600">{completed}</p>
            <p className="text-xs text-muted-foreground">Completed</p>
          </div>
          <div>
            <p className="text-xl font-bold text-amber-500">{pending}</p>
            <p className="text-xs text-muted-foreground">Pending</p>
          </div>
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Completion</span>
            <span className="font-medium text-foreground">{pct}%</span>
          </div>
          <Progress value={pct} className="h-2" />
        </div>
        {avgRating && (
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>Average rating: <span className="font-medium text-foreground">{avgRating}/5</span></span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function PeerNominationSection({
  employees,
  currentUserId,
  cycles,
}: {
  employees: any[]
  currentUserId?: string
  cycles: any[]
}) {
  const [selectedPeer, setSelectedPeer] = useState("")
  const [selectedCycle, setSelectedCycle] = useState("")
  const [loading, setLoading] = useState(false)

  const peers = employees.filter((e: any) => e.id !== currentUserId)
  const activeCycles = cycles.filter((c: any) => c.status === "ACTIVE")

  function handleNominate() {
    const form = {
      cycleId: selectedCycle,
      reviewerUserId: selectedPeer,
    }
    const check = validateForm(nominatePeerSchema, form)
    if (!check.success) {
      toast.error(check.firstError)
      return
    }

    setLoading(true)
    void apiClient
      .nominatePeer({ cycleId: selectedCycle, reviewerUserId: selectedPeer })
      .then((r) => {
        if (r.success) {
          toast.success("Peer nomination submitted — HR will confirm the assignment.")
          setSelectedPeer("")
        } else {
          toast.error(r.message || "Failed to nominate peer")
        }
      })
      .catch(() => toast.error("Failed to nominate peer"))
      .finally(() => setLoading(false))
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Request peer review</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Nominate a colleague to review your performance. HR will confirm the assignment.
        </p>
        {activeCycles.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active review cycles at the moment.</p>
        ) : (
          <div className="space-y-2">
            <select
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              value={selectedCycle}
              onChange={(e) => setSelectedCycle(e.target.value)}
            >
              <option value="">Select cycle…</option>
              {activeCycles.map((c: any) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                className="flex h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm"
                value={selectedPeer}
                onChange={(e) => setSelectedPeer(e.target.value)}
              >
                <option value="">Select a colleague…</option>
                {peers.map((e: any) => (
                  <option key={e.id} value={e.id}>
                    {e.firstName} {e.lastName}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                disabled={loading}
                onClick={handleNominate}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send request"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function PerformanceContent() {
  const user = useUser()
  const hasPermission = useHasPermission()
  const isHr = hasPermission("employees:edit")
  const isManager = hasPermission("team:view")
  const isEmployeeOrManager = !isHr

  const [assignments, setAssignments] = useState<any[]>([])
  const [cycles, setCycles] = useState<any[]>([])
  const [goals, setGoals] = useState<any[]>([])
  const [scales, setScales] = useState<any[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const { data: employees = [] } = useEmployees({ limit: 300 })

  const [selectedAssignment, setSelectedAssignment] = useState<any>(null)
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)
  const [goalDialogOpen, setGoalDialogOpen] = useState(false)
  const [editingGoal, setEditingGoal] = useState<any>(null)
  const [goalCycleFilter, setGoalCycleFilter] = useState("")
  const [goalUserFilter, setGoalUserFilter] = useState("")

  const load = useCallback(() => {
    void apiClient.listPerformanceCycles().then((r) => {
      if (r.success && r.data) setCycles(r.data as any[])
    })
    void apiClient.listMyReviewAssignments().then((r) => {
      if (r.success && r.data) setAssignments(r.data as any[])
      else setMsg(r.message || "Could not load reviews")
    })
    void apiClient.listPerformanceGoals().then((r) => {
      if (r.success && r.data) setGoals(r.data as any[])
    })
    if (isHr) {
      void apiClient.listPerformanceRatingScales().then((r) => {
        if (r.success && r.data) setScales(r.data as any[])
      })
    }
  }, [isHr])

  useEffect(() => {
    load()
  }, [load])

  const pendingAssignments = assignments.filter((a) => a.status === "PENDING" && !a.response?.submittedAt)
  const completedAssignments = assignments.filter((a) => a.status === "SUBMITTED" || a.response?.submittedAt)

  const [scaleName, setScaleName] = useState("")
  const [scaleLevels, setScaleLevels] = useState<{ label: string; value: number }[]>([
    { label: "Below expectations", value: 1 },
    { label: "Meets expectations", value: 3 },
    { label: "Exceeds", value: 5 },
  ])
  const [cycleName, setCycleName] = useState("")
  const [cycleStart, setCycleStart] = useState("")
  const [cycleEnd, setCycleEnd] = useState("")
  const [cycleScaleId, setCycleScaleId] = useState("")
  const [seedCycle, setSeedCycle] = useState("")
  const [seedSubject, setSeedSubject] = useState("")
  const [cockpitCycle, setCockpitCycle] = useState("")
  const [cockpitRows, setCockpitRows] = useState<any[]>([])
  const [cockpitLoading, setCockpitLoading] = useState(false)
  const [addSubject, setAddSubject] = useState("")
  const [addReviewer, setAddReviewer] = useState("")
  const [addRelationship, setAddRelationship] = useState("PEER")
  const [summaryCycle, setSummaryCycle] = useState("")
  const [summarySubject, setSummarySubject] = useState("")
  const [summaryData, setSummaryData] = useState<any>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-primary" />
          Performance reviews
        </h1>
        {pendingAssignments.length > 0 ? (
          <p className="text-sm text-muted-foreground mt-0.5">
            You have{" "}
            <span className="font-medium text-foreground">{pendingAssignments.length}</span>{" "}
            pending review{pendingAssignments.length !== 1 ? "s" : ""} to complete.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground mt-0.5">
            Complete reviews, manage cycles, and view 360° feedback.
          </p>
        )}
      </div>
      {msg && <p className="text-destructive text-sm">{msg}</p>}

      {isHr && cycles.filter((c) => c.status === "ACTIVE").map((cycle) => (
        <CycleSummaryCard key={cycle.id} cycle={cycle} assignments={assignments} />
      ))}

      <Tabs defaultValue="reviews" className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="reviews" className="relative">
            My reviews
            {pendingAssignments.length > 0 && (
              <span className="ml-1.5 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                {pendingAssignments.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="360-summary">360 summary</TabsTrigger>
          <TabsTrigger value="goals">Goals</TabsTrigger>
          {isHr ? <TabsTrigger value="hr">HR &amp; cycles</TabsTrigger> : null}
          {isHr ? <TabsTrigger value="360-cockpit">360 matrix</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="reviews" className="mt-4 space-y-4">
          {/* Cycles overview */}
          {cycles.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Active review cycles</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-border">
                  {cycles.map((c) => (
                    <div key={c.id} className="flex items-center justify-between py-2.5 gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-medium">{c.name}</p>
                          {cycleStatusBadge(c.status)}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(c.startsAt).toLocaleDateString()} – {new Date(c.endsAt).toLocaleDateString()}
                        </p>
                      </div>
                      {isHr && c._count?.assignments != null && (
                        <div className="text-right flex-shrink-0">
                          <p className="text-sm font-semibold">{c._count.assignments}</p>
                          <p className="text-xs text-muted-foreground">assignments</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {!cycles.length && (
                  <p className="text-sm text-muted-foreground">No cycles yet.</p>
                )}
              </CardContent>
            </Card>
          )}

          {/* Pending assignments */}
          {isEmployeeOrManager && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-500" />
                  Pending reviews
                  {pendingAssignments.length > 0 && (
                    <Badge variant="destructive" className="text-xs">
                      {pendingAssignments.length}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {pendingAssignments.length === 0 ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    All reviews completed — great work!
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {pendingAssignments.map((a) => (
                      <div key={a.id} className="flex items-center justify-between py-3 gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">
                            {a.subject?.firstName} {a.subject?.lastName}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {relationshipLabel(a.relationship)}
                            {a.cycle?.name ? ` · ${a.cycle.name}` : ""}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedAssignment(a)
                            setReviewDialogOpen(true)
                          }}
                        >
                          Complete review
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* HR pending assignments inline */}
          {isHr && pendingAssignments.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-500" />
                  My pending reviews
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-border">
                  {pendingAssignments.map((a) => (
                    <div key={a.id} className="flex items-center justify-between py-3 gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">
                          {a.subject?.firstName} {a.subject?.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {relationshipLabel(a.relationship)}
                          {a.cycle?.name ? ` · ${a.cycle.name}` : ""}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedAssignment(a)
                          setReviewDialogOpen(true)
                        }}
                      >
                        Complete review
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Completed assignments */}
          {completedAssignments.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  Completed reviews
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-border">
                  {completedAssignments.map((a) => (
                    <div key={a.id} className="flex items-center gap-3 py-2.5">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">
                          {a.subject?.firstName} {a.subject?.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {relationshipLabel(a.relationship)}
                          {a.cycle?.name ? ` · ${a.cycle.name}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {a.response?.overallRating && (
                          <span className="flex items-center gap-0.5">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {a.response.overallRating}/5
                          </span>
                        )}
                        <Badge variant="secondary" className="text-[10px]">Submitted</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <PeerNominationSection employees={employees} currentUserId={user?.id} cycles={cycles} />
        </TabsContent>

        <TabsContent value="360-summary" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>360° roll-up</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={summaryCycle}
                  onChange={(e) => setSummaryCycle(e.target.value)}
                >
                  <option value="">Cycle</option>
                  {cycles.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {isHr || isManager ? (
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={summarySubject}
                    onChange={(e) => setSummarySubject(e.target.value)}
                  >
                    <option value="">{isHr ? "Subject employee" : "Team member (or leave empty for yourself)"}</option>
                    {(isHr
                      ? employees
                      : employees.filter(
                          (e: any) => e.id === user?.id || e.managerId === user?.id || e.manager?.id === user?.id,
                        )
                    ).map((e: any) => (
                      <option key={e.id} value={e.id}>
                        {e.firstName} {e.lastName}
                        {e.id === user?.id ? " (you)" : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm text-muted-foreground flex items-center">Your own review roll-up.</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  disabled={!summaryCycle || summaryLoading || (isHr && !summarySubject)}
                  onClick={() => {
                    let sid: string | undefined
                    if (isHr) sid = summarySubject
                    else if (isManager) sid = summarySubject || user?.id
                    else sid = user?.id
                    if (!summaryCycle || !sid) return
                    setSummaryLoading(true)
                    void apiClient
                      .getPerformanceSubjectSummary(summaryCycle, sid)
                      .then((r) => {
                        if (r.success) setSummaryData(r.data)
                        else setMsg(r.message || "Failed summary")
                      })
                      .finally(() => setSummaryLoading(false))
                  }}
                >
                  {summaryLoading ? "Loading…" : "Load summary"}
                </Button>
                <Button type="button" variant="ghost" size="sm" className="text-xs" onClick={() => setSummaryData(null)}>
                  Clear
                </Button>
              </div>
              {summaryData?.view === "hr" && (
                <div className="border rounded-md overflow-x-auto text-sm">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b bg-muted/40">
                        <th className="text-left p-2">Subject</th>
                        <th className="text-left p-2">Reviewer</th>
                        <th className="text-left p-2">Relationship</th>
                        <th className="text-left p-2">Status</th>
                        <th className="text-left p-2">Rating</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(summaryData.assignments ?? []).map((a: any) => (
                        <tr key={a.id} className="border-b border-border/60">
                          <td className="p-2">
                            {a.subject?.firstName} {a.subject?.lastName}
                          </td>
                          <td className="p-2">
                            {a.reviewer?.firstName} {a.reviewer?.lastName}
                          </td>
                          <td className="p-2">{a.relationship}</td>
                          <td className="p-2">{a.status}</td>
                          <td className="p-2">{a.response?.overallRating ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {summaryData?.view === "rollup" && summaryData.byRelationship && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {Object.entries(summaryData.byRelationship).map(([rel, row]: [string, any]) => (
                    <div key={rel} className="border rounded-lg p-3 space-y-1 text-sm">
                      <p className="font-semibold">{rel.replace(/_/g, " ")}</p>
                      <p className="text-muted-foreground">
                        Submitted {row.submitted} / {row.total}
                        {row.avgRating != null ? ` · Avg rating ${row.avgRating}` : ""}
                      </p>
                      {row.strengths && (
                        <p className="text-xs mt-2">
                          <span className="font-medium">Strengths:</span> {row.strengths}
                        </p>
                      )}
                      {row.improvements && (
                        <p className="text-xs">
                          <span className="font-medium">Development:</span> {row.improvements}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="goals" className="mt-4 space-y-4">
          {/* OKR summary strip */}
          {goals.length > 0 && (() => {
            const filtered = goals.filter((g) =>
              (!goalCycleFilter || g.cycleId === goalCycleFilter) &&
              (!goalUserFilter || g.userId === goalUserFilter)
            )
            const total = filtered.length
            const completed = filtered.filter((g) => g.status === "COMPLETED").length
            const inProgress = filtered.filter((g) => g.status === "IN_PROGRESS").length
            const notStarted = filtered.filter((g) => g.status === "NOT_STARTED").length
            const pct = total > 0 ? Math.round((completed / total) * 100) : 0
            return (
              <Card>
                <CardContent className="pt-4 pb-4">
                  <div className="flex flex-wrap items-center gap-6">
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4 text-primary" />
                      <span className="text-sm font-semibold">{total} goal{total !== 1 ? "s" : ""}</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span><span className="font-medium text-emerald-600">{completed}</span> completed</span>
                      <span><span className="font-medium text-blue-600">{inProgress}</span> in progress</span>
                      <span><span className="font-medium text-muted-foreground">{notStarted}</span> not started</span>
                    </div>
                    <div className="flex-1 min-w-[120px] space-y-1">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Overall progress</span>
                        <span className="font-medium text-foreground">{pct}%</span>
                      </div>
                      <Progress value={pct} className="h-2" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })()}

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-primary" />
                  {isHr ? "Team goals" : "My goals"}
                </CardTitle>
                <Button size="sm" onClick={() => { setEditingGoal(null); setGoalDialogOpen(true) }}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add goal
                </Button>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap gap-2 pt-2">
                <select
                  className="flex h-8 rounded-md border border-input bg-background px-2 text-xs"
                  value={goalCycleFilter}
                  onChange={(e) => setGoalCycleFilter(e.target.value)}
                >
                  <option value="">All cycles</option>
                  <option value="__none__">No cycle</option>
                  {cycles.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                {isHr && (
                  <select
                    className="flex h-8 rounded-md border border-input bg-background px-2 text-xs"
                    value={goalUserFilter}
                    onChange={(e) => setGoalUserFilter(e.target.value)}
                  >
                    <option value="">All employees</option>
                    {employees.map((e: any) => (
                      <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>
                    ))}
                  </select>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {(() => {
                const filtered = goals.filter((g) => {
                  if (goalCycleFilter === "__none__") return !g.cycleId
                  if (goalCycleFilter) return g.cycleId === goalCycleFilter
                  if (goalUserFilter) return g.userId === goalUserFilter
                  return true
                })
                if (!filtered.length) {
                  return (
                    <div className="flex flex-col items-center gap-2 py-8 text-center">
                      <Target className="h-8 w-8 text-muted-foreground/40" />
                      <p className="text-sm text-muted-foreground">No goals yet. Add your first OKR above.</p>
                    </div>
                  )
                }
                return (
                  <div className="space-y-3">
                    {filtered.map((g) => {
                      const statusConfig: Record<string, { label: string; className: string }> = {
                        NOT_STARTED: { label: "Not started", className: "bg-muted text-muted-foreground border-border/60" },
                        IN_PROGRESS: { label: "In progress", className: "bg-blue-500/10 text-blue-700 border-blue-300/40 dark:text-blue-300" },
                        COMPLETED: { label: "Completed", className: "bg-emerald-500/15 text-emerald-700 border-emerald-300/40 dark:text-emerald-300" },
                        CANCELLED: { label: "Cancelled", className: "bg-destructive/10 text-destructive border-destructive/30" },
                      }
                      const cfg = statusConfig[g.status] ?? statusConfig["NOT_STARTED"]
                      const isOverdue = g.dueDate && g.status !== "COMPLETED" && g.status !== "CANCELLED" && new Date(g.dueDate) < new Date()
                      const canEdit = isHr || g.userId === user?.id
                      return (
                        <div key={g.id} className="rounded-lg border border-border bg-card p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0 space-y-0.5">
                              <p className="text-sm font-semibold leading-snug">{g.title}</p>
                              {isHr && g.user && (
                                <p className="text-xs text-muted-foreground">{g.user.firstName} {g.user.lastName}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Badge className={`text-[11px] border ${cfg.className}`}>{cfg.label}</Badge>
                              {canEdit && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => { setEditingGoal(g); setGoalDialogOpen(true) }}
                                    className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded"
                                    aria-label="Edit goal"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void apiClient.deletePerformanceGoal(g.id).then((r) => {
                                        if (r.success) { toast.success("Goal deleted"); load() }
                                        else toast.error(r.message || "Failed to delete")
                                      })
                                    }}
                                    className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded"
                                    aria-label="Delete goal"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {g.description && (
                            <p className="text-xs text-muted-foreground leading-relaxed">{g.description}</p>
                          )}

                          {g.target && (
                            <div className="flex items-start gap-1.5 text-xs">
                              <CheckCircle2 className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
                              <span className="text-foreground">{g.target}</span>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            {g.cycle?.name && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {g.cycle.name}
                              </span>
                            )}
                            {g.dueDate && (
                              <span className={`flex items-center gap-1 ${isOverdue ? "text-destructive font-medium" : ""}`}>
                                {isOverdue ? "Overdue · " : "Due "}
                                {new Date(g.dueDate).toLocaleDateString()}
                              </span>
                            )}
                          </div>

                          {canEdit && (
                            <div className="pt-1 flex items-center gap-2">
                              <span className="text-xs text-muted-foreground shrink-0">Status:</span>
                              <select
                                className="flex h-7 rounded-md border border-input bg-background px-2 text-xs"
                                value={g.status}
                                onChange={(e) => {
                                  void apiClient.updatePerformanceGoal(g.id, { status: e.target.value }).then((r) => {
                                    if (r.success) { toast.success("Goal updated"); load() }
                                    else toast.error(r.message || "Failed to update goal")
                                  })
                                }}
                              >
                                <option value="NOT_STARTED">Not started</option>
                                <option value="IN_PROGRESS">In progress</option>
                                <option value="COMPLETED">Completed</option>
                                <option value="CANCELLED">Cancelled</option>
                              </select>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )
              })()}
            </CardContent>
          </Card>
        </TabsContent>

        {isHr ? (
          <TabsContent value="hr" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Rating scale</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1">
                  <Label className="text-xs font-medium text-muted-foreground">Scale name</Label>
                  <Input
                    placeholder="e.g. 3-point scale"
                    value={scaleName}
                    onChange={(e) => setScaleName(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">Levels</Label>
                  <div className="rounded-lg border border-border divide-y divide-border">
                    {scaleLevels.map((lvl, idx) => (
                      <div key={idx} className="flex items-center gap-2 px-3 py-2.5">
                        <Input
                          className="flex-1 h-8 text-sm"
                          placeholder="Label (e.g. Exceeds)"
                          value={lvl.label}
                          onChange={(e) =>
                            setScaleLevels((prev) =>
                              prev.map((l, i) => (i === idx ? { ...l, label: e.target.value } : l))
                            )
                          }
                        />
                        <Input
                          type="number"
                          min={1}
                          max={10}
                          className="w-20 h-8 text-sm text-center"
                          placeholder="Value"
                          value={lvl.value}
                          onChange={(e) =>
                            setScaleLevels((prev) =>
                              prev.map((l, i) =>
                                i === idx ? { ...l, value: Number(e.target.value) } : l
                              )
                            )
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setScaleLevels((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-muted-foreground hover:text-destructive transition-colors"
                          aria-label="Remove level"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5"
                    onClick={() =>
                      setScaleLevels((prev) => [
                        ...prev,
                        { label: "", value: prev.length + 1 },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add level
                  </Button>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const form = { name: scaleName, levels: scaleLevels }
                    const check = validateForm(ratingScaleSchema, form)
                    if (!check.success) {
                      toast.error(check.firstError)
                      return
                    }
                    void apiClient
                      .createPerformanceRatingScale({ name: scaleName.trim(), levels: scaleLevels })
                      .then((r) => {
                        if (r.success) {
                          setScaleName("")
                          setScaleLevels([
                            { label: "Below expectations", value: 1 },
                            { label: "Meets expectations", value: 3 },
                            { label: "Exceeds", value: 5 },
                          ])
                          toast.success("Rating scale saved")
                          load()
                        } else {
                          setMsg(r.message || "Failed to save scale")
                        }
                      })
                  }}
                >
                  Save scale
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Review cycle</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2">
                <Input placeholder="Name" value={cycleName} onChange={(e) => setCycleName(e.target.value)} />
                <Input
                  type="datetime-local"
                  value={cycleStart}
                  onChange={(e) => setCycleStart(e.target.value)}
                />
                <Input type="datetime-local" value={cycleEnd} onChange={(e) => setCycleEnd(e.target.value)} />
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={cycleScaleId}
                  onChange={(e) => setCycleScaleId(e.target.value)}
                >
                  <option value="">Optional rating scale</option>
                  {scales.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  className="sm:col-span-2"
                  onClick={() => {
                    const form = {
                      name: cycleName,
                      startsAt: cycleStart,
                      endsAt: cycleEnd,
                      ratingScaleId: cycleScaleId || undefined,
                    }
                    const check = validateForm(reviewCycleSchema, form)
                    if (!check.success) {
                      toast.error(check.firstError)
                      return
                    }
                    void apiClient
                      .createPerformanceCycle({
                        name: cycleName.trim(),
                        startsAt: new Date(cycleStart).toISOString(),
                        endsAt: new Date(cycleEnd).toISOString(),
                        status: "ACTIVE",
                        ratingScaleId: cycleScaleId || undefined,
                      })
                      .then(() => {
                        setCycleName("")
                        load()
                      })
                  }}
                >
                  Create cycle
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Assign goal to employee</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  Use the Goals tab to create and manage OKRs for any employee.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { setEditingGoal(null); setGoalDialogOpen(true) }}
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add goal for employee
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Seed default 360 assignments</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2">
                <p className="text-sm text-muted-foreground sm:col-span-2">
                  Creates self-review and manager review rows for a subject when a cycle is active.
                </p>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={seedCycle}
                  onChange={(e) => setSeedCycle(e.target.value)}
                >
                  <option value="">Cycle</option>
                  {cycles.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={seedSubject}
                  onChange={(e) => setSeedSubject(e.target.value)}
                >
                  <option value="">Subject</option>
                  {employees.map((e: any) => (
                    <option key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  className="sm:col-span-2"
                  onClick={() => {
                    const form = {
                      cycleId: seedCycle,
                      subjectUserId: seedSubject,
                    }
                    const check = validateForm(seedAssignmentsSchema, form)
                    if (!check.success) {
                      toast.error(check.firstError)
                      return
                    }
                    void apiClient.seedPerformanceAssignments(seedCycle, seedSubject).then(() => load())
                  }}
                >
                  Seed assignments
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}
        {isHr ? (
          <TabsContent value="360-cockpit" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>360 assignment matrix</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2 items-end">
                  <select
                    className="flex h-10 min-w-[200px] rounded-md border border-input bg-background px-3 text-sm"
                    value={cockpitCycle}
                    onChange={(e) => setCockpitCycle(e.target.value)}
                  >
                    <option value="">Select cycle</option>
                    {cycles.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!cockpitCycle || cockpitLoading}
                    onClick={() => {
                      if (!cockpitCycle) return
                      setCockpitLoading(true)
                      void apiClient
                        .listPerformanceCycleAssignments(cockpitCycle)
                        .then((r) => {
                          if (r.success) setCockpitRows((r.data as any[]) ?? [])
                          else setMsg(r.message || "Could not load matrix")
                        })
                        .finally(() => setCockpitLoading(false))
                    }}
                  >
                    {cockpitLoading ? "Loading…" : "Refresh matrix"}
                  </Button>
                </div>
                {!!cockpitRows.length && (
                  <div className="border rounded-md overflow-x-auto text-sm max-h-80 overflow-y-auto">
                    <table className="w-full">
                      <thead className="sticky top-0 bg-muted/90">
                        <tr className="border-b">
                          <th className="text-left p-2">Subject</th>
                          <th className="text-left p-2">Reviewer</th>
                          <th className="text-left p-2">Relationship</th>
                          <th className="text-left p-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cockpitRows.map((a: any) => (
                          <tr key={a.id} className="border-b border-border/50">
                            <td className="p-2">
                              {a.subject?.firstName} {a.subject?.lastName}
                            </td>
                            <td className="p-2">
                              {a.reviewer?.firstName} {a.reviewer?.lastName}
                            </td>
                            <td className="p-2">{a.relationship}</td>
                            <td className="p-2">{a.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Add peer or extra reviewer</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2">
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:col-span-2"
                  value={addSubject}
                  onChange={(e) => setAddSubject(e.target.value)}
                >
                  <option value="">Review subject (employee being rated)</option>
                  {employees.map((e: any) => (
                    <option key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </option>
                  ))}
                </select>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:col-span-2"
                  value={addReviewer}
                  onChange={(e) => setAddReviewer(e.target.value)}
                >
                  <option value="">Reviewer</option>
                  {employees.map((e: any) => (
                    <option key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </option>
                  ))}
                </select>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:col-span-2"
                  value={addRelationship}
                  onChange={(e) => setAddRelationship(e.target.value)}
                >
                  <option value="PEER">Peer</option>
                  <option value="DIRECT_REPORT">Direct report</option>
                  <option value="MANAGER">Manager</option>
                  <option value="SELF">Self</option>
                </select>
                <Button
                  type="button"
                  className="sm:col-span-2"
                  onClick={() => {
                    const form = {
                      cycleId: cockpitCycle,
                      subjectUserId: addSubject,
                      reviewerUserId: addReviewer,
                      relationship: addRelationship,
                    }
                    const check = validateForm(addAssignmentSchema, form)
                    if (!check.success) {
                      toast.error(check.firstError)
                      return
                    }
                    void apiClient
                      .createPerformanceAssignment({
                        cycleId: cockpitCycle,
                        subjectUserId: addSubject,
                        reviewerUserId: addReviewer,
                        relationship: addRelationship,
                      })
                      .then((r) => {
                        if (!r.success) {
                          setMsg(r.message || "Failed to add")
                          return
                        }
                        setAddReviewer("")
                        void apiClient.listPerformanceCycleAssignments(cockpitCycle).then((r2) => {
                          if (r2.success) setCockpitRows((r2.data as any[]) ?? [])
                        })
                        load()
                      })
                  }}
                >
                  Add assignment
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}
      </Tabs>

      <GoalDialog
        open={goalDialogOpen}
        onClose={() => { setGoalDialogOpen(false); setEditingGoal(null) }}
        onDone={load}
        cycles={cycles}
        employees={employees}
        currentUserId={user?.id}
        isHr={isHr}
        editGoal={editingGoal}
      />

      <CompleteReviewDialog
        assignment={selectedAssignment}
        open={reviewDialogOpen}
        onClose={() => {
          setReviewDialogOpen(false)
          setSelectedAssignment(null)
        }}
        onDone={load}
      />
    </div>
  )
}

export default function PerformanceReviewsPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <PerformanceContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
