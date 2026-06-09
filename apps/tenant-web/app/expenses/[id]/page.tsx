"use client"

import { useRef, useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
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
import { DetailPageSkeleton } from "@/components/ui/skeletons"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { z } from "zod"
import { LIMITS, requiredText, validateForm } from "@/lib/validation/limits"
import {
  ArrowLeft,
  CheckCircle2,
  CircleDashed,
  Clock,
  DollarSign,
  ExternalLink,
  Loader2,
  Paperclip,
  Plus,
  Receipt,
  Send,
  Trash2,
  XCircle,
  AlertTriangle,
  RefreshCw
} from "lucide-react"

const expenseItemSchema = z.object({
  description: requiredText("Description", LIMITS.SHORT),
  amount: z.coerce.number({ invalid_type_error: "Amount must be a number" })
    .min(0.01, "Amount must be greater than 0")
    .max(LIMITS.MONEY_MAX, "Amount is too large"),
  date: requiredText("Date", LIMITS.TINY),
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

function fmtDate(iso: string) {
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
  DRAFT:     { labelKey: "expenses.status.draft",     badgeCls: "bg-gray-100 text-gray-700 border-gray-200",        Icon: CircleDashed },
  SUBMITTED: { labelKey: "expenses.status.submitted", badgeCls: "bg-blue-100 text-blue-700 border-blue-200",         Icon: Clock        },
  APPROVED:  { labelKey: "expenses.status.approved",  badgeCls: "bg-green-100 text-green-700 border-green-200",       Icon: CheckCircle2 },
  REJECTED:  { labelKey: "expenses.status.rejected",  badgeCls: "bg-red-100 text-red-700 border-red-200",             Icon: XCircle      },
  PAID:      { labelKey: "expenses.status.paid",      badgeCls: "bg-emerald-100 text-emerald-700 border-emerald-200", Icon: DollarSign   },
}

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

const ITEM_CATEGORIES = [
  { value: "Travel",        labelKey: "expenses.categories.travel"        },
  { value: "Meals",         labelKey: "expenses.categories.meals"         },
  { value: "Accommodation", labelKey: "expenses.categories.accommodation" },
  { value: "Equipment",     labelKey: "expenses.categories.equipment"     },
  { value: "Software",      labelKey: "expenses.categories.software"      },
  { value: "Per Diem",      labelKey: "expenses.per_diem.title"           },
  { value: "Other",         labelKey: "expenses.categories.other"         },
] as const

// ── Add Item Dialog ────────────────────────────────────────────────────────────

function AddItemDialog({
  open,
  onClose,
  claimId,
  onAdded,
}: {
  open: boolean
  onClose: () => void
  claimId: string
  onAdded: () => void
}) {
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [desc, setDesc] = useState("")
  const [amount, setAmount] = useState("")
  const [category, setCategory] = useState<string>("Other")
  const [date, setDate] = useState(new Date().toISOString().split("T")[0])
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [receiptName, setReceiptName] = useState<string | null>(null)

  // OCR scanning state
  const [ocrScanning, setOcrScanning] = useState(false)

  // Per Diem states
  const [perDiemTierId, setPerDiemTierId] = useState("tier-domestic")
  const [perDiemDays, setPerDiemDays] = useState("1")

  const { data: perDiemTiers = [] } = useQuery({
    queryKey: ["per-diem-tiers"],
    queryFn: async () => {
      const res = await apiClient.getPerDiemTiers()
      return res.success ? res.data : []
    },
    enabled: open
  })

  function reset() {
    setDesc("")
    setAmount("")
    setCategory("Other")
    setDate(new Date().toISOString().split("T")[0])
    setReceiptUrl(null)
    setReceiptName(null)
    setErr(null)
    setPerDiemTierId("tier-domestic")
    setPerDiemDays("1")
    setOcrScanning(false)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  // Handle Per Diem calculation
  useEffect(() => {
    if (category === "Per Diem" && perDiemTiers.length > 0) {
      const match = perDiemTiers.find((t: any) => t.id === perDiemTierId)
      if (match) {
        const total = Number(match.rate) * Number(perDiemDays)
        setAmount(String(total))
        setDesc(`Per Diem: ${match.name} - ${perDiemDays} days`)
      }
    }
  }, [category, perDiemTierId, perDiemDays, perDiemTiers])

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setErr(null)
    setOcrScanning(true)
    try {
      const res = await apiClient.uploadFile(file, { category: "documents" })
      const payload = res.data as { url?: string; objectKey?: string } | undefined
      if (res.success && payload?.url) {
        setReceiptUrl(payload.url)
        setReceiptName(file.name)
        toast.success(t("expenses.toast.receipt_uploaded"))

        // Simulate receipt OCR scan
        const ocrRes = await apiClient.ocrReceiptUpload(file.name)
        if (ocrRes.success && ocrRes.data) {
          const ocr = ocrRes.data
          setDesc(ocr.description)
          setAmount(String(ocr.amount))
          setCategory(ocr.category)
          if (ocr.date) {
            setDate(new Date(ocr.date).toISOString().split("T")[0])
          }
          toast.success(t("expenses.ocr.ocr_success"))
        }
      } else {
        setErr(res.message || t("expenses.toast.upload_failed"))
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : t("expenses.toast.upload_failed"))
    } finally {
      setUploading(false)
      setOcrScanning(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const validation = validateForm(expenseItemSchema, { description: desc, amount, date })
    if (!validation.success || !validation.data) {
      setErr(validation.firstError || "Invalid input")
      return
    }
    const amountNum = validation.data.amount
    setSaving(true)
    setErr(null)
    try {
      const res = await apiClient.addExpenseItem(claimId, {
        description: desc.trim(),
        amount: amountNum,
        category,
        date,
        receiptUrl: receiptUrl ?? undefined,
      })
      if (res.success) {
        toast.success(t("expenses.toast.item_added"))
        reset()
        onAdded()
        onClose()
      } else {
        setErr(res.message || t("expenses.toast.failed_add_item"))
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : t("expenses.toast.failed_add_item"))
    } finally {
      setSaving(false)
    }
  }

  const busy = uploading || saving || ocrScanning

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose() } }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            {t("expenses.add_item_title")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Category */}
          <div className="space-y-1.5">
            <Label>{t("expenses.category")}</Label>
            <Select value={category} onValueChange={setCategory} disabled={busy}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ITEM_CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {t(c.labelKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <Label htmlFor="item-desc">
              {t("common.description")} <span className="text-destructive">*</span>
            </Label>
            <Input
              id="item-desc"
              placeholder={t("expenses.placeholders.item_description")}
              value={desc}
              onChange={(e) => { setDesc(e.target.value); setErr(null) }}
              disabled={busy || category === "Per Diem"}
            />
          </div>

          {/* Per Diem specific controls */}
          {category === "Per Diem" && (
            <div className="grid grid-cols-2 gap-3 p-3 bg-indigo-50 border border-indigo-100 rounded-lg">
              <div className="space-y-1.5">
                <Label>{t("expenses.per_diem.location")}</Label>
                <Select value={perDiemTierId} onValueChange={setPerDiemTierId} disabled={busy}>
                  <SelectTrigger className="bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {perDiemTiers.map((tier: any) => (
                      <SelectItem key={tier.id} value={tier.id}>
                        {tier.name} (${tier.rate}/d)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="per-diem-days">{t("expenses.per_diem.days")}</Label>
                <Input
                  id="per-diem-days"
                  type="number"
                  min="1"
                  value={perDiemDays}
                  onChange={(e) => setPerDiemDays(e.target.value)}
                  disabled={busy}
                  className="bg-white"
                />
              </div>
            </div>
          )}

          {/* Amount + Date row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="item-amount">
                {t("expenses.amount_usd")} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="item-amount"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => { setAmount(e.target.value); setErr(null) }}
                disabled={busy || category === "Per Diem"}
              />
              {category === "Per Diem" && (
                <span className="text-[10px] text-muted-foreground italic">
                  {t("expenses.per_diem.auto_calc")}
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-date">
                {t("common.date")} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="item-date"
                type="date"
                value={date}
                onChange={(e) => { setDate(e.target.value); setErr(null) }}
                disabled={busy}
              />
            </div>
          </div>

          {/* Receipt upload / OCR */}
          {category !== "Per Diem" && (
            <div className="space-y-1.5 border-t pt-3">
              <Label htmlFor="item-receipt">{t("expenses.receipt_optional")}</Label>
              {receiptUrl ? (
                <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
                  <Paperclip className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="truncate flex-1 text-xs">{receiptName ?? t("expenses.receipt")}</span>
                  <a
                    href={receiptUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary hover:underline text-xs flex items-center gap-1"
                  >
                    {t("common.view")} <ExternalLink className="h-3 w-3" />
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5 text-muted-foreground hover:text-destructive"
                    aria-label="Remove receipt"
                    onClick={() => { setReceiptUrl(null); setReceiptName(null) }}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <div className="space-y-1">
                  <Input
                    id="item-receipt"
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf"
                    disabled={busy}
                    onChange={handleFile}
                    className="cursor-pointer file:cursor-pointer file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1 file:text-sm file:font-medium file:text-primary hover:file:bg-primary/20"
                  />
                  <p className="text-xs text-muted-foreground">{t("expenses.receipt_hint")}</p>
                </div>
              )}
              {ocrScanning && (
                <div className="flex items-center gap-2 text-xs text-indigo-600 bg-indigo-50 border border-indigo-100 p-2 rounded-lg mt-1 font-medium animate-pulse">
                  <RefreshCw className="h-4 w-4 animate-spin shrink-0" />
                  {t("expenses.ocr.ocr_processing")}
                </div>
              )}
              {uploading && !ocrScanning && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("expenses.uploading_receipt")}
                </div>
              )}
            </div>
          )}

          {err && <p className="text-sm text-destructive">{err}</p>}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => { reset(); onClose() }} disabled={busy}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={busy}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("expenses.add_item_title")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Content ──────────────────────────────────────────────────────────────

function ExpenseDetailContent() {
  const { t } = useTranslation()
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()
  const user = useUser()
  const claimId = params.id

  const [addOpen, setAddOpen] = useState(false)
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const { data: claim, isLoading, error } = useQuery<ExpenseClaim>({
    queryKey: ["expense", claimId],
    queryFn: async () => {
      const res = await apiClient.getExpenseClaim(claimId)
      if (!res.success) throw new Error(res.message || t("expenses.toast.failed_load"))
      return res.data as ExpenseClaim
    },
    enabled: !!claimId,
  })

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ["expense", claimId] })
    void queryClient.invalidateQueries({ queryKey: ["expenses"] })
    void queryClient.invalidateQueries({ queryKey: ["expenses-analytics"] })
  }

  const removeItemMutation = useMutation({
    mutationFn: (itemId: string) => apiClient.removeExpenseItem(claimId, itemId),
    onSuccess: () => { toast.success(t("expenses.toast.item_removed")); setDeleteItemId(null); invalidate() },
    onError: (e: Error) => toast.error(e.message || t("expenses.toast.failed_remove_item")),
  })

  async function handleSubmit() {
    setSubmitting(true)
    try {
      const res = await apiClient.submitExpenseClaim(claimId)
      if (res.success) {
        toast.success(t("expenses.toast.submitted"))
        void queryClient.invalidateQueries({ queryKey: ["expenses"] })
        router.push("/expenses")
      } else {
        toast.error(res.message || t("expenses.toast.failed_submit"))
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : t("expenses.toast.failed_submit"))
    } finally {
      setSubmitting(false)
    }
  }

  const isDraft = claim?.status === "DRAFT"
  const isOwner = claim?.userId === user?.id
  const canEdit = isDraft && isOwner

  if (isLoading) {
    return <DetailPageSkeleton />
  }

  if (error || !claim) {
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-destructive mb-3">
          {error instanceof Error ? error.message : t("expenses.toast.not_found")}
        </p>
        <Button variant="outline" onClick={() => router.push("/expenses")}>
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          {t("expenses.back_to_expenses")}
        </Button>
      </div>
    )
  }

  const total = claim.items.reduce((sum, item) => sum + Number(item.amount), 0)
  const hasClaimViolations = claim.items.some(item => item.isViolated)

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <button
          onClick={() => router.push("/expenses")}
          className="hover:text-foreground transition-colors flex items-center gap-1"
        >
          <Receipt className="h-3.5 w-3.5" />
          {t("sidebar.expenses")}
        </button>
        <span>/</span>
        <span className="text-foreground font-medium truncate max-w-xs">{claim.title}</span>
      </nav>

      {/* Claim Header */}
      <Card className={`${hasClaimViolations ? 'border-amber-300 bg-amber-50/10' : ''}`}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <CardTitle className="text-lg flex items-center gap-2">
                {claim.title}
                {hasClaimViolations && (
                  <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 text-xs font-semibold">
                    Policy Warnings Detected
                  </Badge>
                )}
              </CardTitle>
              {claim.description && (
                <p className="text-sm text-muted-foreground mt-1">{claim.description}</p>
              )}
              {claim.travelTrip && (
                <p className="text-xs text-indigo-600 bg-indigo-50 font-medium px-2 py-0.5 rounded w-max mt-2">
                  ✈️ Linked Business Trip: {claim.travelTrip.name}
                </p>
              )}
            </div>
            <StatusBadge status={claim.status} />
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm border-t border-dashed pt-3 mt-1">
            <div>
              <span className="text-muted-foreground">{t("expenses.total")}: </span>
              <span className="font-semibold text-lg">{fmtAmount(total)}</span>
            </div>
            <div>
              <span className="text-muted-foreground">{t("expenses.items")}: </span>
              <span className="font-medium">{claim.items.length}</span>
            </div>
            {claim.submittedAt && (
              <div>
                <span className="text-muted-foreground">{t("expenses.submitted")}: </span>
                <span className="font-medium">{fmtDate(claim.submittedAt)}</span>
              </div>
            )}
            {claim.reviewedAt && (
              <div>
                <span className="text-muted-foreground">{t("expenses.reviewed")}: </span>
                <span className="font-medium">{fmtDate(claim.reviewedAt)}</span>
              </div>
            )}
            {claim.paidAt && (
              <div>
                <span className="text-muted-foreground">{t("expenses.paid")}: </span>
                <span className="font-medium">{fmtDate(claim.paidAt)}</span>
              </div>
            )}
          </div>
          {claim.reviewNotes && (
            <p className="mt-3 text-sm text-destructive bg-destructive/10 rounded px-2 py-1.5">
              <span className="font-medium">{t("expenses.review_notes")}:</span> {claim.reviewNotes}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Items Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">{t("expenses.expense_items")}</h2>
          {canEdit && (
            <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              {t("expenses.add_item_title")}
            </Button>
          )}
        </div>

        {claim.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 border border-dashed border-border/80 rounded-xl bg-card text-card-foreground shadow-sm text-center">
            <Receipt className="h-8 w-8 text-muted-foreground/30 mb-2" />
            <p className="text-sm font-medium text-muted-foreground">{t("expenses.no_items")}</p>
            {canEdit && (
              <>
                <p className="text-xs text-muted-foreground mt-1 mb-3">
                  {t("expenses.add_items_desc")}
                </p>
                <Button size="sm" onClick={() => setAddOpen(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  {t("expenses.add_item_title")}
                </Button>
              </>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>{t("common.description")}</TableHead>
                  <TableHead>{t("expenses.category")}</TableHead>
                  <TableHead>{t("common.date")}</TableHead>
                  <TableHead className="text-right">{t("common.amount")}</TableHead>
                  <TableHead>{t("expenses.receipt")}</TableHead>
                  {canEdit && <TableHead className="w-10" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {claim.items.map((item) => (
                  <TableRow key={item.id} className={item.isViolated ? 'bg-amber-50/5' : ''}>
                    <TableCell className="font-medium text-sm">
                      {item.description}
                      {item.isViolated && item.violations && item.violations.length > 0 && (
                        <div className="mt-1.5 space-y-1 bg-amber-50 border border-amber-200 text-[10px] text-amber-800 p-2 rounded max-w-lg">
                          <div className="flex items-center gap-1 font-semibold">
                            <AlertTriangle className="h-3 w-3 text-amber-600 shrink-0" />
                            Policy Warning:
                          </div>
                          {item.violations.map((v, i) => (
                            <span key={i} className="block">• {v}</span>
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs text-muted-foreground border-border bg-white">
                        {item.category}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                      {fmtDate(item.date)}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-sm">
                      {fmtAmount(item.amount)}
                    </TableCell>
                    <TableCell>
                      {item.receiptUrl ? (
                        <a
                          href={item.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          <Paperclip className="h-3 w-3" />
                          {t("common.view")}
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          aria-label="Delete item"
                          onClick={() => setDeleteItemId(item.id)}
                          disabled={removeItemMutation.isPending && deleteItemId === item.id}
                        >
                          {removeItemMutation.isPending && deleteItemId === item.id
                            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            : <Trash2 className="h-3.5 w-3.5" />}
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-2.5">
              <span className="text-sm font-medium text-muted-foreground">{t("expenses.total")}</span>
              <span className="text-base font-bold">{fmtAmount(total)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Action Bar */}
      <div className="flex items-center gap-3 pt-2">
        <Button variant="outline" onClick={() => router.push("/expenses")}>
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          {t("expenses.back_to_expenses")}
        </Button>
        {canEdit && claim.items.length > 0 && (
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
            {t("expenses.submit_for_approval")}
          </Button>
        )}
      </div>

      {/* Add Item Dialog */}
      <AddItemDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        claimId={claimId}
        onAdded={invalidate}
      />

      {/* Delete Item Confirmation */}
      <AlertDialog open={!!deleteItemId} onOpenChange={(v) => { if (!v) setDeleteItemId(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("expenses.remove_item_title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("expenses.remove_item_desc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeItemMutation.isPending}>
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={removeItemMutation.isPending}
              onClick={() => deleteItemId && removeItemMutation.mutate(deleteItemId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {removeItemMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("expenses.remove")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default function ExpenseDetailPage() {
  return (
    <ProtectedRoute requiredRole={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
      <ClientOnly>
        <ExpenseDetailContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
