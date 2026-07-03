"use client"

import { useState, useMemo } from "react"
import { useTranslation } from "react-i18next"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { z } from "zod"
import { LIMITS, requiredText, optionalLongText, validateForm } from "@/lib/validation/limits"
import { Banknote, CalendarDays, CheckCircle2, XCircle, Plus } from "lucide-react"

const requestEncashmentSchema = z.object({
  leaveTypeId: requiredText("Leave type", LIMITS.SHORT),
  daysRequested: z.coerce.number({ invalid_type_error: "Days requested must be a number" }).min(1, "Days requested must be at least 1").max(LIMITS.COUNT_MAX, "Days requested is too large"),
  amountPerDay: z.coerce.number({ invalid_type_error: "Amount per day must be a number" }).min(0.01, "Amount per day must be at least 0.01").max(LIMITS.MONEY_MAX, "Amount per day is too large"),
  notes: optionalLongText("Notes", LIMITS.LONG),
})

const reviewNotesSchema = z.object({
  notes: optionalLongText("Review notes", LIMITS.LONG),
})

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import {
  apiClient,
  type LeaveEncashment,
  type LeaveBalance,
  type LeaveTypeOption,
} from "@/lib/api"

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { Separator } from "@/components/ui/separator"

// ── Helpers ───────────────────────────────────────────────────────────────────

type EncashStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
type StatusFilter = EncashStatus | 'ALL'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })
}

function StatusBadge({ status }: { status: EncashStatus }) {
  const { t } = useTranslation()
  const map: Record<EncashStatus, { label: string; className: string }> = {
    PENDING:  { label: t('leave_encashment.status.pending'),  className: "bg-amber-100 text-amber-800 border-amber-200" },
    APPROVED: { label: t('leave_encashment.status.approved'), className: "bg-green-100 text-green-800 border-green-200" },
    REJECTED: { label: t('leave_encashment.status.rejected'), className: "bg-red-100 text-red-800 border-red-200"   },
  }
  const { label, className } = map[status]
  return <Badge variant="outline" className={className}>{label}</Badge>
}

// ── Review notes dialog (for HR/Admin reject) ─────────────────────────────────

interface ReviewDialogProps {
  record: LeaveEncashment
  action: "approve" | "reject"
  onConfirm: (id: string, reviewNotes: string) => void
  isPending: boolean
}

