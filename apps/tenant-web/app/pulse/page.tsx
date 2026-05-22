"use client"

import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Activity, BarChart3, Send, Sparkles } from "lucide-react"

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { useUser } from "@/lib/stores/auth-store"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { PageHeaderSkeleton, StatCardsSkeleton, TableSkeleton } from "@/components/ui/skeletons"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"

const DEFAULT_NPS_PROMPT =
  "How likely are you to recommend this organization as a place to work? (0 = not at all, 10 = extremely likely)"

function isHrRole(role: string | undefined) {
  return role === "ADMIN" || role === "HR"
}

function PulseContent() {
  const user = useUser()
  const hr = isHrRole(user?.role)
  const qc = useQueryClient()
  const [selectedScore, setSelectedScore] = useState<number | null>(null)
  const [comment, setComment] = useState("")

  const [newTitle, setNewTitle] = useState("Quarterly team pulse")
  const [newPrompt, setNewPrompt] = useState("")
  const [newCloses, setNewCloses] = useState("")

  const { data: currentRes, isLoading: loadingCurrent } = useQuery({
    queryKey: ["pulse-current"],
    queryFn: async () => {
      const r = await apiClient.getPulseCurrent()
      if (!r.success) throw new Error(r.message || "Failed to load pulse")
      return r.data
    },
  })

  const { data: statsRes, isLoading: loadingStats } = useQuery({
    queryKey: ["pulse-stats"],
    queryFn: async () => {
      const r = await apiClient.getPulseStats()
      if (!r.success) throw new Error(r.message || "Failed to load stats")
      return r.data
    },
    enabled: hr,
  })

  const survey = currentRes?.survey ?? null
  const already = currentRes?.alreadyResponded ?? false
  const promptText = survey?.prompt?.trim() || DEFAULT_NPS_PROMPT

  const respond = useMutation({
    mutationFn: async () => {
      if (selectedScore === null) throw new Error("Choose a score from 0–10")
      const r = await apiClient.submitPulseResponse({
        score: selectedScore,
        comment: comment.trim() || undefined,
        surveyId: survey?.id,
      })
      if (!r.success) throw new Error(r.message || "Could not submit")
      return r.data
    },
    onSuccess: () => {
      toast.success("Thanks — your response was recorded.")
      setSelectedScore(null)
      setComment("")
      void qc.invalidateQueries({ queryKey: ["pulse-current"] })
      void qc.invalidateQueries({ queryKey: ["pulse-stats"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const createSurvey = useMutation({
    mutationFn: async () => {
      const r = await apiClient.createPulseSurvey({
        title: newTitle.trim(),
        prompt: newPrompt.trim() || undefined,
        closesAt: newCloses ? new Date(newCloses).toISOString() : undefined,
      })
      if (!r.success) throw new Error(r.message || "Could not create survey")
      return r.data
    },
    onSuccess: () => {
      toast.success("New pulse survey is live.")
      void qc.invalidateQueries({ queryKey: ["pulse-current"] })
      void qc.invalidateQueries({ queryKey: ["pulse-stats"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const stats = statsRes
  const pct = useMemo(() => {
    if (!stats || !stats.total) return { pro: 0, pas: 0, det: 0 }
    return {
      pro: (stats.promoters / stats.total) * 100,
      pas: (stats.passives / stats.total) * 100,
      det: (stats.detractors / stats.total) * 100,
    }
  }, [stats])

  if (loadingCurrent) {
    return (
      <div className="space-y-6">
        <PageHeaderSkeleton />
        <StatCardsSkeleton count={3} />
        <Card>
          <CardContent className="p-0">
            <TableSkeleton rows={5} cols={3} />
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          Team pulse &amp; eNPS
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Quick org-wide check-in. eNPS aggregates scores; optional comments may be read by HR for context.
        </p>
      </div>

      {!survey && (
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4" /> No active survey
            </CardTitle>
            <CardDescription>
              {hr
                ? "Create a pulse below to start collecting scores."
                : "HR or Admin can launch a pulse. Check back later."}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {survey && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="text-lg">{survey.title}</CardTitle>
                <CardDescription className="mt-2 leading-relaxed">{promptText}</CardDescription>
              </div>
              {survey.closesAt && (
                <Badge variant="secondary">
                  Closes {new Date(survey.closesAt).toLocaleString()}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {already ? (
              <div className="rounded-lg border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
                You already responded to this pulse. Thank you!
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Your score (0–10)
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from({ length: 11 }, (_, i) => (
                      <Button
                        key={i}
                        type="button"
                        size="sm"
                        variant={selectedScore === i ? "default" : "outline"}
                        className="h-9 w-9 min-w-[2.25rem] p-0 font-semibold"
                        onClick={() => setSelectedScore(i)}
                      >
                        {i}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pulse-comment">Optional comment</Label>
                  <Textarea
                    id="pulse-comment"
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="What would make work better for you?"
                  />
                </div>
                <Button onClick={() => respond.mutate()} disabled={respond.isPending || selectedScore === null}>
                  <Send className="h-4 w-4 mr-2" />
                  Submit response
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {hr && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="h-4 w-4" /> Results (latest survey)
              </CardTitle>
              <CardDescription>Promoters 9–10, passives 7–8, detractors 0–6 · eNPS = % promoters − % detractors</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingStats ? (
                <TableSkeleton rows={4} cols={3} className="p-0" />
              ) : !stats?.survey ? (
                <p className="text-sm text-muted-foreground">No surveys yet.</p>
              ) : stats.total === 0 ? (
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium">{stats.survey.title}</span> — no responses yet.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-end gap-6">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">eNPS</p>
                      <p className={`text-4xl font-bold tabular-nums ${(stats.enps ?? 0) >= 0 ? "text-emerald-600" : "text-destructive"}`}>
                        {stats.enps ?? "—"}
                      </p>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      <p>
                        <span className="font-medium text-foreground">{stats.total}</span> responses
                      </p>
                      <p>
                        Promoters {stats.promoters} · Passives {stats.passives} · Detractors {stats.detractors}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-emerald-600 font-medium">Promoters</span>
                        <span>{stats.promoters}</span>
                      </div>
                      <Progress value={pct.pro} className="h-2 bg-muted" />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-amber-600 font-medium">Passives</span>
                        <span>{stats.passives}</span>
                      </div>
                      <Progress value={pct.pas} className="h-2 bg-muted" />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-destructive font-medium">Detractors</span>
                        <span>{stats.detractors}</span>
                      </div>
                      <Progress value={pct.det} className="h-2 bg-muted" />
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Launch a new pulse</CardTitle>
              <CardDescription>
                This closes the previous active survey for new responses (existing responses are kept).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="pulse-title">Title</Label>
                <Input id="pulse-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pulse-prompt">Custom question (optional)</Label>
                <Textarea
                  id="pulse-prompt"
                  rows={2}
                  value={newPrompt}
                  onChange={(e) => setNewPrompt(e.target.value)}
                  placeholder={DEFAULT_NPS_PROMPT}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pulse-close">Optional close date</Label>
                <Input
                  id="pulse-close"
                  type="datetime-local"
                  value={newCloses}
                  onChange={(e) => setNewCloses(e.target.value)}
                />
              </div>
              <Button onClick={() => createSurvey.mutate()} disabled={createSurvey.isPending || !newTitle.trim()}>
                {createSurvey.isPending ? "Creating…" : "Start new pulse"}
              </Button>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

export default function PulsePage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <PulseContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
