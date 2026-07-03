"use client"

import { useMemo, useState } from "react"
import { useInterviews, useUpdateInterview, type Interview } from "@/lib/hooks/use-jobs"
import { useUser } from "@/lib/stores/auth-store"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { PageHeaderSkeleton, CardGridSkeleton } from "@/components/ui/skeletons"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { toast } from "sonner"
import {
  Calendar,
  Clock,
  MapPin,
  Video,
  Phone,
  Users,
  Star,
  Search,
  CalendarCheck,
  PencilLine,
  Plus,
  Trash2,
  CheckCircle2,
} from "lucide-react"
import Link from "next/link"
import { useTranslation } from "react-i18next"

// ── Types ─────────────────────────────────────────────────────────────────────

interface SkillRating {
  skill: string
  rating: number // 1–5
}

interface FeedbackDraft {
  feedback: string       // main remarks / observations
  suggestions: string   // improvement suggestions
  rating: number        // overall candidate rating 1–5
  skills: SkillRating[] // per-skill ratings
  markCompleted: boolean
  recommendation?: 'STRONG_HIRE' | 'HIRE' | 'NEUTRAL' | 'NO_HIRE' | 'STRONG_NO_HIRE'
}

// Serialised into the `notes` field as JSON so the backend stores it.
const SKILLS_KEY = "__skills__"

function serializeToNotes(draft: FeedbackDraft): { feedback: string; notes: string } {
  const skillsJson = JSON.stringify(draft.skills)
  const notesPayload = draft.suggestions
    ? `${draft.suggestions}\n${SKILLS_KEY}${skillsJson}`
    : `${SKILLS_KEY}${skillsJson}`
  return {
    feedback: draft.feedback,
    notes: notesPayload,
  }
}

function deserializeFromInterview(iv: Interview, t: any): Partial<FeedbackDraft> {
  let suggestions = ""
  let skills: SkillRating[] = iv.scorecard || []
  if (skills.length === 0 && iv.notes) {
    const idx = iv.notes.indexOf(SKILLS_KEY)
    if (idx !== -1) {
      suggestions = iv.notes.slice(0, idx).trim()
      try {
        skills = JSON.parse(iv.notes.slice(idx + SKILLS_KEY.length))
      } catch { /* ignore */ }
    } else {
      suggestions = iv.notes
    }
  } else if (iv.notes) {
    const idx = iv.notes.indexOf(SKILLS_KEY)
    suggestions = idx !== -1 ? iv.notes.slice(0, idx).trim() : iv.notes
  }
  return {
    feedback: iv.feedback ?? "",
    suggestions,
    rating: iv.rating ?? 0,
    skills: skills.length > 0 ? skills : getDefaultSkills(t).map((s) => ({ skill: s, rating: 0 })),
    markCompleted: false,
    recommendation: iv.recommendation,
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  } catch {
    return iso
  }
}

function getInterviewTypeIcon(type: Interview["type"]) {
  switch (type) {
    case "PHONE":   return <Phone className="h-4 w-4" />
    case "VIDEO":   return <Video className="h-4 w-4" />
    case "IN_PERSON": return <Users className="h-4 w-4" />
    default:        return <Calendar className="h-4 w-4" />
  }
}

function getStatusBadge(status: Interview["status"], t: any) {
  switch (status) {
    case "SCHEDULED":   return <Badge className="bg-blue-100 text-blue-800 border-blue-200">{t("jobs.detail.interview_status.SCHEDULED")}</Badge>
    case "IN_PROGRESS": return <Badge className="bg-amber-100 text-amber-900 border-amber-200">{t("jobs.detail.interview_status.IN_PROGRESS")}</Badge>
    case "COMPLETED":   return <Badge className="bg-green-100 text-green-800 border-green-200">{t("jobs.detail.interview_status.COMPLETED")}</Badge>
    case "CANCELLED":   return <Badge className="bg-gray-100 text-gray-700 border-gray-200">{t("jobs.detail.interview_status.CANCELLED")}</Badge>
    case "RESCHEDULED": return <Badge className="bg-violet-100 text-violet-800 border-violet-200">{t("jobs.detail.interview_status.RESCHEDULED")}</Badge>
    case "NO_SHOW":     return <Badge className="bg-red-100 text-red-800 border-red-200">{t("jobs.detail.interview_status.NO_SHOW")}</Badge>
    default:            return <Badge variant="outline">{(status as string).replace(/_/g, " ")}</Badge>
  }
}

