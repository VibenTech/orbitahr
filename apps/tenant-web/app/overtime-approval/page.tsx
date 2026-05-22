"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Clock, CheckCircle2, XCircle, AlertTriangle, Loader2, Plus } from "lucide-react"
import { z } from "zod"
import { optionalLongText, requiredText, validateForm, LIMITS } from "@/lib/validation/limits"

const rejectOvertimeSchema = z.object({
  notes: optionalLongText("Reason", LIMITS.LONG),
})

const overtimeRequestSchema = z.object({
  workDate: z.string().min(1, "Work date is required"),
  overtimeHours: z.coerce.number().min(0.1, "Enter overtime hours").max(24, "Maximum 24 hours"),
  reason: requiredText("Reason", LIMITS.LONG),
  checkInTime: z.string().optional(),
  checkOutTime: z.string().optional(),
})

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { useUser } from "@/lib/stores/auth-store"
import { apiClient, type OvertimeRecord } from "@/lib/api"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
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

type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED"
type StatusFilter = ApprovalStatus | "ALL"

const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
]

function formatTime(iso: string | null): string {
  if (!iso) return "—"
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })
}

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase()
}

function StatusBadge({ status }: { status: ApprovalStatus }) {
  const map: Record<ApprovalStatus, { label: string; className: string }> = {
    PENDING: { label: "Pending", className: "bg-amber-100 text-amber-800 border-amber-200" },
    APPROVED: { label: "Approved", className: "bg-green-100 text-green-800 border-green-200" },
    REJECTED: { label: "Rejected", className: "bg-red-100 text-red-800 border-red-200" },
  }
  const { label, className } = map[status]
  return (
    <Badge variant="outline" className={className}>
      {label}
    </Badge>
  )
}

// ── Reject dialog ─────────────────────────────────────────────────────────────

