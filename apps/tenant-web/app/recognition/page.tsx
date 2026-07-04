"use client"

import { useState, useEffect, useCallback } from "react"
import { z } from "zod"
import { LIMITS, requiredText, validateForm } from "@/lib/validation/limits"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { toast } from "sonner"

const giveRecognitionSchema = z.object({
  toUserId: requiredText("Colleague", LIMITS.SHORT),
  badge: requiredText("Badge", LIMITS.SHORT),
  message: requiredText("Message", LIMITS.LONG).min(5, "Message must be at least 5 characters"),
})
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { PageHeaderSkeleton, StatCardsSkeleton, CardGridSkeleton } from "@/components/ui/skeletons"
import { Award, Plus, Trash2, Trophy, Users } from "lucide-react"
import { useTranslation } from "react-i18next"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"

// ── Badge catalogue ────────────────────────────────────────────────────────────

const BADGES: { value: string; label: string; emoji: string; color: string }[] = [
  { value: "INNOVATION",       label: "Innovation",        emoji: "💡", color: "bg-yellow-100 text-yellow-800 border-yellow-300" },
  { value: "TEAMWORK",         label: "Teamwork",          emoji: "🤝", color: "bg-blue-100 text-blue-800 border-blue-300" },
  { value: "LEADERSHIP",       label: "Leadership",        emoji: "🌟", color: "bg-purple-100 text-purple-800 border-purple-300" },
  { value: "EXCELLENCE",       label: "Excellence",        emoji: "🏆", color: "bg-amber-100 text-amber-800 border-amber-300" },
  { value: "MENTORSHIP",       label: "Mentorship",        emoji: "🎓", color: "bg-green-100 text-green-800 border-green-300" },
  { value: "CUSTOMER_FOCUS",   label: "Customer Focus",    emoji: "🎯", color: "bg-cyan-100 text-cyan-800 border-cyan-300" },
  { value: "PROBLEM_SOLVER",   label: "Problem Solver",    emoji: "🔧", color: "bg-orange-100 text-orange-800 border-orange-300" },
  { value: "RISING_STAR",      label: "Rising Star",       emoji: "⭐", color: "bg-pink-100 text-pink-800 border-pink-300" },
  { value: "ABOVE_AND_BEYOND", label: "Above & Beyond",    emoji: "🚀", color: "bg-indigo-100 text-indigo-800 border-indigo-300" },
  { value: "CULTURE_CHAMPION", label: "Culture Champion",  emoji: "❤️", color: "bg-rose-100 text-rose-800 border-rose-300" },
]

function getBadge(value: string) {
  return BADGES.find((b) => b.value === value) ?? { value, label: value, emoji: "🏅", color: "bg-muted text-muted-foreground border-border" }
}

function fmtRelative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" })
}

