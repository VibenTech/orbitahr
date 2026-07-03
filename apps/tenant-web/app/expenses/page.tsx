"use client"

import { useState, useEffect } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"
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
import { TableSkeleton } from "@/components/ui/skeletons"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { z } from "zod"
import { LIMITS, requiredText, optionalLongText, validateForm } from "@/lib/validation/limits"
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
  CreditCard,
  Plane,
  Settings,
  Activity,
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  MapPin,
  Calendar
} from "lucide-react"

const claimSchema = z.object({
  title: requiredText("Title", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
  travelTripId: z.string().nullable().optional()
})

const rejectSchema = z.object({
  notes: optionalLongText("Rejection notes", LIMITS.LONG),
})

const tripSchema = z.object({
  name: requiredText("Trip Name", LIMITS.NAME),
  purpose: optionalLongText("Purpose", LIMITS.SHORT),
  startDate: requiredText("Start Date", LIMITS.TINY),
  endDate: requiredText("End Date", LIMITS.TINY)
})

interface ExpenseItem {
  id: string
  claimId: string
  description: string
  amount: number
  category: string
  receiptUrl: string | null
  date: string
  violations?: string[]
  isViolated?: boolean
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
  travelTrip?: { id: string; name: string } | null
}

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
  { labelKey: string; badgeCls: string; Icon: React.ElementType }
> = {
  DRAFT:     { labelKey: "expenses.status.draft",     badgeCls: "bg-gray-100 text-gray-700 border-gray-200",         Icon: CircleDashed  },
  SUBMITTED: { labelKey: "expenses.status.submitted", badgeCls: "bg-blue-100 text-blue-700 border-blue-200",          Icon: Clock         },
  APPROVED:  { labelKey: "expenses.status.approved",  badgeCls: "bg-green-100 text-green-700 border-green-200",        Icon: CheckCircle2  },
  REJECTED:  { labelKey: "expenses.status.rejected",  badgeCls: "bg-red-100 text-red-700 border-red-200",              Icon: XCircle       },
  PAID:      { labelKey: "expenses.status.paid",      badgeCls: "bg-emerald-100 text-emerald-700 border-emerald-200",  Icon: DollarSign    },
}

const ALL_STATUSES: Status[] = ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "PAID"]

