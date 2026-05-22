"use client"

import { useState, useRef } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { z } from "zod"
import { LIMITS, requiredText, optionalLongText, validateForm } from "@/lib/validation/limits"

const claimSchema = z.object({
  title: requiredText("Title", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
})

const rejectSchema = z.object({
  notes: optionalLongText("Rejection notes", LIMITS.LONG),
})
import {
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  Clock,
  DollarSign,
  FileText,
  Loader2,
  Plus,
  Receipt,
  Trash2,
  XCircle,
} from "lucide-react"

// ── Types ──────────────────────────────────────────────────────────────────────

interface ExpenseItem {
  id: string
  claimId: string
  description: string
  amount: number
  category: string
  receiptUrl: string | null
  date: string
}

interface ExpenseClaim {
  id: string
  userId: string
  title: string
  description: string | null
  totalAmount: number
  currency: string
  status: "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "PAID"
  submittedAt: string | null
  reviewedAt: string | null
  reviewNotes: string | null
  paidAt: string | null
  user: { id: string; firstName: string; lastName: string }
  items: ExpenseItem[]
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const fmtAmount = (n: number) => fmt.format(n)

function fmtDate(iso: string | null) {
  if (!iso) return null
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

type Status = ExpenseClaim["status"]

const STATUS_META: Record<
  Status,
  { label: string; badgeCls: string; Icon: React.ElementType }
> = {
  DRAFT:     { label: "Draft",     badgeCls: "bg-gray-100 text-gray-700 border-gray-200",         Icon: CircleDashed  },
  SUBMITTED: { label: "Submitted", badgeCls: "bg-blue-100 text-blue-700 border-blue-200",          Icon: Clock         },
  APPROVED:  { label: "Approved",  badgeCls: "bg-green-100 text-green-700 border-green-200",        Icon: CheckCircle2  },
  REJECTED:  { label: "Rejected",  badgeCls: "bg-red-100 text-red-700 border-red-200",              Icon: XCircle       },
  PAID:      { label: "Paid",      badgeCls: "bg-emerald-100 text-emerald-700 border-emerald-200",  Icon: DollarSign    },
}

const ALL_STATUSES: Status[] = ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "PAID"]

function StatusBadge({ status }: { status: Status }) {
  const { label, badgeCls, Icon } = STATUS_META[status]
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${badgeCls}`}
    >
      <Icon className="h-3 w-3" />
      {label}
    </span>
  )
}

// ── New Claim Sheet ────────────────────────────────────────────────────────────

function NewClaimSheet({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: () => void
}) {
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  function reset() {
    setTitle("")
    setDescription("")
    setErr(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const validation = validateForm(claimSchema, { title, description })
    if (!validation.success) {
      setErr(validation.firstError || "Invalid input")
      return
    }
    setBusy(true)
    setErr(null)
    try {
      const res = await apiClient.createExpenseClaim({ title: title.trim(), description: description.trim() || undefined })
      if (res.success) {
        toast.success("Expense claim created")
        reset()
        onCreated()
        onClose()
      } else {
        setErr(res.message || "Failed to create claim")
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to create claim")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) { reset(); onClose() } }}>
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle className="flex items-center gap-2">
            <Receipt className="h-4 w-4" />
            New Expense Claim
          </SheetTitle>
          <SheetDescription>
            Start a draft claim. Add line items and receipts after creation.
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label htmlFor="claim-title">Title *</Label>
              <Input
                id="claim-title"
                placeholder="e.g. Business trip to NYC"
                value={title}
                onChange={(e) => { setTitle(e.target.value); setErr(null) }}
                disabled={busy}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="claim-desc">Description</Label>
              <Textarea
                id="claim-desc"
                placeholder="Optional details about this claim…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={busy}
                rows={4}
              />
            </div>
            {err && <p className="text-sm text-destructive">{err}</p>}
          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => { reset(); onClose() }}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy} className="flex-1">
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create draft
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}

// ── Reject Dialog ──────────────────────────────────────────────────────────────

function RejectDialog({
  open,
  onClose,
  onReject,
}: {
  open: boolean
  onClose: () => void
  onReject: (notes: string) => void
}) {
  const [notes, setNotes] = useState("")
  const [busy, setBusy] = useState(false)

  async function handleReject() {
    const validation = validateForm(rejectSchema, { notes })
    if (!validation.success) {
      toast.error(validation.firstError)
      return
    }
    setBusy(true)
    try {
      await onReject(notes.trim())
    } finally {
      setBusy(false)
      setNotes("")
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { setNotes(""); onClose() } }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reject Expense Claim</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Label htmlFor="reject-notes">Rejection notes (optional)</Label>
          <Textarea
            id="reject-notes"
            placeholder="Explain why this claim is being rejected…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            disabled={busy}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setNotes(""); onClose() }} disabled={busy}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleReject} disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Claim Card ─────────────────────────────────────────────────────────────────

function ClaimCard({
  claim,
  isReviewer,
  onDelete,
  onApprove,
  onReject,
  onMarkPaid,
  navigating,
}: {
  claim: ExpenseClaim
  isReviewer: boolean
  onDelete: (claim: ExpenseClaim) => void
  onApprove: (claim: ExpenseClaim) => void
  onReject: (claim: ExpenseClaim) => void
  onMarkPaid: (claim: ExpenseClaim) => void
  navigating: string | null
}) {
  const router = useRouter()

  return (
    <Card className="hover:shadow-sm transition-shadow">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm truncate">{claim.title}</p>
            {isReviewer && (
              <p className="text-xs text-muted-foreground mt-0.5">
                {claim.user.firstName} {claim.user.lastName}
              </p>
            )}
          </div>
          <StatusBadge status={claim.status} />
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-3">
        {/* Meta row */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <DollarSign className="h-3 w-3" />
            {fmtAmount(claim.totalAmount)}
          </span>
          <span className="flex items-center gap-1">
            <FileText className="h-3 w-3" />
            {claim.items.length} item{claim.items.length !== 1 ? "s" : ""}
          </span>
          {claim.submittedAt && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Submitted {fmtDate(claim.submittedAt)}
            </span>
          )}
        </div>

        {/* Rejected notes */}
        {claim.status === "REJECTED" && claim.reviewNotes && (
          <p className="text-xs text-destructive bg-destructive/10 rounded px-2 py-1.5">
            <span className="font-medium">Rejection notes:</span> {claim.reviewNotes}
          </p>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-1">
          {claim.status === "DRAFT" && (
            <>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={() => router.push(`/expenses/${claim.id}`)}
                disabled={navigating === claim.id}
              >
                {navigating === claim.id
                  ? <Loader2 className="h-3 w-3 animate-spin mr-1" />
                  : <ChevronRight className="h-3 w-3 mr-1" />}
                Add Items
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => onDelete(claim)}
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Delete
              </Button>
            </>
          )}

          {isReviewer && claim.status === "SUBMITTED" && (
            <>
              <Button
                size="sm"
                className="h-7 text-xs bg-green-600 hover:bg-green-700 text-white"
                onClick={() => onApprove(claim)}
              >
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-destructive text-destructive hover:bg-destructive/10"
                onClick={() => onReject(claim)}
              >
                <XCircle className="h-3 w-3 mr-1" />
                Reject
              </Button>
            </>
          )}

          {isReviewer && claim.status === "APPROVED" && (
            <Button
              size="sm"
              className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => onMarkPaid(claim)}
            >
              <DollarSign className="h-3 w-3 mr-1" />
              Mark Paid
            </Button>
          )}

          {/* View detail for non-draft */}
          {claim.status !== "DRAFT" && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs"
              onClick={() => router.push(`/expenses/${claim.id}`)}
            >
              <ChevronRight className="h-3 w-3 mr-1" />
              View
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────────

function ExpensesContent() {
  const user = useUser()
  const queryClient = useQueryClient()
  const isReviewer = user?.role === "ADMIN" || user?.role === "HR" || user?.role === "MANAGER"

  const [statusFilter, setStatusFilter] = useState<"ALL" | Status>("ALL")
  const [sheetOpen, setSheetOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ExpenseClaim | null>(null)
  const [rejectTarget, setRejectTarget] = useState<ExpenseClaim | null>(null)
  const [navigating, setNavigating] = useState<string | null>(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ["expenses", statusFilter],
    queryFn: async () => {
      const res = await apiClient.getExpenseClaims({
        status: statusFilter === "ALL" ? undefined : statusFilter,
      })
      if (!res.success) throw new Error(res.message || "Failed to load claims")
      return (res.data ?? []) as ExpenseClaim[]
    },
  })

  const claims = data ?? []

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ["expenses"] })
  }

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteExpenseClaim(id),
    onSuccess: () => { toast.success("Claim deleted"); setDeleteTarget(null); invalidate() },
    onError: (e: Error) => toast.error(e.message || "Failed to delete claim"),
  })

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiClient.approveExpenseClaim(id),
    onSuccess: () => { toast.success("Claim approved"); invalidate() },
    onError: (e: Error) => toast.error(e.message || "Failed to approve claim"),
  })

  const rejectMutation = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      apiClient.rejectExpenseClaim(id, notes),
    onSuccess: () => { toast.success("Claim rejected"); setRejectTarget(null); invalidate() },
    onError: (e: Error) => toast.error(e.message || "Failed to reject claim"),
  })

  const paidMutation = useMutation({
    mutationFn: (id: string) => apiClient.markExpensePaid(id),
    onSuccess: () => { toast.success("Claim marked as paid"); invalidate() },
    onError: (e: Error) => toast.error(e.message || "Failed to mark paid"),
  })

  const tabs = [
    { key: "ALL" as const, label: "All" },
    ...ALL_STATUSES.map((s) => ({ key: s, label: STATUS_META[s].label })),
  ]

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            {isReviewer ? "All Expenses" : "My Expenses"}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isReviewer
              ? "Review and manage expense claims from your team."
              : "Submit and track your expense claims."}
          </p>
        </div>
        <Button onClick={() => setSheetOpen(true)} className="flex-shrink-0">
          <Plus className="h-4 w-4 mr-1.5" />
          New Claim
        </Button>
      </div>

      {/* Status tabs */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map(({ key, label }) => {
          const count =
            key === "ALL"
              ? (data?.length ?? 0)
              : (data?.filter((c) => c.status === key).length ?? 0)
          const active = statusFilter === key
          return (
            <button
              key={key}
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

      {/* Content */}
      {error ? (
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : "Failed to load claims"}
        </p>
      ) : isLoading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground text-sm">
          <Loader2 className="h-5 w-5 animate-spin mr-2" />
          Loading…
        </div>
      ) : claims.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 border border-dashed border-border rounded-xl bg-muted/20 text-center">
          <Receipt className="h-10 w-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">No expense claims</p>
          {statusFilter === "ALL" && (
            <p className="text-xs text-muted-foreground mt-1 mb-4">
              Create your first claim to get started.
            </p>
          )}
          {statusFilter === "ALL" && (
            <Button size="sm" onClick={() => setSheetOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              New Claim
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {claims.map((claim) => (
            <ClaimCard
              key={claim.id}
              claim={claim}
              isReviewer={isReviewer}
              onDelete={setDeleteTarget}
              onApprove={(c) => approveMutation.mutate(c.id)}
              onReject={setRejectTarget}
              onMarkPaid={(c) => paidMutation.mutate(c.id)}
              navigating={navigating}
            />
          ))}
        </div>
      )}

      {/* New claim sheet */}
      <NewClaimSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onCreated={invalidate}
      />

      {/* Delete confirmation */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(v) => { if (!v) setDeleteTarget(null) }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete expense claim?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deleteTarget?.title}</strong> will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reject dialog */}
      <RejectDialog
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onReject={async (notes) => {
          if (rejectTarget) {
            await rejectMutation.mutateAsync({ id: rejectTarget.id, notes })
          }
        }}
      />
    </div>
  )
}

export default function ExpensesPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <ExpensesContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