function initials(user: { firstName: string; lastName: string }) {
  return `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase()
}

// ── Recognition card ───────────────────────────────────────────────────────────

function RecognitionCard({
  item,
  canDelete,
  onDelete,
}: {
  key?: React.Key
  item: any
  canDelete: boolean
  onDelete: (id: string) => Promise<void> | void
}) {
  const { t } = useTranslation()
  const badge = getBadge(item.badge)

  return (
    <div className="flex gap-3 p-4 rounded-xl border border-border bg-card">
      <Avatar className="h-9 w-9 flex-shrink-0">
        <AvatarImage src={item.fromUser?.avatarUrl ?? undefined} />
        <AvatarFallback className="text-xs">{item.fromUser ? initials(item.fromUser) : "?"}</AvatarFallback>
      </Avatar>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 mb-1">
          <span className="text-sm font-medium">
            {item.fromUser?.firstName} {item.fromUser?.lastName}
          </span>
          <span className="text-xs text-muted-foreground">{t("recognition.recognised")}</span>
          <span className="text-sm font-medium">
            {item.toUser?.firstName} {item.toUser?.lastName}
          </span>
          <span className={`inline-flex items-center gap-1 text-xs border rounded-full px-2 py-0.5 font-medium ${badge.color}`}>
            {badge.emoji} {badge.label}
          </span>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">{item.message}</p>
        <p className="text-[11px] text-muted-foreground mt-1.5">{fmtRelative(item.createdAt)}</p>
      </div>

      {canDelete && (
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          className="flex-shrink-0 text-muted-foreground hover:text-destructive transition-colors p-1 rounded"
          aria-label="Remove recognition"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

function RecognitionContent() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const isHrAdmin = hasPermission("employees:edit")

  const [feed, setFeed] = useState<any[]>([])
  const [leaderboard, setLeaderboard] = useState<any[]>([])
  const [myRecognitions, setMyRecognitions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [employees, setEmployees] = useState<{ id: string; firstName: string; lastName: string }[]>([])

  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState({ toUserId: "", badge: "", message: "", isPublic: true })
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [feedRes, lbRes, myRes] = await Promise.all([
        apiClient.listRecognitionFeed({ limit: 30 }),
        apiClient.getRecognitionLeaderboard(),
        apiClient.getMyRecognitions(),
      ])
      if (feedRes.success) setFeed((feedRes.data as any)?.items ?? [])
      if (lbRes.success) setLeaderboard(Array.isArray(lbRes.data) ? lbRes.data : [])
      if (myRes.success) setMyRecognitions(Array.isArray(myRes.data) ? myRes.data : [])
    } catch {
      toast.error(t("recognition.toast.failed_load"))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    apiClient.getEmployees({ limit: 200 }).then((r) => {
      if (r.success && Array.isArray(r.data)) {
        setEmployees(
          (r.data as any[])
            .filter((e: any) => e.id !== user?.id)
            .map((e: any) => ({ id: e.id, firstName: e.firstName, lastName: e.lastName }))
        )
      }
    })
  }, [user?.id])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const check = validateForm(giveRecognitionSchema, form)
    if (!check.success) {
      toast.error(check.firstError)
      return
    }
    setSubmitting(true)
    try {
      const r = await apiClient.giveRecognition({
        toUserId: form.toUserId,
        badge: form.badge,
        message: form.message.trim(),
        isPublic: form.isPublic,
      })
      if (r.success) {
        toast.success(t("recognition.toast.sent"))
        setDialogOpen(false)
        setForm({ toUserId: "", badge: "", message: "", isPublic: true })
        void load()
      } else {
        toast.error(r.message || t("recognition.toast.failed_send"))
      }
    } catch {
      toast.error(t("recognition.toast.failed_send"))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: string) {
    try {
      const r = await apiClient.deleteRecognition(id)
      if (r.success) {
        toast.success(t("recognition.toast.removed"))
        setFeed((prev) => prev.filter((item) => item.id !== id))
        setMyRecognitions((prev) => prev.filter((item) => item.id !== id))
      } else {
        toast.error(r.message || t("recognition.toast.failed_remove"))
      }
    } catch {
      toast.error(t("recognition.toast.failed_remove"))
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeaderSkeleton />
        <StatCardsSkeleton count={3} />
        <CardGridSkeleton count={6} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold">{t("recognition.title")}</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("recognition.subtitle")}
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          {t("recognition.recognise_someone")}
        </Button>
      </div>

      <Tabs defaultValue="feed">
        <TabsList>
          <TabsTrigger value="feed" className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" /> {t("recognition.tabs.feed")}
          </TabsTrigger>
          <TabsTrigger value="mine" className="flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5" /> {t("recognition.tabs.my_badges")}
            {myRecognitions.length > 0 && (
              <span className="ml-1 text-[10px] bg-primary text-primary-foreground rounded-full px-1.5 py-0.5 leading-none">
                {myRecognitions.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="leaderboard" className="flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5" /> {t("recognition.tabs.leaderboard")}
          </TabsTrigger>
        </TabsList>

        {/* Feed tab */}
        <TabsContent value="feed" className="mt-4 space-y-3">
          {feed.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
              <Award className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">{t("recognition.no_recognitions")}</p>
              <p className="text-xs text-muted-foreground mt-1">{t("recognition.be_first")}</p>
            </div>
          ) : (
            feed.map((item) => (
              <RecognitionCard
                key={item.id}
                item={item}
                canDelete={isHrAdmin || item.fromUserId === user?.id}
                onDelete={handleDelete}
              />
            ))
          )}
        </TabsContent>

        {/* My badges tab */}
        <TabsContent value="mine" className="mt-4">
          {myRecognitions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
              <Award className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">{t("recognition.no_badges")}</p>
              <p className="text-xs text-muted-foreground mt-1">{t("recognition.keep_up")}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Badge summary strip */}
              <div className="flex flex-wrap gap-2 pb-4 border-b border-border">
                {Object.entries(
                  myRecognitions.reduce<Record<string, number>>((acc, r) => {
                    acc[r.badge] = (acc[r.badge] ?? 0) + 1
                    return acc
                  }, {})
                ).map(([badgeVal, count]) => {
                  const b = getBadge(badgeVal)
                  return (
                    <span key={badgeVal} className={`inline-flex items-center gap-1 text-xs border rounded-full px-2.5 py-1 font-medium ${b.color}`}>
                      {b.emoji} {b.label}
                      <span className="ml-0.5 bg-white/50 rounded-full w-4 h-4 flex items-center justify-center text-[10px]">{count}</span>
                    </span>
                  )
                })}
              </div>
              {myRecognitions.map((item) => (
                <RecognitionCard
                  key={item.id}
                  item={item}
                  canDelete={false}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Leaderboard tab */}
        <TabsContent value="leaderboard" className="mt-4">
          <p className="text-xs text-muted-foreground mb-4">{t("recognition.leaderboard_desc")}</p>
          {leaderboard.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
              <Trophy className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">{t("recognition.no_data")}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {leaderboard.map((entry: any, idx: number) => (
                <div key={entry.user?.id ?? idx} className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                    idx === 0 ? "bg-yellow-100 text-yellow-700" :
                    idx === 1 ? "bg-slate-100 text-slate-600" :
                    idx === 2 ? "bg-amber-100 text-amber-700" :
                    "bg-muted text-muted-foreground"
                  }`}>
                    {idx + 1}
                  </div>
                  <Avatar className="h-8 w-8 flex-shrink-0">
                    <AvatarImage src={entry.user?.avatarUrl ?? undefined} />
                    <AvatarFallback className="text-xs">{entry.user ? initials(entry.user) : "?"}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {entry.user?.firstName} {entry.user?.lastName}
                    </p>
                    {entry.user?.position && (
                      <p className="text-xs text-muted-foreground truncate">{entry.user.position.title}</p>
                    )}
                  </div>
                  <Badge variant="secondary" className="text-xs flex-shrink-0">
                    {t(entry.count === 1 ? "recognition.badge_count" : "recognition.badge_count_plural", { count: entry.count })}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Sheet open={dialogOpen} onOpenChange={setDialogOpen}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t("recognition.dialog.title")}</SheetTitle>
            <SheetDescription>{t("recognition.dialog.desc")}</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label>{t("recognition.dialog.colleague")}</Label>
              <Select value={form.toUserId} onValueChange={(v) => setForm((f) => ({ ...f, toUserId: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder={t("recognition.dialog.select_colleague")} />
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
              <Label>{t("recognition.dialog.badge")}</Label>
              <div className="grid grid-cols-2 gap-1.5">
                {BADGES.map((b) => (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, badge: b.value }))}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-all text-left ${
                      form.badge === b.value
                        ? `${b.color} ring-2 ring-offset-1 ring-current`
                        : "border-border hover:bg-muted/40"
                    }`}
                  >
                    <span className="text-base leading-none">{b.emoji}</span>
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>{t("recognition.dialog.message")}</Label>
              <Textarea
                rows={3}
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                placeholder={t("recognition.dialog.message_placeholder")}
                maxLength={500}
              />
              <p className="text-[11px] text-muted-foreground text-right">
                {form.message.length}/500
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="isPublic"
                type="checkbox"
                checked={form.isPublic}
                onChange={(e) => setForm((f) => ({ ...f, isPublic: e.target.checked }))}
                className="rounded border-border"
              />
              <Label htmlFor="isPublic" className="text-sm font-normal cursor-pointer">
                {t("recognition.dialog.post_publicly")}
              </Label>
            </div>

            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setDialogOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={submitting || !form.toUserId || !form.badge || form.message.trim().length < 5}
              >
                {submitting ? t("recognition.dialog.sending") : t("recognition.dialog.send")}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}

export default function RecognitionPage() {
  return (
    <ProtectedRoute>
      <RecognitionContent />
    </ProtectedRoute>
  )
}