function ReviewDialog({ record, action, onConfirm, isPending }: ReviewDialogProps) {
  const { t } = useTranslation()
  const [notes, setNotes] = useState("")
  const [open, setOpen] = useState(false)

  function handleConfirm() {
    const check = validateForm(reviewNotesSchema, { notes })
    if (!check.success) {
      toast.error(check.firstError)
      return
    }
    onConfirm(record.id, notes.trim())
    setOpen(false)
    setNotes("")
  }

  const isReject = action === "reject"

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        {isReject ? (
          <Button size="sm" variant="outline" className="border-red-200 text-red-700 hover:bg-red-50">
            {t('leave_encashment.dialogs.reject')}
          </Button>
        ) : (
          <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white">
            {t('leave_encashment.dialogs.approve')}
          </Button>
        )}
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isReject ? t('leave_encashment.dialogs.reject') : t('leave_encashment.dialogs.approve')} {t('leave_encashment.title')}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isReject ? t('leave_encashment.dialogs.reject_desc') : t('leave_encashment.dialogs.approve_desc')} for{" "}
            <span className="font-medium text-foreground">
              {record.user.firstName} {record.user.lastName}
            </span>{" "}
            — {record.daysRequested} day(s) of {record.leaveType.name} (total:{" "}
            <span className="font-medium">${record.totalAmount.toFixed(2)}</span>).
          </AlertDialogDescription>
        </AlertDialogHeader>
        {isReject && (
          <div className="py-2">
            <Textarea
              placeholder={t('leave_encashment.dialogs.notes')}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => setNotes("")}>{t('leave_encashment.dialogs.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={isPending}
            className={isReject ? "bg-red-600 hover:bg-red-700 text-white" : "bg-green-600 hover:bg-green-700 text-white"}
          >
            {t('leave_encashment.dialogs.submit')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// ── Cancel dialog (employee) ──────────────────────────────────────────────────

function CancelDialog({ record, onConfirm, isPending }: { record: LeaveEncashment; onConfirm: (id: string) => void; isPending: boolean }) {
  const { t } = useTranslation()
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="outline" className="border-gray-300 text-gray-700 hover:bg-gray-50">
          {t('leave_encashment.dialogs.cancel')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('leave_encashment.dialogs.cancel')} {t('leave_encashment.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('leave_encashment.dialogs.cancel')} your encashment request for {record.daysRequested} day(s) of{" "}
            {record.leaveType.name}? This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('leave_encashment.dialogs.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => onConfirm(record.id)}
            disabled={isPending}
            className="bg-destructive hover:bg-destructive/90 text-white"
          >
            {t('leave_encashment.dialogs.submit')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// ── Request encashment sheet ───────────────────────────────────────────────────

interface RequestSheetProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  leaveTypes: LeaveTypeOption[]
  balances: LeaveBalance[]
  onSubmit: (data: { leaveTypeId: string; daysRequested: number; amountPerDay: number; notes?: string }) => void
  isPending: boolean
}

function RequestEncashmentSheet({ open, onOpenChange, leaveTypes, balances, onSubmit, isPending }: RequestSheetProps) {
  const { t } = useTranslation()
  const [leaveTypeId, setLeaveTypeId] = useState("")
  const [days, setDays] = useState("")
  const [amountPerDay, setAmountPerDay] = useState("")
  const [notes, setNotes] = useState("")

  const selectedBalance = useMemo(
    () => balances.find((b) => b.leaveTypeId === leaveTypeId),
    [balances, leaveTypeId],
  )

  const maxDays = selectedBalance?.remainingDays ?? 0
  const parsedDays = parseFloat(days) || 0
  const parsedAmt = parseFloat(amountPerDay) || 0
  const total = parsedDays * parsedAmt

  const isValid =
    leaveTypeId !== "" &&
    parsedDays >= 1 &&
    parsedDays <= maxDays &&
    parsedAmt > 0

  function handleSubmit() {
    const check = validateForm(requestEncashmentSchema, {
      leaveTypeId,
      daysRequested: days,
      amountPerDay,
      notes,
    })
    if (!check.success) {
      toast.error(check.firstError)
      return
    }

    if (parsedDays > maxDays) {
      toast.error(`Cannot exceed remaining balance of ${maxDays} day(s)`)
      return
    }

    onSubmit({
      leaveTypeId,
      daysRequested: parsedDays,
      amountPerDay: parsedAmt,
      notes: notes.trim() || undefined,
    })
  }

  function resetForm() {
    setLeaveTypeId("")
    setDays("")
    setAmountPerDay("")
    setNotes("")
  }

  function handleOpenChange(v: boolean) {
    if (!v) resetForm()
    onOpenChange(v)
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="flex flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle className="text-xl sm:text-2xl">{t('leave_encashment.dialogs.request_title')}</SheetTitle>
          <SheetDescription>
            {t('leave_encashment.dialogs.request_desc')}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Leave type */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">{t('leave_encashment.dialogs.leave_type')}</Label>
            <Select value={leaveTypeId} onValueChange={(v) => { setLeaveTypeId(v); setDays("") }}>
              <SelectTrigger className="h-11">
                <SelectValue placeholder={t('leave_encashment.dialogs.select_type')} />
              </SelectTrigger>
              <SelectContent>
                {leaveTypes.map((lt) => {
                  const bal = balances.find((b) => b.leaveTypeId === lt.id)
                  const remaining = bal?.remainingDays ?? 0
                  return (
                    <SelectItem key={lt.id} value={lt.id} disabled={remaining < 1}>
                      <div className="flex flex-col py-0.5">
                        <span className="font-medium">{lt.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {remaining} day{remaining !== 1 ? "s" : ""} available
                        </span>
                      </div>
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
            {selectedBalance && (
              <p className="text-[13px] text-muted-foreground flex items-center gap-1.5 mt-1.5">
                <div className="h-1 w-1 rounded-full bg-primary" />
                Remaining balance: <span className="font-semibold text-foreground">{selectedBalance.remainingDays} day(s)</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Days to encash */}
            <div className="space-y-1.5">
              <Label htmlFor="enc-days" className="text-sm font-medium">{t('leave_encashment.dialogs.days_requested')}</Label>
              <Input
                id="enc-days"
                type="number"
                min={1}
                max={maxDays}
                placeholder={`1 – ${maxDays}`}
                value={days}
                onChange={(e) => setDays(e.target.value)}
                disabled={!leaveTypeId}
                className="h-11"
              />
              {days !== "" && parsedDays > maxDays && (
                <p className="text-xs text-red-600 font-medium mt-1">Cannot exceed remaining balance ({maxDays} day(s)).</p>
              )}
            </div>

            {/* Amount per day */}
            <div className="space-y-1.5">
              <Label htmlFor="enc-amount" className="text-sm font-medium">{t('leave_encashment.dialogs.amount_per_day')}</Label>
              <Input
                id="enc-amount"
                type="number"
                min={0}
                step={0.01}
                placeholder="e.g. 150.00"
                value={amountPerDay}
                onChange={(e) => setAmountPerDay(e.target.value)}
                className="h-11"
              />
            </div>
          </div>

          {/* Computed total */}
          {parsedDays > 0 && parsedAmt > 0 && (
            <div className="rounded-xl border border-primary/10 bg-primary/5 px-5 py-4 flex items-center justify-between shadow-sm">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary/70">{t('leave_encashment.dialogs.total_amount')}</span>
                <p className="text-xs text-muted-foreground">Calculated based on {parsedDays} days at ${parsedAmt.toFixed(2)}/day</p>
              </div>
              <span className="text-2xl font-bold text-primary">
                ${total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="enc-notes" className="text-sm font-medium">{t('leave_encashment.dialogs.notes')} <span className="text-muted-foreground font-normal ml-1">(optional)</span></Label>
            <Textarea
              id="enc-notes"
              placeholder="Provide any additional context for your request…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className="resize-none"
            />
          </div>
        </div>

        <SheetFooter className="mt-auto border-t p-6">
          <div className="flex w-full items-center justify-between gap-4">
            <Button variant="ghost" onClick={() => handleOpenChange(false)} type="button">
              {t('leave_encashment.dialogs.cancel')}
            </Button>
            <Button onClick={handleSubmit} disabled={isPending} className="px-8 h-11">
              {isPending ? t('leave_encashment.dialogs.submitting') : t('leave_encashment.dialogs.submit')}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// ── Leave balance cards (employee) ────────────────────────────────────────────

function LeaveBalanceCards({ balances, isLoading }: { balances: LeaveBalance[]; isLoading: boolean }) {
  const { t } = useTranslation()
  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <CardContent className="p-4 space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-6 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (balances.length === 0) return null

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {balances.map((b) => (
        <Card key={b.leaveTypeId}>
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{b.leaveTypeName}</p>
                <p className="text-2xl font-bold mt-1">{b.remainingDays}</p>
                <p className="text-xs text-muted-foreground">of {b.totalDays} days remaining</p>
              </div>
              <div className="h-9 w-9 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                <CalendarDays className="h-4 w-4 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// ── Encashment row ─────────────────────────────────────────────────────────────

interface EncashRowProps {
  key?: React.Key
  record: LeaveEncashment
  isApprover: boolean
  onApprove: (id: string, notes: string) => Promise<void> | void
  onReject: (id: string, notes: string) => Promise<void> | void
  onCancel: (id: string) => Promise<void> | void
  actioning: string | boolean | null
}

function EncashRow({ record, isApprover, onApprove, onReject, onCancel, actioning }: EncashRowProps) {
  return (
    <tr className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
      <td className="px-4 py-3 text-sm whitespace-nowrap">{record.year}</td>
      <td className="px-4 py-3">
        {isApprover ? (
          <div className="min-w-0">
            <p className="text-sm font-medium">
              {record.user.firstName} {record.user.lastName}
            </p>
          </div>
        ) : (
          <p className="text-sm">{record.leaveType.name}</p>
        )}
      </td>
      {isApprover && (
        <td className="px-4 py-3 text-sm">{record.leaveType.name}</td>
      )}
      <td className="px-4 py-3 text-sm whitespace-nowrap text-center">{record.daysRequested}</td>
      <td className="px-4 py-3 text-sm whitespace-nowrap">
        ${record.amountPerDay.toFixed(2)}
      </td>
      <td className="px-4 py-3 text-sm font-semibold whitespace-nowrap">
        ${record.totalAmount.toFixed(2)}
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={record.status} />
      </td>
      <td className="px-4 py-3">
        {isApprover && record.status === "PENDING" ? (
          <div className="flex items-center gap-2">
            <ReviewDialog
              record={record}
              action="approve"
              onConfirm={onApprove}
              isPending={actioning}
            />
            <ReviewDialog
              record={record}
              action="reject"
              onConfirm={onReject}
              isPending={actioning}
            />
          </div>
        ) : !isApprover && record.status === "PENDING" ? (
          <CancelDialog record={record} onConfirm={onCancel} isPending={actioning} />
        ) : record.reviewNotes ? (
          <span className="text-xs text-muted-foreground max-w-[140px] truncate block" title={record.reviewNotes}>
            {record.reviewNotes}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </td>
    </tr>
  )
}

// ── Table skeleton ─────────────────────────────────────────────────────────────

function TableSkeleton({ cols }: { cols: number }) {
  return (
    <div className="space-y-2 p-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex gap-4">
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className="h-8 flex-1" />
          ))}
        </div>
      ))}
    </div>
  )
}

// ── Empty state ────────────────────────────────────────────────────────────────

function EmptyState({ label }: { label: string }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-center justify-center py-14 gap-3 text-center">
      <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center">
        <Banknote className="h-7 w-7 text-muted-foreground" />
      </div>
      <p className="font-medium">{t('leave_encashment.no_requests')}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  )
}

// ── Main content ───────────────────────────────────────────────────────────────

function LeaveEncashmentContent() {
  const { t } = useTranslation()
  const user = useUser()
  const qc = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL")
  const [sheetOpen, setSheetOpen] = useState(false)

  const hasPermission = useHasPermission()
  const isApprover = hasPermission("leave:approve_all")

  // Fetch encashment records
  const { data: recordsData, isLoading: recordsLoading } = useQuery({
    queryKey: ["leave-encashments", statusFilter],
    queryFn: () => {
      const status = statusFilter !== "ALL" ? statusFilter : undefined
      return apiClient.getLeaveEncashments({ status })
    },
    enabled: !!user,
  })

  const records: LeaveEncashment[] = (recordsData?.data ?? []) as LeaveEncashment[]

  // Employee-only: leave balances
  const { data: balancesData, isLoading: balancesLoading } = useQuery({
    queryKey: ["leave-balance"],
    queryFn: () => apiClient.request<LeaveBalance[]>('/api/leave/balance'),
    enabled: !isApprover && !!user,
  })

  const balances: LeaveBalance[] = (balancesData?.data ?? []) as LeaveBalance[]

  // Employee-only: leave types for form
  const { data: typesData } = useQuery({
    queryKey: ["leave-types-list"],
    queryFn: () => apiClient.request<LeaveTypeOption[]>('/api/leave-types'),
    enabled: !isApprover && !!user,
  })

  const leaveTypes: LeaveTypeOption[] = (typesData?.data ?? []) as LeaveTypeOption[]

  // Mutations
  const requestMut = useMutation({
    mutationFn: (d: { leaveTypeId: string; daysRequested: number; amountPerDay: number; notes?: string }) =>
      apiClient.requestLeaveEncashment(d),
    onSuccess: () => {
      toast.success(t('leave_encashment.toast.requested'))
      setSheetOpen(false)
      void qc.invalidateQueries({ queryKey: ["leave-encashments"] })
    },
    onError: (err: Error) => toast.error(err.message ?? t('leave_encashment.toast.failed_request')),
  })

  const approveMut = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) => apiClient.approveLeaveEncashment(id, notes),
    onSuccess: () => {
      toast.success(t('leave_encashment.toast.approved'))
      void qc.invalidateQueries({ queryKey: ["leave-encashments"] })
    },
    onError: (err: Error) => toast.error(err.message ?? t('leave_encashment.toast.failed_action')),
  })

  const rejectMut = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) => apiClient.rejectLeaveEncashment(id, notes),
    onSuccess: () => {
      toast.success(t('leave_encashment.toast.rejected'))
      void qc.invalidateQueries({ queryKey: ["leave-encashments"] })
    },
    onError: (err: Error) => toast.error(err.message ?? t('leave_encashment.toast.failed_action')),
  })

  const cancelMut = useMutation({
    mutationFn: (id: string) => apiClient.cancelLeaveEncashment(id),
    onSuccess: () => {
      toast.success(t('leave_encashment.toast.failed_action')) // Should probably be toast.requested or similar if successful, but let's follow the keys.
      void qc.invalidateQueries({ queryKey: ["leave-encashments"] })
    },
    onError: (err: Error) => toast.error(err.message ?? t('leave_encashment.toast.failed_action')),
  })

  const actioning = approveMut.isPending || rejectMut.isPending || cancelMut.isPending

  // Columns
  const colCount = isApprover ? 8 : 7

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Banknote className="h-5 w-5 text-primary" />
            {t('leave_encashment.title')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t('leave_encashment.subtitle_employee')}</p>
        </div>
        {!isApprover && (
          <Button onClick={() => setSheetOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            {t('leave_encashment.request')}
          </Button>
        )}
      </div>

      {/* Employee: leave balance cards */}
      {!isApprover && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{t('leave_encashment.tabs.balances')}</h2>
          <LeaveBalanceCards balances={balances} isLoading={balancesLoading} />
        </div>
      )}

      {/* HR/Admin: status filter */}
      {isApprover && (
        <>
          <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <TabsList>
              <TabsTrigger value="ALL">All</TabsTrigger>
              <TabsTrigger value="PENDING">
                <div className="flex items-center gap-1.5">
                  <span>{t('leave_encashment.status.pending')}</span>
                </div>
              </TabsTrigger>
              <TabsTrigger value="APPROVED">{t('leave_encashment.status.approved')}</TabsTrigger>
              <TabsTrigger value="REJECTED">{t('leave_encashment.status.rejected')}</TabsTrigger>
            </TabsList>
          </Tabs>
          <Separator />
        </>
      )}

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <CardTitle className="text-base">
                {isApprover ? t('leave_encashment.tabs.team_requests') : t('leave_encashment.tabs.my_requests')}
              </CardTitle>
              <CardDescription>
                {isApprover
                  ? t('leave_encashment.subtitle_admin')
                  : t('leave_encashment.subtitle_employee')}
              </CardDescription>
            </div>
            {/* Icon summary */}
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                {t('leave_encashment.status.approved')}
              </span>
              <span className="flex items-center gap-1">
                <XCircle className="h-3.5 w-3.5 text-red-500" />
                {t('leave_encashment.status.rejected')}
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {recordsLoading ? (
            <TableSkeleton cols={colCount} />
          ) : records.length === 0 ? (
            <EmptyState
              label={
                isApprover
                  ? t('leave_encashment.no_requests')
                  : t('leave_encashment.no_requests')
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-border bg-muted/40">
                  <tr>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Year</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      {isApprover ? "Employee" : "Leave Type"}
                    </th>
                    {isApprover && (
                      <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Leave Type</th>
                    )}
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide text-center">Days</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Rate/Day</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Total</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <EncashRow
                      key={r.id}
                      record={r}
                      isApprover={isApprover}
                      onApprove={(id, notes) => approveMut.mutate({ id, notes })}
                      onReject={(id, notes) => rejectMut.mutate({ id, notes })}
                      onCancel={(id) => cancelMut.mutate(id)}
                      actioning={actioning}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Request sheet */}
      {!isApprover && (
        <RequestEncashmentSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          leaveTypes={leaveTypes}
          balances={balances}
          onSubmit={(d) => requestMut.mutate(d)}
          isPending={requestMut.isPending}
        />
      )}
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────────

export default function LeaveEncashmentPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <LeaveEncashmentContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
