"use client"

import { useEffect, useState } from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"

function PerformanceContent() {
  const [assignments, setAssignments] = useState<any[]>([])
  const [cycles, setCycles] = useState<any[]>([])
  const [msg, setMsg] = useState<string | null>(null)

  const load = () => {
    void apiClient.listPerformanceCycles().then((r) => {
      if (r.success && r.data) setCycles(r.data)
    })
    void apiClient.listMyReviewAssignments().then((r) => {
      if (r.success && r.data) setAssignments(r.data)
      else setMsg(r.message || "Could not load reviews")
    })
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <h1 className="text-2xl font-semibold">Performance reviews</h1>
      {msg && <p className="text-destructive text-sm">{msg}</p>}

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
              </li>
            ))}
            {!cycles.length && <li className="text-muted-foreground">No cycles yet.</li>}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My review assignments</CardTitle>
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
    </div>
  )
}

function ReviewForm({ assignmentId, onDone }: { assignmentId: string; onDone: () => void }) {
  const [strengths, setStrengths] = useState("")
  const [improvements, setImprovements] = useState("")
  const [busy, setBusy] = useState(false)

  return (
    <div className="space-y-2">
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
            .submitPerformanceReview(assignmentId, { strengths, improvements, overallRating: 3 })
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
