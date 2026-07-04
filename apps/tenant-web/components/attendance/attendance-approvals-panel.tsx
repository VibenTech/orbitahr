"use client"

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { CheckCircle, XCircle, RefreshCw, Shield } from "lucide-react"
import {
  usePendingApprovals,
  useApprovalStats,
  useApproveAttendance,
  useRejectAttendance,
} from "@/lib/hooks/use-approval"
import { useHasPermission } from "@/components/auth/permission-guard"
import Link from "next/link"

function formatTime(value?: string | null) {
  if (!value) return "—"
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
}

export function AttendanceApprovalsPanel() {
  const { t } = useTranslation("attendance")
  const hasPermission = useHasPermission()
  const canApprove = hasPermission(["attendance:approve_team", "attendance:approve_all"])
  const { data: pending = [], isLoading, refetch, isFetching } = usePendingApprovals()
  const { data: approvalStats } = useApprovalStats()
  const manualOtPending = approvalStats?.manualOvertimePending ?? 0
  const approveMutation = useApproveAttendance()
  const rejectMutation = useRejectAttendance()
  const [notesById, setNotesById] = useState<Record<string, string>>({})

  const handleApprove = (id: string) => {
    approveMutation.mutate({ attendanceId: id, notes: notesById[id] })
  }

  const handleReject = (id: string) => {
    rejectMutation.mutate({ attendanceId: id, notes: notesById[id] })
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>{t("approvals.title")}</CardTitle>
            <CardDescription>
              {t("approvals.desc")}{" "}
              {manualOtPending > 0
                ? manualOtPending === 1
                  ? t("approvals.manual_ot_one", { count: manualOtPending })
                  : t("approvals.manual_ot_many", { count: manualOtPending })
                : null}
              <Link href="/overtime-approval" className="text-primary underline-offset-4 hover:underline">
                {t("approvals.overtime_link")}
              </Link>
              .
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />
            {t("refresh")}
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">{t("loading_approvals")}</p>
          ) : pending.length === 0 ? (
            <div className="text-center py-8">
              <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">{t("approvals.no_pending")}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pending.map((record: {
                id: string
                date: string
                checkIn?: string
                checkOut?: string
                overtimeHours?: number
                isOvertime?: boolean
                status?: string
                user?: { firstName?: string; lastName?: string; email?: string }
              }) => (
                <div key={record.id} className="border rounded-lg p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">
                        {record.user?.firstName} {record.user?.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground">{record.user?.email}</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {new Date(record.date).toLocaleDateString()} · {t("approvals.in")}{" "}
                        {formatTime(record.checkIn)} · {t("approvals.out")}{" "}
                        {formatTime(record.checkOut)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {record.isOvertime && (
                        <Badge variant="secondary">
                          {t("approvals.ot_badge", { hours: (record.overtimeHours ?? 0).toFixed(2) })}
                        </Badge>
                      )}
                      {record.status === "LATE" && (
                        <Badge variant="outline">{t("approvals.late")}</Badge>
                      )}
                      <Badge className="bg-amber-100 text-amber-900">{t("approvals.pending")}</Badge>
                    </div>
                  </div>
                  {canApprove && (
                    <Textarea
                      placeholder={t("approvals.notes_placeholder")}
                      rows={2}
                      value={notesById[record.id] ?? ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [record.id]: e.target.value }))
                      }
                    />
                  )}
                  {canApprove && (
                    <div className="flex gap-2 justify-end">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={rejectMutation.isPending}
                        onClick={() => handleReject(record.id)}
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        {t("reject")}
                      </Button>
                      <Button
                        size="sm"
                        disabled={approveMutation.isPending}
                        onClick={() => handleApprove(record.id)}
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        {t("approve")}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