function SourceBadge({ source }: { source: OvertimeRecord["source"] }) {
  if (source === "MANUAL") {
    return (
      <Badge variant="outline" className="text-xs bg-blue-50 text-blue-800 border-blue-200">
        Manual
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="text-xs bg-muted text-muted-foreground">
      Clock-out
    </Badge>
  )
}

// ── Request overtime sheet ────────────────────────────────────────────────────

function RequestOvertimeSheet({
  open,
  onClose,
  onSubmit,
  isPending,
}: {
  open: boolean
  onClose: () => void
  onSubmit: (data: {
    workDate: string
    overtimeHours: number
    reason: string
    checkInTime?: string
    checkOutTime?: string
  }) => void
  isPending: boolean
}) {
  const [workDate, setWorkDate] = useState("")
  const [hours, setHours] = useState("")
  const [reason, setReason] = useState("")
  const [checkIn, setCheckIn] = useState("")
  const [checkOut, setCheckOut] = useState("")

  const today = new Date().toISOString().slice(0, 10)

  function reset() {
    setWorkDate("")
    setHours("")
    setReason("")
    setCheckIn("")
    setCheckOut("")
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const check = validateForm(overtimeRequestSchema, {
      workDate,
      overtimeHours: hours,
      reason,
      checkInTime: checkIn || undefined,
      checkOutTime: checkOut || undefined,
    })
    if (!check.success) {
      toast.error(check.firstError)
      return
    }

    const payload: Parameters<typeof onSubmit>[0] = {
      workDate: new Date(workDate + "T12:00:00").toISOString(),
      overtimeHours: parseFloat(hours),
      reason: reason.trim(),
    }
    if (checkIn) payload.checkInTime = new Date(checkIn).toISOString()
    if (checkOut) payload.checkOutTime = new Date(checkOut).toISOString()
    if (payload.checkInTime && payload.checkOutTime && payload.checkOutTime <= payload.checkInTime) {
      toast.error("Check-out must be after check-in")
      return
    }

    onSubmit(payload)
  }

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) { reset(); onClose() } }}>
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Request Overtime
          </SheetTitle>
          <SheetDescription>
            Add extra overtime alongside clock-out OT (e.g. forgot to check out, off-site work, or additional hours).
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label htmlFor="ot-date">Work date *</Label>
              <Input
                id="ot-date"
                type="date"
                max={today}
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                required
                disabled={isPending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ot-hours">Overtime hours *</Label>
              <Input
                id="ot-hours"
                type="number"
                min={0.1}
                max={24}
                step={0.25}
                placeholder="e.g. 2.5"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                required
                disabled={isPending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ot-reason">Reason *</Label>
              <Textarea
                id="ot-reason"
                rows={4}
                placeholder="e.g. Client site work past 6pm; forgot to check out on mobile…"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                disabled={isPending}
              />
              <p className="text-xs text-muted-foreground">At least 10 characters.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="ot-in">Check-in time (optional)</Label>
              <Input
                id="ot-in"
                type="datetime-local"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                disabled={isPending}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ot-out">Check-out time (optional)</Label>
              <Input
                id="ot-out"
                type="datetime-local"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                disabled={isPending}
              />
            </div>
          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
            <Button type="button" variant="outline" className="flex-1" onClick={() => { reset(); onClose() }} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit request
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}

// ── Cancel manual request ─────────────────────────────────────────────────────

function CancelRequestDialog({
  record,
  onConfirm,
  isPending,
}: {
  record: OvertimeRecord
  onConfirm: (id: string) => void
  isPending: boolean
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-7 text-xs">
          Cancel
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel overtime request?</AlertDialogTitle>
          <AlertDialogDescription>
            Remove your pending request for {formatDate(record.date)}? This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep request</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => onConfirm(record.id)}
            disabled={isPending}
            className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
          >
            Yes, cancel
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

interface RejectDialogProps {
  record: OvertimeRecord
  onConfirm: (id: string, notes: string) => void
  isPending: boolean
}

function RejectDialog({ record, onConfirm, isPending }: RejectDialogProps) {
  const [notes, setNotes] = useState("")
  const [open, setOpen] = useState(false)

  function handleConfirm() {
    const check = validateForm(rejectOvertimeSchema, { notes: notes.trim() || undefined })
    if (!check.success) {
      toast.error(check.firstError)
      return
    }

    onConfirm(record.id, notes.trim())
    setOpen(false)
    setNotes("")
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs border-destructive text-destructive hover:bg-destructive/10"
        >
          <XCircle className="h-3 w-3 mr-1" />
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
            className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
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
  record: OvertimeRecord
  isApprover: boolean
  currentUserId?: string
  onApprove: (id: string) => void
  onReject: (id: string, notes: string) => void
  onCancel: (id: string) => void
  actioning: boolean
}

function OvertimeRow({ record, isApprover, currentUserId, onApprove, onReject, onCancel, actioning }: RowProps) {
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
        {formatDate(record.date)}
      </TableCell>
      {isApprover && (
        <TableCell>
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar className="h-7 w-7 flex-shrink-0">
              {record.user.avatarUrl && (
                <AvatarImage
                  src={record.user.avatarUrl}
                  alt={`${record.user.firstName} ${record.user.lastName} avatar`}
                />
              )}
              <AvatarFallback className="text-[11px]">
                {initials(record.user.firstName, record.user.lastName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">
                {record.user.firstName} {record.user.lastName}
              </p>
              {record.user.department && (
                <p className="text-xs text-muted-foreground truncate">
                  {record.user.department.name}
                </p>
              )}
            </div>
          </div>
        </TableCell>
      )}
      <TableCell className="text-sm whitespace-nowrap">{formatTime(record.checkIn)}</TableCell>
      <TableCell className="text-sm whitespace-nowrap">{formatTime(record.checkOut)}</TableCell>
      <TableCell className="text-sm font-semibold whitespace-nowrap">
        {record.overtimeHours != null ? `${record.overtimeHours.toFixed(1)}h` : "—"}
      </TableCell>
      <TableCell>
        <SourceBadge source={record.source} />
      </TableCell>
      <TableCell>
        <StatusBadge status={record.approvalStatus} />
      </TableCell>
      <TableCell className="max-w-[200px]">
        {record.reason && (
          <span className="text-xs text-muted-foreground line-clamp-2" title={record.reason}>
            {record.reason}
          </span>
        )}
      </TableCell>
      <TableCell>
        {isApprover && record.approvalStatus === "PENDING" ? (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              className="h-7 text-xs bg-green-600 hover:bg-green-700 text-white"
              onClick={() => onApprove(record.id)}
              disabled={actioning}
            >
              <CheckCircle2 className="h-3 w-3 mr-1" />
              Approve
            </Button>
            <RejectDialog record={record} onConfirm={onReject} isPending={actioning} />
          </div>
        ) : !isApprover &&
          record.source === "MANUAL" &&
          record.approvalStatus === "PENDING" &&
          record.userId === currentUserId ? (
          <CancelRequestDialog record={record} onConfirm={onCancel} isPending={actioning} />
        ) : record.approvalNotes ? (
          <span
            className="text-xs text-muted-foreground max-w-[160px] truncate block"
            title={record.approvalNotes}
          >
            {record.approvalNotes}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>
    </TableRow>
  )
}

// ── Main content ──────────────────────────────────────────────────────────────

function OvertimeApprovalContent() {
  const user = useUser()
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL")
  const [sheetOpen, setSheetOpen] = useState(false)

  const isApprover = user?.role === "ADMIN" || user?.role === "HR" || user?.role === "MANAGER"

  const { data: statsData } = useQuery({
    queryKey: ["overtime-stats"],
    queryFn: () => apiClient.getOvertimeStats(),
    enabled: !!user && isApprover,
  })

  const stats = statsData?.data

  const { data, isLoading, error } = useQuery({
    queryKey: ["overtime-records", statusFilter],
    queryFn: () => {
      const status = statusFilter !== "ALL" ? statusFilter : undefined
      return apiClient.getOvertimeRecords({ status })
    },
    enabled: !!user,
  })

  const records: OvertimeRecord[] = (data?.data ?? []) as OvertimeRecord[]

  const requestMut = useMutation({
    mutationFn: (payload: {
      workDate: string
      overtimeHours: number
      reason: string
      checkInTime?: string
      checkOutTime?: string
    }) => apiClient.createOvertimeRequest(payload),
    onSuccess: () => {
      toast.success("Overtime request submitted")
      setSheetOpen(false)
      void qc.invalidateQueries({ queryKey: ["overtime-records"] })
      void qc.invalidateQueries({ queryKey: ["overtime-stats"] })
    },
    onError: (err: Error) => toast.error(err.message ?? "Failed to submit request"),
  })

  const cancelMut = useMutation({
    mutationFn: (id: string) => apiClient.cancelOvertimeRequest(id),
    onSuccess: () => {
      toast.success("Request cancelled")
      void qc.invalidateQueries({ queryKey: ["overtime-records"] })
      void qc.invalidateQueries({ queryKey: ["overtime-stats"] })
    },
    onError: (err: Error) => toast.error(err.message ?? "Failed to cancel"),
  })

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
    mutationFn: ({ id, notes }: { id: string; notes: string }) =>
      apiClient.rejectOvertime(id, notes),
    onSuccess: () => {
      toast.success("Overtime rejected")
      void qc.invalidateQueries({ queryKey: ["overtime-records"] })
      void qc.invalidateQueries({ queryKey: ["overtime-stats"] })
    },
    onError: (err: Error) => toast.error(err.message ?? "Failed to reject"),
  })

  const actioning =
    approveMut.isPending || rejectMut.isPending || cancelMut.isPending || requestMut.isPending

  function tabCount(key: StatusFilter): number {
    if (!isApprover || !stats) {
      if (key === "ALL") return records.length
      return records.filter((r) => r.approvalStatus === key).length
    }
    if (key === "ALL") {
      return (stats.pending ?? 0) + (stats.approved ?? 0) + (stats.rejected ?? 0)
    }
    if (key === "PENDING") return stats.pending ?? 0
    if (key === "APPROVED") return stats.approved ?? 0
    return stats.rejected ?? 0
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            {isApprover ? "Overtime Approval" : "My Overtime"}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isApprover
              ? "Review clock-out and manual overtime separately — both can exist for the same day."
              : "Clock-out creates automatic OT; use Request overtime for extra hours or missed punches."}
          </p>
        </div>
        <Button onClick={() => setSheetOpen(true)} className="flex-shrink-0">
          <Plus className="h-4 w-4 mr-1.5" />
          Request overtime
        </Button>
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap gap-1.5">
        {STATUS_TABS.map(({ key, label }) => {
          const count = tabCount(key)
          const active = statusFilter === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {label}
              {count > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[10px] ${
                    active ? "bg-primary-foreground/20" : "bg-muted"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Approver summary */}
      {isApprover && stats && (
        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            {stats.pending ?? 0} pending
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
            {stats.approved ?? 0} approved
          </span>
          <span className="flex items-center gap-1.5">
            <XCircle className="h-3.5 w-3.5 text-red-600" />
            {stats.rejected ?? 0} rejected
          </span>
        </div>
      )}

      {/* Content */}
      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Failed to load overtime records"}
        </p>
      ) : isLoading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground text-sm">
          <Loader2 className="h-5 w-5 animate-spin mr-2" />
          Loading…
        </div>
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 border border-dashed border-border rounded-xl bg-muted/20 text-center">
          <Clock className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">No overtime records</p>
          <p className="text-xs text-muted-foreground mt-1 mb-4">
            {statusFilter === "ALL"
              ? isApprover
                ? "No team overtime has been logged yet."
                : "Clock out for automatic OT, or request manual OT — you can have both on the same day."
              : `No ${statusFilter.toLowerCase()} records match this filter.`}
          </p>
          {statusFilter === "ALL" && (
            <Button size="sm" onClick={() => setSheetOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Request overtime
            </Button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                {isApprover && <TableHead>Employee</TableHead>}
                <TableHead>Check-in</TableHead>
                <TableHead>Check-out</TableHead>
                <TableHead>Overtime</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="w-[200px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((r) => (
                <OvertimeRow
                  key={`${r.source}-${r.id}`}
                  record={r}
                  isApprover={isApprover}
                  currentUserId={user?.id}
                  onApprove={(id) => approveMut.mutate(id)}
                  onReject={(id, notes) => rejectMut.mutate({ id, notes })}
                  onCancel={(id) => cancelMut.mutate(id)}
                  actioning={actioning}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <RequestOvertimeSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onSubmit={(data) => requestMut.mutate(data)}
        isPending={requestMut.isPending}
      />
    </div>
  )
}

export default function OvertimeApprovalPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <OvertimeApprovalContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