function getTypeBadge(type: Interview["type"], t: any) {
  const labels: Record<Interview["type"], string> = {
    PHONE: t("jobs.form.type.phone", "Phone"),
    VIDEO: t("jobs.form.type.video", "Video"),
    IN_PERSON: t("jobs.form.type.in_person", "In Person"),
    TECHNICAL: t("jobs.form.type.technical", "Technical"),
    HR: t("jobs.form.type.hr", "HR"),
    FINAL: t("jobs.form.type.final", "Final"),
  }
  return (
    <Badge variant="outline" className="gap-1">
      {getInterviewTypeIcon(type)}
      {labels[type] ?? type}
    </Badge>
  )
}

function getStatusFilters(t: any) {
  return [
    { value: "all", label: t("my_interviews.page.status_filters.all") },
    { value: "SCHEDULED", label: t("my_interviews.page.status_filters.scheduled") },
    { value: "IN_PROGRESS", label: t("my_interviews.page.status_filters.in_progress") },
    { value: "RESCHEDULED", label: t("my_interviews.page.status_filters.rescheduled") },
    { value: "COMPLETED", label: t("my_interviews.page.status_filters.completed") },
    { value: "CANCELLED", label: t("my_interviews.page.status_filters.cancelled") },
    { value: "NO_SHOW", label: t("my_interviews.page.status_filters.no_show") },
  ]
}

function getDefaultSkills(t: any) {
  return [
    t("my_interviews.page.default_skills.communication"),
    t("my_interviews.page.default_skills.technical_knowledge"),
    t("my_interviews.page.default_skills.problem_solving"),
    t("my_interviews.page.default_skills.culture_fit"),
    t("my_interviews.page.default_skills.leadership"),
  ]
}

function getRecommendationOptions(t: any) {
  return [
    { value: "STRONG_HIRE", label: t("my_interviews.page.recommendation_options.strong_hire") },
    { value: "HIRE", label: t("my_interviews.page.recommendation_options.hire") },
    { value: "NEUTRAL", label: t("my_interviews.page.recommendation_options.neutral") },
    { value: "NO_HIRE", label: t("my_interviews.page.recommendation_options.no_hire") },
    { value: "STRONG_NO_HIRE", label: t("my_interviews.page.recommendation_options.strong_no_hire") },
  ]
}

function getRecommendationBadge(rec: Interview["recommendation"], t: any) {
  if (!rec) return null
  switch (rec) {
    case "STRONG_HIRE":
      return <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300">{t("jobs.detail.recommendation.STRONG_HIRE")}</Badge>
    case "HIRE":
      return <Badge className="bg-green-100 text-green-800 border-green-200 dark:bg-green-950/40 dark:text-green-300">{t("jobs.detail.recommendation.HIRE")}</Badge>
    case "NEUTRAL":
      return <Badge className="bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-300">{t("jobs.detail.recommendation.NEUTRAL")}</Badge>
    case "NO_HIRE":
      return <Badge className="bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300">{t("jobs.detail.recommendation.NO_HIRE")}</Badge>
    case "STRONG_NO_HIRE":
      return <Badge className="bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300">{t("jobs.detail.recommendation.STRONG_NO_HIRE")}</Badge>
    default:
      return <Badge variant="outline">{rec}</Badge>
  }
}

