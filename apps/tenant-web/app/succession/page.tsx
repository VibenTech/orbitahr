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
import { useTranslation } from "react-i18next"

function SuccessionContent() {
  const { t } = useTranslation()
  const user = useUser()
  const qc = useQueryClient()
  const isHr = user?.role === "HR" || user?.role === "ADMIN"
  const { data: employees = [] } = useEmployees({ limit: 400 })
  const [positions, setPositions] = useState<Array<{ id: string; title: string; department?: { name: string } | null }>>([])
  const [positionId, setPositionId] = useState("")
  const [userId, setUserId] = useState("")
  const [readiness, setReadiness] = useState("DEVELOPING")
  const [notes, setNotes] = useState("")

  const READINESS_LABEL: Record<string, string> = {
    READY_NOW: t("succession.readiness_levels.READY_NOW"),
    READY_WITHIN_1_YEAR: t("succession.readiness_levels.READY_WITHIN_1_YEAR"),
    READY_WITHIN_2_YEARS: t("succession.readiness_levels.READY_WITHIN_2_YEARS"),
    DEVELOPING: t("succession.readiness_levels.DEVELOPING"),
  }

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
      if (!r.success) throw new Error(r.message || t("succession.toast.failed_load"))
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
      if (!r.success) throw new Error(r.message || t("succession.toast.failed_add"))
      return r.data
    },
    onSuccess: () => {
      toast.success(t("succession.toast.added"))
      setNotes("")
      void qc.invalidateQueries({ queryKey: ["succession-candidates"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const r = await apiClient.deleteSuccessionCandidate(id)
      if (!r.success) throw new Error(r.message || t("succession.toast.failed_remove"))
    },
    onSuccess: () => {
      toast.success(t("succession.toast.removed"))
      void qc.invalidateQueries({ queryKey: ["succession-candidates"] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (!isHr) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-center text-muted-foreground">
        <p className="text-sm max-w-md">
          {t("succession.hr_only")}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          {t("succession.title")}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {t("succession.subtitle")}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("succession.add_candidate")}</CardTitle>
          <CardDescription>{t("succession.add_candidate_desc")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label>{t("succession.position")}</Label>
            <Select value={positionId} onValueChange={setPositionId}>
              <SelectTrigger>
                <SelectValue placeholder={t("succession.choose_position")} />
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
            <Label>{t("succession.employee")}</Label>
            <Select value={userId} onValueChange={setUserId}>
              <SelectTrigger>
                <SelectValue placeholder={t("succession.choose_employee")} />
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
            <Label>{t("succession.readiness")}</Label>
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
            <Label>{t("succession.notes")}</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("succession.optional_context")} />
          </div>
          <Button
            className="sm:col-span-2"
            disabled={!positionId || !userId || add.isPending}
            onClick={() => add.mutate()}
          >
            {t("succession.save_candidate")}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("succession.pipeline")}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <ListSkeleton rows={4} />
          ) : !data?.length ? (
            <p className="text-sm text-muted-foreground">{t("succession.no_candidates")}</p>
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
                  <Button variant="ghost" size="icon" onClick={() => remove.mutate(row.id)} title={t("succession.remove")}>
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