function StatusBadge({ status }: { status: Status }) {
  const { t } = useTranslation()
  const { labelKey, badgeCls, Icon } = STATUS_META[status]
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${badgeCls}`}>
      <Icon className="h-3 w-3" />
      {t(labelKey)}
    </span>
  )
}

// ── New Claim Sheet ────────────────────────────────────────────────────────────

function NewClaimSheet({
  open,
  onClose,
  onCreated,
  trips = []
}: {
  open: boolean
  onClose: () => void
  onCreated: () => void
  trips?: any[]
}) {
  const { t } = useTranslation()
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [travelTripId, setTravelTripId] = useState<string>("none")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  function reset() {
    setTitle("")
    setDescription("")
    setTravelTripId("none")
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
      const res = await apiClient.createExpenseClaim({
        title: title.trim(),
        description: description.trim() || undefined,
        travelTripId: travelTripId === "none" ? null : travelTripId
      })
      if (res.success) {
        toast.success(t("expenses.toast.created"))
        reset()
        onCreated()
        onClose()
      } else {
        setErr(res.message || t("expenses.toast.failed_create"))
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : t("expenses.toast.failed_create"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) { reset(); onClose() } }}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle className="flex items-center gap-2">
            <Receipt className="h-4 w-4" />
            {t("expenses.new_claim_title")}
          </SheetTitle>
          <SheetDescription>
            {t("expenses.new_claim_desc")}
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <Label htmlFor="claim-title">{t("expenses.claim_title")} *</Label>
              <Input
                id="claim-title"
                placeholder={t("expenses.placeholders.title")}
                value={title}
                onChange={(e) => { setTitle(e.target.value); setErr(null) }}
                disabled={busy}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="claim-desc">{t("expenses.claim_description")}</Label>
              <Textarea
                id="claim-desc"
                placeholder={t("expenses.placeholders.description")}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={busy}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("expenses.trips_view.link_trip")}</Label>
              <Select value={travelTripId} onValueChange={setTravelTripId} disabled={busy}>
                <SelectTrigger>
                  <SelectValue placeholder="No trip linked" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {trips.map((trip) => (
                    <SelectItem key={trip.id} value={trip.id}>
                      {trip.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={busy} className="flex-1">
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("expenses.create_draft")}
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
  const { t } = useTranslation()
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
          <DialogTitle>{t("expenses.reject_claim_title")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <Label htmlFor="reject-notes">{t("expenses.rejection_notes_optional")}</Label>
          <Textarea
            id="reject-notes"
            placeholder={t("expenses.rejection_placeholder")}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            disabled={busy}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setNotes(""); onClose() }} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button variant="destructive" onClick={handleReject} disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("expenses.reject")}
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
  key?: React.Key
  claim: ExpenseClaim
  isReviewer: boolean
  onDelete: (claim: ExpenseClaim) => Promise<void> | void
  onApprove: (claim: ExpenseClaim) => Promise<void> | void
  onReject: (claim: ExpenseClaim) => Promise<void> | void
  onMarkPaid: (claim: ExpenseClaim) => Promise<void> | void
  navigating: string | null
}) {
  const { t } = useTranslation()
  const router = useRouter()

  const hasViolations = claim.items.some(item => item.isViolated)

  return (
    <Card className={`hover:shadow-md transition-shadow relative overflow-hidden ${hasViolations ? 'border-amber-200' : ''}`}>
      {hasViolations && (
        <div className="absolute top-0 right-0 left-0 h-1 bg-amber-500 flex items-center justify-center" title="Policy Violations Detected" />
      )}
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="font-semibold text-sm truncate">{claim.title}</p>
              {hasViolations && (
                <span title="Policy Violations Detected">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                </span>
              )}
            </div>
            {isReviewer && (
              <p className="text-xs text-muted-foreground mt-0.5">
                {claim.user.firstName} {claim.user.lastName}
              </p>
            )}
            {claim.travelTrip && (
              <p className="text-[10px] text-indigo-600 bg-indigo-50 font-medium px-1.5 py-0.5 rounded w-max mt-1">
                ✈️ {claim.travelTrip.name}
              </p>
            )}
          </div>
          <StatusBadge status={claim.status} />
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-3">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1 font-semibold text-foreground">
            <DollarSign className="h-3 w-3" />
            {fmtAmount(claim.totalAmount)}
          </span>
          <span className="flex items-center gap-1">
            <FileText className="h-3 w-3" />
            {t(claim.items.length === 1 ? "expenses.items_count" : "expenses.items_count_plural", { count: claim.items.length })}
          </span>
          {claim.submittedAt && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {t("expenses.submitted_at", { date: fmtDate(claim.submittedAt) })}
            </span>
          )}
        </div>

        {claim.status === "REJECTED" && claim.reviewNotes && (
          <p className="text-xs text-destructive bg-destructive/10 rounded px-2 py-1.5">
            <span className="font-medium">{t("expenses.rejection_notes")}:</span> {claim.reviewNotes}
          </p>
        )}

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
                {t("expenses.add_items")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => onDelete(claim)}
              >
                <Trash2 className="h-3 w-3 mr-1" />
                {t("common.delete")}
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
                {t("expenses.approve")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-destructive text-destructive hover:bg-destructive/10"
                onClick={() => onReject(claim)}
              >
                <XCircle className="h-3 w-3 mr-1" />
                {t("expenses.reject")}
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
              {t("expenses.mark_paid")}
            </Button>
          )}

          {claim.status !== "DRAFT" && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs"
              onClick={() => router.push(`/expenses/${claim.id}`)}
            >
              <ChevronRight className="h-3 w-3 mr-1" />
              {t("common.view")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────────

function ExpensesContent() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const queryClient = useQueryClient()
  const isReviewer = hasPermission("expenses:approve")
  const isHr = hasPermission("expenses:edit")

  const [activeTab, setActiveTab] = useState<"dashboard" | "claims" | "cards" | "trips" | "settings">("claims")
  const [statusFilter, setStatusFilter] = useState<"ALL" | Status>("ALL")
  const [sheetOpen, setSheetOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ExpenseClaim | null>(null)
  const [rejectTarget, setRejectTarget] = useState<ExpenseClaim | null>(null)
  const [navigating, setNavigating] = useState<string | null>(null)

  // Link Card Tx Dialog state
  const [linkTxTarget, setLinkTxTarget] = useState<any | null>(null)
  const [linkTxClaimId, setLinkTxClaimId] = useState<string>("")

  // New Trip state
  const [tripOpen, setTripOpen] = useState(false)
  const [tripName, setTripName] = useState("")
  const [tripPurpose, setTripPurpose] = useState("")
  const [tripStart, setTripStart] = useState(new Date().toISOString().split("T")[0])
  const [tripEnd, setTripEnd] = useState(new Date().toISOString().split("T")[0])

  // Policies states
  const [selectedPolicyCategory, setSelectedPolicyCategory] = useState("Meals")
  const [policyLimit, setPolicyLimit] = useState("50")
  const [policyRequireReceipt, setPolicyRequireReceipt] = useState(true)
  const [policyActive, setPolicyActive] = useState(true)

  // ── Queries ──
  const { data: claimsData = [], isLoading: loadingClaims } = useQuery({
    queryKey: ["expenses", statusFilter],
    queryFn: async () => {
      const res = await apiClient.getExpenseClaims({
        status: statusFilter === "ALL" ? undefined : statusFilter,
      })
      if (!res.success) throw new Error(res.message || t("expenses.toast.failed_load"))
      return (res.data ?? []) as ExpenseClaim[]
    },
  })

  const { data: analytics, isLoading: loadingAnalytics } = useQuery({
    queryKey: ["expenses-analytics"],
    queryFn: async () => {
      const res = await apiClient.getExpenseAnalytics()
      if (!res.success) throw new Error(res.message)
      return res.data
    }
  })

  const { data: policies = [], refetch: refetchPolicies } = useQuery({
    queryKey: ["expenses-policies"],
    queryFn: async () => {
      const res = await apiClient.getExpensePolicies()
      return res.success ? res.data : []
    }
  })

  const { data: trips = [], refetch: refetchTrips } = useQuery({
    queryKey: ["expenses-trips"],
    queryFn: async () => {
      const res = await apiClient.getTravelTrips()
      return res.success ? res.data : []
    }
  })

  const { data: cards = [] } = useQuery({
    queryKey: ["corporate-cards"],
    queryFn: async () => {
      const res = await apiClient.getCorporateCards()
      return res.success ? res.data : []
    }
  })

  const activeCardId = cards[0]?.id

  const { data: transactions = [], refetch: refetchTransactions } = useQuery({
    queryKey: ["card-transactions", activeCardId],
    queryFn: async () => {
      if (!activeCardId) return []
      const res = await apiClient.getCardTransactions(activeCardId)
      return res.success ? res.data : []
    },
    enabled: !!activeCardId
  })

  // Sync settings query
  const { data: syncSettings, refetch: refetchSyncSettings } = useQuery({
    queryKey: ["sync-settings"],
    queryFn: async () => {
      const res = await apiClient.getExpenseSyncSettings()
      return res.success ? res.data : null
    }
  })

  // Sync mutation
  const syncMutation = useMutation({
    mutationFn: () => apiClient.triggerExpenseSync(),
    onSuccess: (res) => {
      if (res.success) {
        toast.success(t("expenses.accounting.sync_success"))
        void refetchSyncSettings()
        void queryClient.invalidateQueries({ queryKey: ["expenses-analytics"] })
      } else {
        toast.error(res.message)
      }
    },
    onError: (e: any) => toast.error(e.message)
  })

  // Connect integration settings mutation
  const toggleSyncSettings = useMutation({
    mutationFn: (data: { provider: string; status: string }) => apiClient.updateExpenseSyncSettings(data),
    onSuccess: () => {
      toast.success("Sync settings updated")
      void refetchSyncSettings()
      void queryClient.invalidateQueries({ queryKey: ["expenses-analytics"] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  // Policy mutation
  const savePolicyMutation = useMutation({
    mutationFn: () => apiClient.updateExpensePolicy({
      category: selectedPolicyCategory,
      maxAmount: parseFloat(policyLimit),
      requireReceipt: policyRequireReceipt,
      isActive: policyActive
    }),
    onSuccess: () => {
      toast.success("Policy limits updated successfully")
      void refetchPolicies()
      void queryClient.invalidateQueries({ queryKey: ["expenses"] })
      void queryClient.invalidateQueries({ queryKey: ["expenses-analytics"] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  // Create Trip mutation
  const createTripMutation = useMutation({
    mutationFn: () => apiClient.createTravelTrip({
      name: tripName.trim(),
      purpose: tripPurpose.trim() || undefined,
      startDate: tripStart,
      endDate: tripEnd
    }),
    onSuccess: () => {
      toast.success("Trip created successfully")
      setTripOpen(false)
      setTripName("")
      setTripPurpose("")
      void refetchTrips()
    },
    onError: (e: any) => toast.error(e.message)
  })

  // Link transaction mutation
  const linkTxMutation = useMutation({
    mutationFn: () => apiClient.linkCardTransaction(linkTxClaimId, linkTxTarget.id),
    onSuccess: () => {
      toast.success("Transaction converted and linked to draft claim!")
      setLinkTxTarget(null)
      setLinkTxClaimId("")
      void refetchTransactions()
      void queryClient.invalidateQueries({ queryKey: ["expenses"] })
      void queryClient.invalidateQueries({ queryKey: ["expenses-analytics"] })
    },
    onError: (e: any) => toast.error(e.message)
  })

  useEffect(() => {
    if (policies.length > 0) {
      const match = policies.find((p: any) => p.category === selectedPolicyCategory)
      if (match) {
        setPolicyLimit(String(match.maxAmount))
        setPolicyRequireReceipt(match.requireReceipt)
        setPolicyActive(match.isActive)
      }
    }
  }, [selectedPolicyCategory, policies])

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ["expenses"] })
    void queryClient.invalidateQueries({ queryKey: ["expenses-analytics"] })
  }

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteExpenseClaim(id),
    onSuccess: () => { toast.success(t("expenses.toast.deleted")); setDeleteTarget(null); invalidate() },
    onError: (e: Error) => toast.error(e.message || t("expenses.toast.failed_delete")),
  })

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiClient.approveExpenseClaim(id),
    onSuccess: () => { toast.success(t("expenses.toast.approved")); invalidate() },
    onError: (e: Error) => toast.error(e.message || t("expenses.toast.failed_approve")),
  })

  const rejectMutation = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      apiClient.rejectExpenseClaim(id, notes),
    onSuccess: () => { toast.success(t("expenses.toast.rejected")); setRejectTarget(null); invalidate() },
    onError: (e: Error) => toast.error(e.message || t("expenses.toast.failed_reject")),
  })

  const paidMutation = useMutation({
    mutationFn: (id: string) => apiClient.markExpensePaid(id),
    onSuccess: () => { toast.success(t("expenses.toast.paid")); invalidate() },
    onError: (e: Error) => toast.error(e.message || t("expenses.toast.failed_paid")),
  })

  const tabs = [
    { key: "ALL" as const, label: t("expenses.status.all") },
    ...ALL_STATUSES.map((s) => ({ key: s, label: t(STATUS_META[s].labelKey) })),
  ]

  const draftClaimsOnly = claimsData.filter(c => c.status === "DRAFT")

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <Receipt className="h-6 w-6 text-primary" />
            {isReviewer ? t("expenses.title_all") : t("expenses.title_mine")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isReviewer ? t("expenses.subtitle_all") : t("expenses.subtitle_mine")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setSheetOpen(true)}>
            <Plus className="h-4 w-4 mr-1.5" />
            {t("expenses.new_claim")}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setActiveTab("claims")}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-[2px] transition-all flex items-center gap-1.5 ${
            activeTab === "claims" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <FileText className="h-4 w-4" />
          {t("expenses.tabs.claims")}
        </button>
        <button
          onClick={() => setActiveTab("dashboard")}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-[2px] transition-all flex items-center gap-1.5 ${
            activeTab === "dashboard" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Activity className="h-4 w-4" />
          {t("expenses.tabs.dashboard")}
        </button>
        <button
          onClick={() => setActiveTab("cards")}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-[2px] transition-all flex items-center gap-1.5 ${
            activeTab === "cards" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <CreditCard className="h-4 w-4" />
          {t("expenses.tabs.cards")}
        </button>
        <button
          onClick={() => setActiveTab("trips")}
          className={`px-4 py-2 text-sm font-medium border-b-2 -mb-[2px] transition-all flex items-center gap-1.5 ${
            activeTab === "trips" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Plane className="h-4 w-4" />
          {t("expenses.tabs.trips")}
        </button>
        {isHr && (
          <button
            onClick={() => setActiveTab("settings")}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-[2px] transition-all flex items-center gap-1.5 ${
              activeTab === "settings" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Settings className="h-4 w-4" />
            {t("expenses.tabs.settings")}
          </button>
        )}
      </div>

      {/* Claims Tab content */}
      {activeTab === "claims" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map(({ key, label }) => {
              const count =
                key === "ALL"
                  ? (claimsData?.length ?? 0)
                  : (claimsData?.filter((c) => c.status === key).length ?? 0)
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
                    <span className={`rounded-full px-1.5 text-[10px] ${active ? "bg-primary-foreground/20" : "bg-muted"}`}>
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {loadingClaims ? (
            <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm">
              <TableSkeleton rows={8} cols={6} />
            </div>
          ) : claimsData.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
              <Receipt className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">{t("expenses.no_claims")}</p>
              {statusFilter === "ALL" && (
                <p className="text-xs text-muted-foreground mt-1 mb-4">
                  {t("expenses.get_started")}
                </p>
              )}
              {statusFilter === "ALL" && (
                <Button size="sm" onClick={() => setSheetOpen(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  {t("expenses.new_claim")}
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {claimsData.map((claim) => (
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
        </div>
      )}

      {/* Analytics tab */}
      {activeTab === "dashboard" && (
        <div className="space-y-6">
          {loadingAnalytics ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <>
              {/* KPIs */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                      {t("expenses.analytics.total_spend")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{fmtAmount(analytics?.totalSpend ?? 0)}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                      <TrendingUp className="h-3 w-3 text-emerald-500" />
                      Accumulated claims volume
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                      {t("expenses.analytics.violations_rate")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className={`text-2xl font-bold flex items-center gap-1.5 ${
                      (analytics?.policyViolationRate ?? 0) > 15 ? 'text-amber-600' : 'text-foreground'
                    }`}>
                      {analytics?.policyViolationRate ?? 0}%
                      {(analytics?.policyViolationRate ?? 0) > 0 && (
                        <AlertTriangle className="h-5 w-5 text-amber-500" />
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Non-compliant item count percent
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                      {t("expenses.analytics.violations_count")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-amber-600">{analytics?.violationsCount ?? 0}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Total flagged policy breaches
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
                      QuickBooks Sync status
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <span className={`inline-block h-2.5 w-2.5 rounded-full ${
                        analytics?.syncSettings?.status === 'CONNECTED' ? 'bg-green-500' : 'bg-gray-300'
                      }`} />
                      <span className="text-sm font-semibold">
                        {analytics?.syncSettings?.status === 'CONNECTED' ? 'Sync Connected' : 'Sync Offline'}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Last sync: {analytics?.syncSettings?.lastSyncAt ? fmtDate(analytics.syncSettings.lastSyncAt) : 'Never'}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Spend breakdowns */}
              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm font-bold">{t("expenses.analytics.spend_by_category")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {(!analytics?.byCategory || analytics.byCategory.length === 0) ? (
                      <p className="text-sm text-muted-foreground text-center py-6">No data available</p>
                    ) : (
                      analytics.byCategory.map((cat: any) => {
                        const totalAll = analytics.byCategory.reduce((sum: number, c: any) => sum + c.total, 0)
                        const pct = Math.round((cat.total / (totalAll || 1)) * 100)
                        return (
                          <div key={cat.category} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-medium">
                              <span>{cat.category}</span>
                              <span>{fmtAmount(cat.total)} ({pct}%)</span>
                            </div>
                            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        )
                      })
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm font-bold">{t("expenses.analytics.spend_by_dept")}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {(!analytics?.byDepartment || analytics.byDepartment.length === 0) ? (
                      <p className="text-sm text-muted-foreground text-center py-6">No data available</p>
                    ) : (
                      analytics.byDepartment.map((dept: any) => {
                        const totalAll = analytics.byDepartment.reduce((sum: number, d: any) => sum + d.total, 0)
                        const pct = Math.round((dept.total / (totalAll || 1)) * 100)
                        return (
                          <div key={dept.departmentName} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-medium">
                              <span>{dept.departmentName}</span>
                              <span>{fmtAmount(dept.total)} ({pct}%)</span>
                            </div>
                            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-indigo-505 bg-indigo-500" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        )
                      })
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* Corporate Cards Tab */}
      {activeTab === "cards" && (
        <div className="space-y-6">
          {cards.map((card: any) => (
            <div key={card.id} className="grid md:grid-cols-3 gap-6 items-start">
              {/* Credit Card mockup */}
              <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-xl p-6 shadow-lg relative overflow-hidden aspect-[1.58/1] flex flex-col justify-between max-w-sm">
                <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none">
                  <CreditCard className="h-48 w-48 -mr-10 -mb-10" />
                </div>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-slate-400">OrbitaHR Corp Card</p>
                    <p className="text-xs font-medium mt-0.5">{card.cardholderName}</p>
                  </div>
                  <Badge variant="outline" className="text-emerald-400 border-emerald-400 bg-emerald-950/20 text-[10px] font-semibold">
                    {card.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-lg tracking-widest font-mono">••••  ••••  ••••  {card.cardNumberLast4}</p>
                </div>
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[8px] uppercase tracking-widest text-slate-500">Card Issuer</p>
                    <p className="text-xs font-bold font-mono tracking-widest">{card.cardType}</p>
                  </div>
                  <div className="h-6 w-10 bg-amber-400/20 border border-amber-400/30 rounded" />
                </div>
              </div>

              {/* Transactions list */}
              <Card className="md:col-span-2">
                <CardHeader className="pb-3 border-b flex flex-row items-center justify-between">
                  <CardTitle className="text-sm font-bold">Recent Card Transactions</CardTitle>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => refetchTransactions()}>
                    <RefreshCw className="h-3.5 w-3.5" />
                  </Button>
                </CardHeader>
                <CardContent className="p-0">
                  {transactions.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-12">No recent corporate card transactions found</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("expenses.cards_view.merchant")}</TableHead>
                          <TableHead>{t("expenses.cards_view.date")}</TableHead>
                          <TableHead className="text-right">{t("expenses.cards_view.amount")}</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {transactions.map((tx: any) => (
                          <TableRow key={tx.id}>
                            <TableCell className="font-semibold text-sm">
                              {tx.merchant}
                              {tx.description && <span className="block text-xs font-normal text-muted-foreground">{tx.description}</span>}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">{fmtDate(tx.date)}</TableCell>
                            <TableCell className="text-right font-bold text-sm">{fmtAmount(tx.amount)}</TableCell>
                            <TableCell className="text-right">
                              {tx.isExpensed ? (
                                <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 text-xs font-normal">
                                  {t("expenses.cards_view.linked")}
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setLinkTxTarget(tx)
                                    if (draftClaimsOnly.length > 0) {
                                      setLinkTxClaimId(draftClaimsOnly[0].id)
                                    }
                                  }}
                                  className="h-7 text-xs"
                                >
                                  {t("expenses.cards_view.convert_to_expense")}
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      )}

      {/* Travel Trips Tab */}
      {activeTab === "trips" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">{t("expenses.trips_view.title")}</h2>
            <Button size="sm" onClick={() => setTripOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              {t("expenses.trips_view.new_trip")}
            </Button>
          </div>

          {trips.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
              <Plane className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-sm font-medium text-muted-foreground">No business trips logged</p>
              <p className="text-xs text-muted-foreground mt-1 mb-4">Group expense claims by business travel trips.</p>
              <Button size="sm" onClick={() => setTripOpen(true)}>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                {t("expenses.trips_view.new_trip")}
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {trips.map((trip: any) => (
                <Card key={trip.id} className="hover:shadow-sm">
                  <CardHeader className="pb-2 pt-4 px-4">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-bold">{trip.name}</CardTitle>
                      <Badge className="text-[10px]">{trip.status}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 space-y-2 text-xs text-muted-foreground">
                    {trip.purpose && (
                      <p className="italic text-foreground">"{trip.purpose}"</p>
                    )}
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>{fmtDate(trip.startDate)} - {fmtDate(trip.endDate)}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Policy & Sync Settings Tab */}
      {activeTab === "settings" && isHr && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Policy controls */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                <Settings className="h-4 w-4 text-primary" />
                {t("expenses.policies_settings.title")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Select Expense Category</Label>
                <Select value={selectedPolicyCategory} onValueChange={setSelectedPolicyCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Meals">Meals</SelectItem>
                    <SelectItem value="Travel">Travel</SelectItem>
                    <SelectItem value="Accommodation">Accommodation</SelectItem>
                    <SelectItem value="Software">Software</SelectItem>
                    <SelectItem value="Equipment">Equipment</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="policy-limit">{t("expenses.policies_settings.limit")} (USD)</Label>
                <Input
                  id="policy-limit"
                  type="number"
                  min="0"
                  value={policyLimit}
                  onChange={(e) => setPolicyLimit(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-between py-2 border-b">
                <div>
                  <Label className="text-sm font-medium">{t("expenses.policies_settings.receipt_req")}</Label>
                  <p className="text-xs text-muted-foreground">Trigger warnings if receipt is absent</p>
                </div>
                <input
                  type="checkbox"
                  checked={policyRequireReceipt}
                  onChange={(e) => setPolicyRequireReceipt(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
              </div>

              <div className="flex items-center justify-between py-2 border-b">
                <div>
                  <Label className="text-sm font-medium">Policy Active</Label>
                  <p className="text-xs text-muted-foreground">Enable evaluation of this limit</p>
                </div>
                <input
                  type="checkbox"
                  checked={policyActive}
                  onChange={(e) => setPolicyActive(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
              </div>

              <Button
                className="w-full mt-2"
                onClick={() => savePolicyMutation.mutate()}
                disabled={savePolicyMutation.isPending}
              >
                {savePolicyMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t("expenses.policies_settings.save_policy")}
              </Button>
            </CardContent>
          </Card>

          {/* Sync controls */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-bold flex items-center gap-1.5">
                <RefreshCw className="h-4 w-4 text-primary" />
                {t("expenses.accounting.title")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between border-b pb-4">
                <div>
                  <h3 className="font-semibold text-sm">QuickBooks Online</h3>
                  <p className="text-xs text-muted-foreground">Simulate claims synchronization status</p>
                </div>
                {syncSettings?.provider === 'QUICKBOOKS' && syncSettings?.status === 'CONNECTED' ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-green-500 border-green-500 bg-green-50">Connected</Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toggleSyncSettings.mutate({ provider: 'QUICKBOOKS', status: 'DISCONNECTED' })}
                    >
                      Disconnect
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => toggleSyncSettings.mutate({ provider: 'QUICKBOOKS', status: 'CONNECTED' })}
                  >
                    {t("expenses.accounting.connect_qbo")}
                  </Button>
                )}
              </div>

              <div className="flex items-center justify-between border-b pb-4">
                <div>
                  <h3 className="font-semibold text-sm">Xero Accounting</h3>
                  <p className="text-xs text-muted-foreground">Simulate sync with Xero general ledgers</p>
                </div>
                {syncSettings?.provider === 'XERO' && syncSettings?.status === 'CONNECTED' ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-green-500 border-green-500 bg-green-50">Connected</Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toggleSyncSettings.mutate({ provider: 'XERO', status: 'DISCONNECTED' })}
                    >
                      Disconnect
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => toggleSyncSettings.mutate({ provider: 'XERO', status: 'CONNECTED' })}
                  >
                    {t("expenses.accounting.connect_xero")}
                  </Button>
                )}
              </div>

              {syncSettings?.status === 'CONNECTED' && (
                <div className="pt-2">
                  <Button
                    className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white"
                    onClick={() => syncMutation.mutate()}
                    disabled={syncMutation.isPending}
                  >
                    <RefreshCw className={`h-4 w-4 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
                    {t("expenses.accounting.sync_now")}
                  </Button>
                  <p className="text-[10px] text-muted-foreground text-center mt-2">
                    Last Sync Run: {syncSettings.lastSyncAt ? fmtDate(syncSettings.lastSyncAt) : 'Never'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Link Card Tx dialog */}
      {linkTxTarget && (
        <Dialog open={!!linkTxTarget} onOpenChange={(v) => { if (!v) setLinkTxTarget(null) }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Convert Corporate Card Transaction</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2 text-sm">
              <div className="bg-slate-50 p-3 rounded-lg border">
                <div className="flex justify-between items-start">
                  <span className="font-bold text-slate-800">{linkTxTarget.merchant}</span>
                  <span className="font-bold text-slate-900">{fmtAmount(linkTxTarget.amount)}</span>
                </div>
                <span className="block text-xs text-muted-foreground mt-1">{fmtDate(linkTxTarget.date)}</span>
                {linkTxTarget.description && (
                  <p className="text-xs text-slate-500 mt-2">Note: {linkTxTarget.description}</p>
                )}
              </div>

              {draftClaimsOnly.length === 0 ? (
                <p className="text-xs text-destructive font-medium">
                  No draft claims found. Please create a draft claim first in the Claims tab.
                </p>
              ) : (
                <div className="space-y-1.5">
                  <Label>Link to Draft Claim</Label>
                  <Select value={linkTxClaimId} onValueChange={setLinkTxClaimId}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {draftClaimsOnly.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.title} ({fmtAmount(c.totalAmount)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setLinkTxTarget(null)}>
                {t("common.cancel")}
              </Button>
              <Button
                onClick={() => linkTxMutation.mutate()}
                disabled={draftClaimsOnly.length === 0 || linkTxMutation.isPending}
              >
                {linkTxMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Link & Convert
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* New Trip Dialog */}
      <Dialog open={tripOpen} onOpenChange={(v) => { if (!v) setTripOpen(false) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("expenses.trips_view.new_trip")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>{t("expenses.trips_view.trip_name")} *</Label>
              <Input
                placeholder="e.g. Annual Partner Summit 2026"
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("expenses.trips_view.purpose")}</Label>
              <Input
                placeholder="e.g. Sales alignment & presentations"
                value={tripPurpose}
                onChange={(e) => setTripPurpose(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Start Date *</Label>
                <Input
                  type="date"
                  value={tripStart}
                  onChange={(e) => setTripStart(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>End Date *</Label>
                <Input
                  type="date"
                  value={tripEnd}
                  onChange={(e) => setTripEnd(e.target.value)}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTripOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => createTripMutation.mutate()}
              disabled={createTripMutation.isPending || !tripName}
            >
              {createTripMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New claim sheet */}
      <NewClaimSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onCreated={invalidate}
        trips={trips}
      />

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("expenses.delete_claim_title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("expenses.delete_claim_desc", { title: deleteTarget?.title })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("common.delete")}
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
    <ProtectedRoute requiredRole={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
      <ClientOnly>
        <ExpensesContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
