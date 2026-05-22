"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Trash2, Users } from "lucide-react"
import { toast } from "sonner"

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { useUser } from "@/lib/stores/auth-store"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ListSkeleton } from "@/components/ui/skeletons"
import { Badge } from "@/components/ui/badge"
import { useEmployees } from "@/lib/hooks/use-employees"
import { useEffect, useState } from "react"

const READINESS_LABEL: Record<string, string> = {
  READY_NOW: "Ready now",
  READY_WITHIN_1_YEAR: "Within 1 year",
  READY_WITHIN_2_YEARS: "Within 2 years",
  DEVELOPING: "Developing",
}

function SuccessionContent() {
  const user = useUser()
  const qc = useQueryClient()
  const isHr = user?.role === "HR" || user?.role === "ADMIN"
  const { data: employees = [] } = useEmployees({ limit: 400 })
  const [positions, setPositions] = useState<Array<{ id: string; title: string; department?: { name: string } | null }>>([])
  const [positionId, setPositionId] = useState("")
  const [userId, setUserId] = useState("")
  const [readiness, setReadiness] = useState("DEVELOPING")
  const [notes, setNotes] = useState("")

  useEffect(() => {
    if (!isHr) return
    void apiClient.getPositions({ limit: 500, page: 1 }).then((r) => {
      if (r.success && Array.isArray(r.data)) setPositions(r.data as any[])
    })
  }, [isHr])

  const { data, isLoading } = useQuery({
    queryKey: ["succession-candidates"],
    queryFn: async () => {
      const r = await apiClient.listSuccessionCandidates()
      if (!r.success) throw new Error(r.message || "Failed to load")
      return (r.data ?? []) as any[]
    },
    enabled: isHr,
  })

  const add = useMutation({
    mutationFn: async () => {
      const r = await apiClient.createSuccessionCandidate({
        positionId,
        userId,
        readiness,
        notes: notes.trim() || undefined,
      })
      if (!r.success) throw new Error(r.message || "Failed to add")
      return r.data
    },
    onSuccess: () => {
      toast.success("Successor added")
      setNotes("")
      void qc.invalidateQueries({ queryKey: ["succession-candidates"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const r = await apiClient.deleteSuccessionCandidate(id)
      if (!r.success) throw new Error(r.message || "Failed")
    },
    onSuccess: () => {
      toast.success("Removed")
      void qc.invalidateQueries({ queryKey: ["succession-candidates"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (!isHr) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-center text-muted-foreground">
        <p className="text-sm max-w-md">
          Succession planning is available to Admin and HR only.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          Succession planning
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Track potential successors per position for leadership continuity.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add successor candidate</CardTitle>
          <CardDescription>Links an employee to a role they may grow into.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label>Position</Label>
            <Select value={positionId} onValueChange={setPositionId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose position" />
              </SelectTrigger>
              <SelectContent>
                {positions.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.title}
                    {p.department?.name ? ` · ${p.department.name}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Employee</Label>
            <Select value={userId} onValueChange={setUserId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose employee" />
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
          <div className="space-y-2">
            <Label>Readiness</Label>
            <Select value={readiness} onValueChange={setReadiness}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(READINESS_LABEL).map(([k, v]) => (
                  <SelectItem key={k} value={k}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Notes</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional context" />
          </div>
          <Button
            className="sm:col-span-2"
            disabled={!positionId || !userId || add.isPending}
            onClick={() => add.mutate()}
          >
            Save candidate
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pipeline</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <ListSkeleton rows={4} />
          ) : !data?.length ? (
            <p className="text-sm text-muted-foreground">No succession candidates yet.</p>
          ) : (
            <ul className="space-y-3">
              {data.map((row: any) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 border rounded-lg p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {row.user?.firstName} {row.user?.lastName}
                      <span className="text-muted-foreground font-normal">
                        {" "}
                        → {row.position?.title}
                        {row.position?.department?.name ? ` (${row.position.department.name})` : ""}
                      </span>
                    </p>
                    <Badge variant="secondary" className="mt-1">
                      {READINESS_LABEL[row.readiness] ?? row.readiness}
                    </Badge>
                    {row.notes && <p className="text-xs text-muted-foreground mt-1">{row.notes}</p>}
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => remove.mutate(row.id)} title="Remove">
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default function SuccessionPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <SuccessionContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