function getCardBorderColor(status: Interview["status"]) {
  switch (status) {
    case "SCHEDULED":
      return "border-blue-200 dark:border-blue-800/40 hover:border-blue-400 dark:hover:border-blue-600 bg-blue-50/5 dark:bg-blue-950/5"
    case "IN_PROGRESS":
      return "border-amber-200 dark:border-amber-800/40 hover:border-amber-400 dark:hover:border-amber-600 bg-amber-50/5 dark:bg-amber-950/5"
    case "RESCHEDULED":
      return "border-violet-200 dark:border-violet-800/40 hover:border-violet-400 dark:hover:border-violet-600 bg-violet-50/5 dark:bg-violet-950/5"
    case "COMPLETED":
      return "border-green-200 dark:border-green-800/40 hover:border-green-400 dark:hover:border-green-600 bg-green-50/5 dark:bg-green-950/5"
    case "CANCELLED":
      return "border-slate-200 dark:border-slate-800 opacity-60 bg-slate-50/5 dark:bg-slate-950/5"
    case "NO_SHOW":
      return "border-red-200 dark:border-red-800/40 hover:border-red-400 dark:hover:border-red-600 bg-red-50/5 dark:bg-red-950/5"
    default:
      return "border-border"
  }
}

// ── Star Picker ───────────────────────────────────────────────────────────────

function StarPicker({
  value,
  onChange,
  size = "md",
}: {
  value: number
  onChange: (v: number) => void
  size?: "sm" | "md"
}) {
  const [hovered, setHovered] = useState(0)
  const active = hovered || value
  const cls = size === "sm" ? "h-4 w-4" : "h-6 w-6"
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          onMouseEnter={() => setHovered(n)}
          onMouseLeave={() => setHovered(0)}
          className="transition-transform hover:scale-110"
          aria-label={`Rate ${n} out of 5`}
        >
          <Star
            className={`${cls} transition-colors ${
              n <= active
                ? "fill-amber-400 text-amber-400"
                : "fill-muted text-muted-foreground/40"
            }`}
          />
        </button>
      ))}
      {value > 0 && (
        <span className="ml-1.5 text-xs font-medium text-muted-foreground self-center">
          {value}/5
        </span>
      )}
    </div>
  )
}

// ── Feedback Dialog ───────────────────────────────────────────────────────────

