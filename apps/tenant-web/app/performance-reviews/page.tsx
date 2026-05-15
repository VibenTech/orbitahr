"use client"

import { useCallback, useEffect, useState } from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useUser } from "@/lib/stores/auth-store"
import { useEmployees } from "@/lib/hooks/use-employees"

function PerformanceContent() {
  const user = useUser()
  const isHr = user?.role === "HR" || user?.role === "ADMIN"
  const [assignments, setAssignments] = useState<any[]>([])
  const [cycles, setCycles] = useState<any[]>([])
  const [goals, setGoals] = useState<any[]>([])
  const [scales, setScales] = useState<any[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const { data: employees = [] } = useEmployees({ limit: 300 })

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

  const [scaleName, setScaleName] = useState("")
  const [scaleLevelsJson, setScaleLevelsJson] = useState(
    '[{"label":"Below expectations","value":1},{"label":"Meets expectations","value":3},{"label":"Exceeds","value":5}]',
  )
  const [cycleName, setCycleName] = useState("")
  const [cycleStart, setCycleStart] = useState("")
  const [cycleEnd, setCycleEnd] = useState("")
  const [cycleScaleId, setCycleScaleId] = useState("")
  const [goalCycleId, setGoalCycleId] = useState("")
  const [goalUserId, setGoalUserId] = useState("")
  const [goalTitle, setGoalTitle] = useState("")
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
    <div className="container max-w-4xl py-8 space-y-6">
      <h1 className="text-2xl font-semibold">Performance reviews</h1>
      {msg && <p className="text-destructive text-sm">{msg}</p>}

      <Tabs defaultValue="reviews" className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="reviews">My reviews</TabsTrigger>
          <TabsTrigger value="360-summary">360 summary</TabsTrigger>
          <TabsTrigger value="goals">Goals</TabsTrigger>
          {isHr ? <TabsTrigger value="hr">HR &amp; cycles</TabsTrigger> : null}
          {isHr ? <TabsTrigger value="360-cockpit">360 matrix</TabsTrigger> : null}
        </TabsList>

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
                {isHr || user?.role === "MANAGER" ? (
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
                    else if (user?.role === "MANAGER") sid = summarySubject || user?.id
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

        <TabsContent value="reviews" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Active cycles</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="text-sm space-y-1">
                {cycles.map((c) => (
                  <li key={c.id}>
                    {c.name} — {c.status} ({new Date(c.startsAt).toLocaleDateString()} –{" "}
                    {new Date(c.endsAt).toLocaleDateString()})
                    {c._count?.assignments != null ? ` · ${c._count.assignments} assignments` : ""}
                  </li>
                ))}
                {!cycles.length && <li className="text-muted-foreground">No cycles yet.</li>}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>My review assignments (360° incl. manager &amp; self)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {assignments.map((a) => (
                <div key={a.id} className="border border-border rounded-md p-3 space-y-2">
                  <p className="text-sm font-medium">
                    {a.subject?.firstName} {a.subject?.lastName} · {a.relationship} · {a.status}
                  </p>
                  {a.response?.submittedAt ? (
                    <p className="text-xs text-muted-foreground">Submitted</p>
                  ) : (
                    <ReviewForm assignmentId={a.id} onDone={load} />
                  )}
                </div>
              ))}
              {!assignments.length && <p className="text-sm text-muted-foreground">No assignments.</p>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="goals" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>My goals</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="text-sm space-y-2">
                {goals.map((g) => (
                  <li key={g.id} className="border-b border-border/60 pb-2">
                    <span className="font-medium">{g.title}</span>
                    <span className="text-muted-foreground"> — {g.status}</span>
                    {g.cycle?.name ? (
                      <div className="text-xs text-muted-foreground">Cycle: {g.cycle.name}</div>
                    ) : null}
                  </li>
                ))}
                {!goals.length && <li className="text-muted-foreground">No goals.</li>}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        {isHr ? (
          <TabsContent value="hr" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Rating scale</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Input placeholder="Scale name" value={scaleName} onChange={(e) => setScaleName(e.target.value)} />
                <Textarea
                  rows={3}
                  className="font-mono text-xs"
                  value={scaleLevelsJson}
                  onChange={(e) => setScaleLevelsJson(e.target.value)}
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    let levels: unknown
                    try {
                      levels = JSON.parse(scaleLevelsJson)
                    } catch {
                      setMsg("Invalid JSON for levels")
                      return
                    }
                    void apiClient.createPerformanceRatingScale({ name: scaleName, levels }).then(() => {
                      setScaleName("")
                      load()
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
                    if (!cycleName.trim() || !cycleStart || !cycleEnd) return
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
                <CardTitle>Assign goal</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2">
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:col-span-2"
                  value={goalCycleId}
                  onChange={(e) => setGoalCycleId(e.target.value)}
                >
                  <option value="">Cycle</option>
                  {cycles.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:col-span-2"
                  value={goalUserId}
                  onChange={(e) => setGoalUserId(e.target.value)}
                >
                  <option value="">Employee</option>
                  {employees.map((e: any) => (
                    <option key={e.id} value={e.id}>
                      {e.firstName} {e.lastName}
                    </option>
                  ))}
                </select>
                <Input
                  placeholder="Goal title"
                  className="sm:col-span-2"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                />
                <Button
                  type="button"
                  className="sm:col-span-2"
                  disabled={!goalCycleId || !goalUserId || !goalTitle.trim()}
                  onClick={() => {
                    void apiClient
                      .createPerformanceGoal({
                        cycleId: goalCycleId,
                        userId: goalUserId,
                        title: goalTitle.trim(),
                      })
                      .then(() => {
                        setGoalTitle("")
                        load()
                      })
                  }}
                >
                  Create goal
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
                  disabled={!seedCycle || !seedSubject}
                  onClick={() => {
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
                  disabled={!cockpitCycle || !addSubject || !addReviewer}
                  onClick={() => {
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
    </div>
  )
}

function ReviewForm({ assignmentId, onDone }: { assignmentId: string; onDone: () => void }) {
  const [strengths, setStrengths] = useState("")
  const [improvements, setImprovements] = useState("")
  const [rating, setRating] = useState(3)
  const [busy, setBusy] = useState(false)

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">Overall rating</p>
      <div className="flex flex-wrap gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <Button
            key={n}
            type="button"
            size="sm"
            variant={rating === n ? "default" : "outline"}
            onClick={() => setRating(n)}
          >
            {n}
          </Button>
        ))}
      </div>
      <Textarea
        placeholder="Strengths"
        value={strengths}
        onChange={(e) => setStrengths(e.target.value)}
        rows={2}
      />
      <Textarea
        placeholder="Areas for improvement"
        value={improvements}
        onChange={(e) => setImprovements(e.target.value)}
        rows={2}
      />
      <Button
        size="sm"
        disabled={busy}
        onClick={() => {
          setBusy(true)
          void apiClient
            .submitPerformanceReview(assignmentId, {
              strengths,
              improvements,
              overallRating: rating,
            })
            .then(() => onDone())
            .finally(() => setBusy(false))
        }}
      >
        Submit
      </Button>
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
