"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Clock, CheckCircle2, XCircle, AlertTriangle } from "lucide-react"

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { useUser } from "@/lib/stores/auth-store"
import { apiClient, type AttendanceWithOvertime } from "@/lib/api"

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

// ── helpers ───────────────────────────────────────────────────────────────────

type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

function formatTime(iso: string | null): string {
  if (!iso) return "—"
  const d = new Date(iso)
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })
}

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase()
}

function StatusBadge({ status }: { status: ApprovalStatus }) {
  const map: Record<ApprovalStatus, { label: string; className: string }> = {
    PENDING:  { label: "Pending",  className: "bg-amber-100 text-amber-800 border-amber-200" },
    APPROVED: { label: "Approved", className: "bg-green-100 text-green-800 border-green-200" },
    REJECTED: { label: "Rejected", className: "bg-red-100 text-red-800 border-red-200" },
  }
  const { label, className } = map[status]
  return <Badge variant="outline" className={className}>{label}</Badge>
}

// ── Stat cards ────────────────────────────────────────────────────────────────

function StatCards() {
  const { data, isLoading } = useQuery({
    queryKey: ["overtime-stats"],
    queryFn: () => apiClient.getOvertimeStats(),
  })

  const stats = data?.data

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-8 w-12" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  const cards = [
    { label: "Pending",  value: stats?.pending  ?? 0, icon: AlertTriangle, color: "text-amber-600",  bg: "bg-amber-50" },
    { label: "Approved", value: stats?.approved ?? 0, icon: CheckCircle2,  color: "text-green-600", bg: "bg-green-50" },
    { label: "Rejected", value: stats?.rejected ?? 0, icon: XCircle,       color: "text-red-600",   bg: "bg-red-50"   },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {cards.map(({ label, value, icon: Icon, color, bg }) => (
        <Card key={label}>
          <CardContent className="p-5 flex items-center gap-4">
            <div className={`h-11 w-11 rounded-xl flex items-center justify-center flex-shrink-0 ${bg}`}>
              <Icon className={`h-5 w-5 ${color}`} />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className="text-2xl font-bold">{value}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// ── Reject dialog ─────────────────────────────────────────────────────────────

interface RejectDialogProps {
  record: AttendanceWithOvertime
  onConfirm: (id: string, notes: string) => void
  isPending: boolean
}

function RejectDialog({ record, onConfirm, isPending }: RejectDialogProps) {
  const [notes, setNotes] = useState("")
  const [open, setOpen] = useState(false)

  function handleConfirm() {
    onConfirm(record.id, notes)
    setOpen(false)
    setNotes("")
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800">
          Reject
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reject Overtime</AlertDialogTitle>
          <AlertDialogDescription>
            Reject overtime for{" "}
            <span className="font-medium text-foreground">
              {record.user.firstName} {record.user.lastName}
            </span>{" "}
            on {formatDate(record.date)}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="py-2">
          <Textarea
            placeholder="Reason for rejection (optional)…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => setNotes("")}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={isPending}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            Confirm Reject
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// ── Table row ────────────────────────────────────────────────────────────────

interface RowProps {
  record: AttendanceWithOvertime
  isApprover: boolean
  onApprove: (id: string) => void
  onReject: (id: string, notes: string) => void
  approving: boolean
  rejecting: boolean
}

function OvertimeRow({ record, isApprover, onApprove, onReject, approving, rejecting }: RowProps) {
  return (
    <tr className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
      <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">
        {formatDate(record.date)}
      </td>
      {isApprover && (
        <td className="px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Avatar className="h-7 w-7 flex-shrink-0">
              {record.user.avatarUrl && <AvatarImage src={record.user.avatarUrl} alt={`${record.user.firstName} ${record.user.lastName} avatar`} />}
              <AvatarFallback className="text-[11px]">
                {initials(record.user.firstName, record.user.lastName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">
                {record.user.firstName} {record.user.lastName}
              </p>
              {record.user.department && (
                <p className="text-xs text-muted-foreground truncate">{record.user.department.name}</p>
              )}
            </div>
          </div>
        </td>
      )}
      <td className="px-4 py-3 text-sm whitespace-nowrap">{formatTime(record.checkIn)}</td>
      <td className="px-4 py-3 text-sm whitespace-nowrap">{formatTime(record.checkOut)}</td>
      <td className="px-4 py-3 text-sm font-semibold whitespace-nowrap">
        {record.overtimeHours != null ? `${record.overtimeHours.toFixed(1)}h` : "—"}
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={record.approvalStatus} />
      </td>
      <td className="px-4 py-3">
        {isApprover && record.approvalStatus === "PENDING" ? (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              className="bg-green-600 hover:bg-green-700 text-white"
              onClick={() => onApprove(record.id)}
              disabled={approving || rejecting}
            >
              Approve
            </Button>
            <RejectDialog
              record={record}
              onConfirm={onReject}
              isPending={approving || rejecting}
            />
          </div>
        ) : (
          record.approvalNotes ? (
            <span className="text-xs text-muted-foreground max-w-[160px] truncate block" title={record.approvalNotes}>
              {record.approvalNotes}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          )
        )}
      </td>
    </tr>
  )
}

// ── Loading skeleton ──────────────────────────────────────────────────────────

function TableSkeleton({ cols }: { cols: number }) {
  return (
    <div className="space-y-2 p-4">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex gap-4">
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className="h-8 flex-1" />
          ))}
        </div>
      ))}
    </div>
  )
}

// ── Empty state ───────────────────────────────────────────────────────────────

function EmptyState({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
      <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center">
        <Clock className="h-7 w-7 text-muted-foreground" />
      </div>
      <p className="font-medium">No records found</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  )
}

// ── Main content ──────────────────────────────────────────────────────────────

function OvertimeApprovalContent() {
  const user = useUser()
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | "ALL">("PENDING")

  const isApprover = user?.role === "ADMIN" || user?.role === "HR" || user?.role === "MANAGER"

  const queryKey = ["overtime-records", isApprover ? statusFilter : "ALL"]

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () => {
      const status = isApprover && statusFilter !== "ALL" ? statusFilter : undefined
      return apiClient.getOvertimeRecords({ status })
    },
    enabled: !!user,
  })

  const records: AttendanceWithOvertime[] = (data?.data ?? []) as AttendanceWithOvertime[]

  const approveMut = useMutation({
    mutationFn: (id: string) => apiClient.approveOvertime(id),
    onSuccess: () => {
      toast.success("Overtime approved")
      void qc.invalidateQueries({ queryKey: ["overtime-records"] })
      void qc.invalidateQueries({ queryKey: ["overtime-stats"] })
    },
    onError: (err: Error) => toast.error(err.message ?? "Failed to approve"),
  })

  const rejectMut = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) => apiClient.rejectOvertime(id, notes),
    onSuccess: () => {
      toast.success("Overtime rejected")
      void qc.invalidateQueries({ queryKey: ["overtime-records"] })
      void qc.invalidateQueries({ queryKey: ["overtime-stats"] })
    },
    onError: (err: Error) => toast.error(err.message ?? "Failed to reject"),
  })

  const colCount = isApprover ? 7 : 6

  return (
    <div className="container max-w-6xl py-8 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Overtime Approval</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {isApprover
            ? "Review and manage overtime requests from your team."
            : "Your overtime records and approval status."}
        </p>
      </div>

      {/* Stat cards for approvers */}
      {isApprover && <StatCards />}

      {/* Filter tabs for approvers */}
      {isApprover && (
        <Tabs
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}
        >
          <TabsList>
            <TabsTrigger value="PENDING">Pending</TabsTrigger>
            <TabsTrigger value="APPROVED">Approved</TabsTrigger>
            <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            {isApprover
              ? `${statusFilter === "ALL" ? "All" : statusFilter.charAt(0) + statusFilter.slice(1).toLowerCase()} Records`
              : "My Overtime Records"}
          </CardTitle>
          <CardDescription>
            {isApprover
              ? "Click Approve or Reject on pending rows to process requests."
              : "Your submitted overtime entries and their current status."}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <TableSkeleton cols={colCount} />
          ) : records.length === 0 ? (
            <EmptyState label="No overtime records match the selected filter." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-border bg-muted/40">
                  <tr>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Date</th>
                    {isApprover && (
                      <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Employee</th>
                    )}
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Check-in</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Check-out</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Overtime</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Actions / Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <OvertimeRow
                      key={r.id}
                      record={r}
                      isApprover={isApprover}
                      onApprove={(id) => approveMut.mutate(id)}
                      onReject={(id, notes) => rejectMut.mutate({ id, notes })}
                      approving={approveMut.isPending}
                      rejecting={rejectMut.isPending}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function OvertimeApprovalPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <OvertimeApprovalContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