function FeedbackDialog({
  interview,
  open,
  onClose,
  onSaved,
}: {
  interview: Interview
  open: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const updateMutation = useUpdateInterview()

  const [draft, setDraft] = useState<FeedbackDraft>(() => ({
    feedback: "",
    suggestions: "",
    rating: 0,
    skills: getDefaultSkills(t).map((s) => ({ skill: s, rating: 0 })),
    markCompleted: false,
    ...deserializeFromInterview(interview, t),
  }))

  const [newSkill, setNewSkill] = useState("")
  const [saving, setSaving] = useState(false)

  function setField<K extends keyof FeedbackDraft>(key: K, val: FeedbackDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: val }))
  }

  function setSkillRating(idx: number, rating: number) {
    setDraft((prev) => {
      const skills = [...prev.skills]
      skills[idx] = { ...skills[idx], rating }
      return { ...prev, skills }
    })
  }

  function addSkill() {
    const trimmed = newSkill.trim()
    if (!trimmed) return
    setDraft((prev) => ({
      ...prev,
      skills: [...prev.skills, { skill: trimmed, rating: 0 }],
    }))
    setNewSkill("")
  }

  function removeSkill(idx: number) {
    setDraft((prev) => ({
      ...prev,
      skills: prev.skills.filter((_, i) => i !== idx),
    }))
  }

  async function handleSave() {
    setSaving(true)
    try {
      const { feedback, notes } = serializeToNotes(draft)
      await updateMutation.mutateAsync({
        id: interview.id,
        data: {
          feedback,
          notes,
          rating: draft.rating || undefined,
          recommendation: draft.recommendation || undefined,
          scorecard: draft.skills,
          ...(draft.markCompleted ? { status: "COMPLETED" } : {}),
        },
      })
      toast.success(t("my_interviews.page.toast_feedback_saved", "Feedback saved successfully"))
      onSaved()
      onClose()
    } catch {
      toast.error(t("my_interviews.page.toast_feedback_failed", "Failed to save feedback"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PencilLine className="h-4 w-4 text-primary" />
            {t("my_interviews.page.feedback_dialog.title")}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {interview.application?.candidateName} ·{" "}
            {interview.job?.title}
          </p>
        </DialogHeader>

        <div className="space-y-5 py-2">

          {/* ── Overall Rating ── */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">{t("my_interviews.page.feedback_dialog.overall_rating")}</Label>
            <StarPicker
              value={draft.rating}
              onChange={(v) => setField("rating", v)}
            />
            <p className="text-xs text-muted-foreground">
              {t("my_interviews.page.feedback_dialog.rating_desc")}
            </p>
          </div>

          {/* ── Hiring Recommendation ── */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">{t("my_interviews.page.feedback_dialog.hiring_recommendation")}</Label>
            <Select
              value={draft.recommendation || ""}
              onValueChange={(v) => setField("recommendation", v as any)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t("my_interviews.page.feedback_dialog.select_recommendation")} />
              </SelectTrigger>
              <SelectContent>
                {getRecommendationOptions(t).map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {t("my_interviews.page.feedback_dialog.recommendation_desc")}
            </p>
          </div>

          {/* ── Skills Assessment ── */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">{t("my_interviews.page.feedback_dialog.skills_assessment")}</Label>
            <div className="rounded-lg border border-border divide-y divide-border">
              {draft.skills.map((sk, idx) => (
                <div key={idx} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="flex-1 text-sm">{sk.skill}</span>
                  <StarPicker
                    value={sk.rating}
                    onChange={(v) => setSkillRating(idx, v)}
                    size="sm"
                  />
                  <button
                    type="button"
                    onClick={() => removeSkill(idx)}
                    className="text-muted-foreground hover:text-destructive transition-colors ml-1"
                    aria-label={`Remove ${sk.skill}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add custom skill */}
            <div className="flex gap-2">
              <Input
                placeholder={t("my_interviews.page.feedback_dialog.add_custom_skill")}
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addSkill())}
                className="flex-1 h-8 text-sm"
              />
              <Button type="button" size="sm" variant="outline" onClick={addSkill} className="h-8 px-3">
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* ── Remarks / Feedback ── */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">{t("my_interviews.page.feedback_dialog.remarks_observations")}</Label>
            <Textarea
              rows={3}
              placeholder={t("my_interviews.page.feedback_dialog.remarks_placeholder")}
              value={draft.feedback}
              onChange={(e) => setField("feedback", e.target.value)}
            />
          </div>

          {/* ── Suggestions ── */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">{t("my_interviews.page.feedback_dialog.suggestions")}</Label>
            <Textarea
              rows={2}
              placeholder={t("my_interviews.page.feedback_dialog.suggestions_placeholder")}
              value={draft.suggestions}
              onChange={(e) => setField("suggestions", e.target.value)}
            />
          </div>

          {/* ── Mark Completed ── */}
          {interview.status !== "COMPLETED" && interview.status !== "CANCELLED" && (
            <label className="flex items-center gap-2.5 cursor-pointer select-none group">
              <div
                role="checkbox"
                aria-checked={draft.markCompleted}
                tabIndex={0}
                onClick={() => setField("markCompleted", !draft.markCompleted)}
                onKeyDown={(e) => e.key === " " && setField("markCompleted", !draft.markCompleted)}
                className={`h-4 w-4 rounded border transition-colors flex items-center justify-center
                  ${draft.markCompleted ? "bg-primary border-primary" : "border-border group-hover:border-primary/60"}`}
              >
                {draft.markCompleted && <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground" />}
              </div>
              <span className="text-sm">{t("my_interviews.page.feedback_dialog.mark_completed")}</span>
            </label>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>{t("common.cancel")}</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? t("my_interviews.page.feedback_dialog.saving") : t("my_interviews.page.feedback_dialog.save_feedback")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Skill Tags Display ────────────────────────────────────────────────────────

function SkillTags({ skills }: { skills: SkillRating[] }) {
  const rated = skills.filter((s) => s.rating > 0)
  if (rated.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {rated.map((s, i) => (
        <span
          key={i}
          className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-xs"
        >
          {s.skill}
          <span className="flex gap-0.5 ml-0.5">
            {[1,2,3,4,5].map((n) => (
              <Star
                key={n}
                className={`h-2.5 w-2.5 ${n <= s.rating ? "fill-amber-400 text-amber-400" : "fill-muted text-muted-foreground/30"}`}
              />
            ))}
          </span>
        </span>
      ))}
    </div>
  )
}

// ── Interview Card ────────────────────────────────────────────────────────────

function InterviewCard({
  interview,
  onFeedback,
}: {
  key?: React.Key
  interview: Interview
  onFeedback: (iv: Interview) => void
}) {
  const { t } = useTranslation()
  const isUpcoming =
    interview.status === "SCHEDULED" ||
    interview.status === "RESCHEDULED" ||
    interview.status === "IN_PROGRESS"

  const canGiveFeedback =
    interview.status !== "CANCELLED"

  // Parse skills from notes / scorecard
  let parsedSkills: SkillRating[] = interview.scorecard || []
  let suggestions = ""
  if (parsedSkills.length === 0 && interview.notes) {
    const idx = interview.notes.indexOf(SKILLS_KEY)
    if (idx !== -1) {
      suggestions = interview.notes.slice(0, idx).trim()
      try { parsedSkills = JSON.parse(interview.notes.slice(idx + SKILLS_KEY.length)) } catch { /* */ }
    } else {
      suggestions = interview.notes
    }
  } else if (interview.notes) {
    const idx = interview.notes.indexOf(SKILLS_KEY)
    suggestions = idx !== -1 ? interview.notes.slice(0, idx).trim() : interview.notes
  }

  return (
    <Card className={cn("transition-all duration-300 hover:shadow-md", getCardBorderColor(interview.status))}>
      <CardContent className="p-5">
        {/* Top row */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-base font-semibold">
                {interview.application?.candidateName ?? t("common.none")}
              </p>
              {getStatusBadge(interview.status, t)}
              {getTypeBadge(interview.type, t)}
              {interview.round && (
                <Badge variant="secondary" className="bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200">
                  {t("jobs.detail.round", { round: interview.round })}
                </Badge>
              )}
              {interview.recommendation && getRecommendationBadge(interview.recommendation, t)}
            </div>
            <p className="text-sm text-muted-foreground">{interview.application?.candidateEmail}</p>
            {interview.job && (
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{interview.job.title}</span>
                {interview.job.department && ` · ${interview.job.department}`}
              </p>
            )}
          </div>

          {/* Date / time */}
          <div className="flex shrink-0 flex-col items-start gap-1 text-sm sm:items-end">
            <div className="flex items-center gap-1.5 font-medium">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              {interview.scheduledDate ? fmtDate(interview.scheduledDate) : t("jobs.detail.no_deadline")}
            </div>
            {interview.scheduledTime && (
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                {interview.scheduledTime}
              </div>
            )}
          </div>
        </div>

        {/* Location / meeting link */}
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
          {interview.location && (
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {interview.location}
            </span>
          )}
          {interview.meetingLink && (
            <a
              href={interview.meetingLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-primary underline-offset-2 hover:underline"
            >
              {t("jobs.detail.join_meeting")}
            </a>
          )}
        </div>

        {/* Overall rating */}
        {(interview.rating ?? 0) > 0 && (
          <div className="mt-3 flex items-center gap-1.5 text-sm">
            <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">{t("jobs.detail.overall")}:</span>
            {[1,2,3,4,5].map((n) => (
              <Star
                key={n}
                className={`h-3.5 w-3.5 ${n <= (interview.rating ?? 0) ? "fill-amber-400 text-amber-400" : "fill-muted text-muted-foreground/30"}`}
              />
            ))}
            <span className="text-xs text-muted-foreground">{interview.rating}/5</span>
          </div>
        )}

        {/* Skill tags */}
        <SkillTags skills={parsedSkills} />

        {/* Feedback */}
        {interview.feedback && (
          <div className="mt-2 rounded-md bg-green-50 dark:bg-green-950/20 px-3 py-2 text-sm text-green-800 dark:text-green-300">
            <span className="font-medium">{t("jobs.detail.remarks")}: </span>
            {interview.feedback}
          </div>
        )}

        {/* Suggestions */}
        {suggestions && (
          <div className="mt-2 rounded-md bg-blue-50 dark:bg-blue-950/20 px-3 py-2 text-sm text-blue-800 dark:text-blue-300">
            <span className="font-medium">{t("jobs.detail.suggestions")}: </span>
            {suggestions}
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex items-center justify-between gap-2">
          {interview.job?.id && (
            <Link
              href={`/jobs/${interview.job.id}`}
              className="text-xs text-primary underline-offset-2 hover:underline"
            >
              {t("jobs.detail.view_job")}
            </Link>
          )}
          {canGiveFeedback && (
            <Button
              size="sm"
              variant={interview.feedback || (interview.rating ?? 0) > 0 ? "outline" : "default"}
              className="ml-auto h-8 text-xs gap-1.5"
              onClick={() => onFeedback(interview)}
            >
              <PencilLine className="h-3.5 w-3.5" />
              {interview.feedback || (interview.rating ?? 0) > 0 ? t("jobs.detail.edit_feedback") : t("jobs.detail.give_feedback")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

function MyInterviewsContent() {
  const { t } = useTranslation()
  const user = useUser()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [feedbackTarget, setFeedbackTarget] = useState<Interview | null>(null)

  const { data: interviews = [], isLoading, error, refetch } = useInterviews(
    user?.id ? { interviewerId: user.id } : undefined
  )

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return (interviews as Interview[]).filter((iv) => {
      const matchStatus = statusFilter === "all" || iv.status === statusFilter
      const matchSearch =
        !needle ||
        (iv.application?.candidateName ?? "").toLowerCase().includes(needle) ||
        (iv.application?.candidateEmail ?? "").toLowerCase().includes(needle) ||
        (iv.job?.title ?? "").toLowerCase().includes(needle)
      return matchStatus && matchSearch
    })
  }, [interviews, search, statusFilter])

  const upcoming = filtered.filter(
    (iv) => iv.status === "SCHEDULED" || iv.status === "RESCHEDULED" || iv.status === "IN_PROGRESS"
  )
  const past = filtered.filter(
    (iv) => iv.status === "COMPLETED" || iv.status === "CANCELLED" || iv.status === "NO_SHOW"
  )
  const other = filtered.filter((iv) => !upcoming.includes(iv) && !past.includes(iv))

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeaderSkeleton withAction={false} />
        <CardGridSkeleton count={4} className="grid gap-4 sm:grid-cols-2" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-destructive text-sm">{t("my_interviews.page.load_error")}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <CalendarCheck className="h-5 w-5 text-primary" />
          <h1 className="text-xl font-semibold">{t("my_interviews.page.title")}</h1>
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">
          {t("my_interviews.page.subtitle")}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("my_interviews.page.search_placeholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder={t("common.status")} />
          </SelectTrigger>
          <SelectContent>
            {getStatusFilters(t).map((s) => (
              <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Empty state */}
      {filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 border border-dashed border-border rounded-xl text-center">
          <CalendarCheck className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">
            {(interviews as Interview[]).length === 0
              ? t("my_interviews.page.no_assigned_interviews")
              : t("my_interviews.page.no_filtered_interviews")}
          </p>
        </div>
      )}

      {/* Upcoming */}
      {upcoming.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
            {t("my_interviews.page.upcoming", { count: upcoming.length })}
          </h2>
          {upcoming.map((iv) => (
            <InterviewCard key={iv.id} interview={iv} onFeedback={setFeedbackTarget} />
          ))}
        </section>
      )}

      {/* Other */}
      {other.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
            {t("my_interviews.page.other", { count: other.length })}
          </h2>
          {other.map((iv) => (
            <InterviewCard key={iv.id} interview={iv} onFeedback={setFeedbackTarget} />
          ))}
        </section>
      )}

      {/* Past */}
      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
            {t("my_interviews.page.past", { count: past.length })}
          </h2>
          {past.map((iv) => (
            <InterviewCard key={iv.id} interview={iv} onFeedback={setFeedbackTarget} />
          ))}
        </section>
      )}

      {/* Feedback Dialog */}
      {feedbackTarget && (
        <FeedbackDialog
          interview={feedbackTarget}
          open={!!feedbackTarget}
          onClose={() => setFeedbackTarget(null)}
          onSaved={() => { void refetch() }}
        />
      )}
    </div>
  )
}

export default function MyInterviewsPage() {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
      <MyInterviewsContent />
    </ProtectedRoute>
  )
}
