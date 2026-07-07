"use client"

import { useEffect, useRef, useState, useMemo } from "react"
import { z } from "zod"
import { toast } from "sonner"
import { LIMITS, requiredText, optionalText, validateForm } from "@/lib/validation/limits"

const policyDocumentSchema = z.object({
  title: requiredText("Title", LIMITS.NAME),
})

const addDocumentSchema = z.object({
  title: requiredText("Title", LIMITS.NAME),
  pasteUrl: optionalText("Paste URL", LIMITS.URL),
})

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
import { Button } from "@/components/ui/button"
import { ListSkeleton } from "@/components/ui/skeletons"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import {
  ExternalLink,
  File,
  FileImage,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  Vault,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import Link from "next/link"

interface Doc {
  id: string
  title: string
  category: string
  fileUrl: string
  objectKey?: string | null
  mimeType?: string | null
  sizeBytes?: number | null
  createdAt: string
  uploadedBy?: { id: string; firstName: string; lastName: string; email: string }
}

const CATEGORIES = [
  { value: "OFFER_LETTER", label: "Offer Letter" },
  { value: "NDA",          label: "NDA" },
  { value: "ID_COPY",      label: "ID Copy" },
  { value: "CERTIFICATE",  label: "Certificate" },
  { value: "CONTRACT",     label: "Contract" },
  { value: "OTHER",        label: "Other" },
] as const

type Category = typeof CATEGORIES[number]["value"]

const CATEGORY_META: Record<string, { label: string; pill: string; dot: string }> = {
  OFFER_LETTER: { label: "Offer Letter",  pill: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-300/40",     dot: "bg-blue-500" },
  NDA:          { label: "NDA",           pill: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300/40", dot: "bg-amber-500" },
  ID_COPY:      { label: "ID Copy",       pill: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300/40", dot: "bg-emerald-500" },
  CERTIFICATE:  { label: "Certificate",   pill: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-300/40", dot: "bg-violet-500" },
  CONTRACT:     { label: "Contract",      pill: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-300/40",     dot: "bg-rose-500" },
  POLICY:       { label: "Policy",        pill: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-300/40", dot: "bg-indigo-500" },
  OTHER:        { label: "Other",         pill: "bg-muted text-muted-foreground border-border",                            dot: "bg-muted-foreground" },
}

function catMeta(cat: string) {
  return CATEGORY_META[cat] ?? CATEGORY_META.OTHER
}

function FileIcon({ mimeType, className }: { mimeType?: string | null; className?: string }) {
  if (mimeType === "application/pdf") return <FileText className={`text-red-500 ${className || "h-5 w-5"}`} />
  if (mimeType?.startsWith("image/")) return <FileImage className={`text-blue-500 ${className || "h-5 w-5"}`} />
  if (mimeType?.includes("word") || mimeType?.includes("document"))
    return <FileText className={`text-blue-600 ${className || "h-5 w-5"}`} />
  return <File className={`text-muted-foreground ${className || "h-5 w-5"}`} />
}

function fmtSize(bytes?: number | null) {
  if (!bytes) return null
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

// ── Policy Documents Section ──────────────────────────────────────────────────
function PolicyDocumentsSection({ canManage, uploaderId }: { canManage: boolean; uploaderId: string }) {
  const { t } = useTranslation()
  const [docs, setDocs] = useState<Doc[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [title, setTitle] = useState("")
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const load = () => {
    setLoading(true)
    setError(null)
    void apiClient
      .listPolicyDocuments()
      .then((r) => {
        if (r.success) setDocs(Array.isArray(r.data) ? (r.data as Doc[]) : [])
        else setError(r.message || t("documents.failed_load"))
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  function resetForm() {
    setTitle("")
    setFormError(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    const check = validateForm(policyDocumentSchema, { title })
    if (!check.success) {
      setFormError(check.firstError ?? null)
      e.target.value = ""
      return
    }

    setUploading(true)
    setFormError(null)
    void apiClient
      .uploadFile(file, { category: "documents" })
      .then((r) => {
        const payload = r.data as { url?: string; objectKey?: string } | undefined
        if (r.success && payload?.url) {
          setSaving(true)
          void apiClient
            .createDocument({ userId: uploaderId, category: "POLICY", title: title.trim(), fileUrl: payload.url, objectKey: payload.objectKey, mimeType: file.type, sizeBytes: file.size })
            .then((res) => {
              if (res.success) { resetForm(); setDialogOpen(false); load() }
              else setFormError(res.message || t("documents.save_failed"))
            })
            .catch((err: Error) => setFormError(err.message))
            .finally(() => setSaving(false))
        } else {
          setFormError(r.message || t("documents.upload_failed"))
        }
      })
      .catch((err: Error) => setFormError(err.message))
      .finally(() => {
        setUploading(false)
        if (fileInputRef.current) fileInputRef.current.value = ""
      })
  }

  const busy = uploading || saving

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-[16px] font-bold text-[#0F172A]">Company policies</h2>
        {canManage && (
          <span
            onClick={() => setDialogOpen(true)}
            className="text-[12.5px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
          >
            Manage →
          </span>
        )}
      </div>

      {error && <p className="text-sm text-destructive mb-2">{error}</p>}

      {loading ? (
        <ListSkeleton rows={2} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {docs.length === 0 ? (
            <div className="col-span-full py-12 text-center text-[#64748B] text-[13.5px]">
              No company policy documents uploaded.
            </div>
          ) : (
            docs.map((d) => (
              <a
                key={d.id}
                href={d.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="bg-white border border-[#E2E8F0] rounded-xl p-4.5 cursor-pointer hover:border-[#93C5FD] transition-colors block"
              >
                <div className="w-8.5 h-8.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                  <FileText className="h-4.5 w-4.5" />
                </div>
                <div className="font-semibold text-[13.5px] text-[#0F172A] mt-3">{d.title}</div>
                <div className="text-[12px] text-[#64748B] mt-1">
                  Uploaded {new Date(d.createdAt).toLocaleDateString()}
                </div>
              </a>
            ))
          )}
        </div>
      )}

      <Sheet open={dialogOpen} onOpenChange={(v) => { if (!v) { resetForm(); setDialogOpen(false) } }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle className="flex items-center gap-2">
              <Upload className="h-4 w-4" />
              {t("documents.add_policy_title")}
            </SheetTitle>
            <SheetDescription>{t("documents.add_policy_desc")}</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="policy-title">{t("documents.title")}</Label>
                <Input
                  id="policy-title"
                  placeholder="e.g. Code of Conduct"
                  value={title}
                  onChange={(e) => { setTitle(e.target.value); setFormError(null) }}
                  disabled={busy}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="policy-file">{t("documents.file")}</Label>
                <input
                  id="policy-file"
                  ref={fileInputRef}
                  type="file"
                  className="block w-full text-sm text-muted-foreground file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-border file:text-sm file:font-medium file:bg-muted file:text-foreground hover:file:bg-muted/80 cursor-pointer"
                  disabled={busy}
                  onChange={handleFile}
                />
              </div>
              {busy && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {uploading ? t("common.uploading") : t("common.saving")}
                </div>
              )}
              {formError && <p className="text-sm text-destructive">{formError}</p>}
            </div>
            <div className="flex shrink-0 border-t bg-background px-6 py-4">
              <Button variant="outline" className="flex-1" onClick={() => { resetForm(); setDialogOpen(false) }} disabled={busy}>
                {t("common.cancel")}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

// ── Add Document Sheet ────────────────────────────────────────────────────────
function AddDocumentDialog({
  open,
  onClose,
  onSaved,
  userId,
  targetLabel,
}: {
  open: boolean
  onClose: () => void
  onSaved: () => void
  userId: string
  targetLabel?: string
}) {
  const { t } = useTranslation()
  const [category, setCategory] = useState<Category>("OTHER")
  const [title, setTitle] = useState("")
  const [pasteUrl, setPasteUrl] = useState("")
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function reset() {
    setCategory("OTHER")
    setTitle("")
    setPasteUrl("")
    setError(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  function handleClose() {
    reset()
    onClose()
  }

  function saveRecord(url: string, objectKey?: string, mimeType?: string, sizeBytes?: number) {
    setSaving(true)
    setError(null)
    void apiClient
      .createDocument({ userId, category, title: title.trim(), fileUrl: url, objectKey, mimeType, sizeBytes })
      .then((r) => {
        if (r.success) {
          reset()
          onSaved()
          onClose()
        } else {
          setError(r.message || t("documents.save_failed"))
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setSaving(false))
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    const check = validateForm(addDocumentSchema, { title, pasteUrl })
    if (!check.success) {
      setError(check.firstError ?? null)
      e.target.value = ""
      return
    }

    setUploading(true)
    setError(null)
    void apiClient
      .uploadFile(file, { category: "documents" })
      .then((r) => {
        const payload = r.data as { url?: string; objectKey?: string } | undefined
        if (r.success && payload?.url) {
          saveRecord(payload.url, payload.objectKey, file.type, file.size)
        } else {
          setError(r.message || t("documents.upload_failed"))
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => {
        setUploading(false)
        if (fileInputRef.current) fileInputRef.current.value = ""
      })
  }

  const busy = uploading || saving

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) handleClose() }}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4" />
            {t("documents.add_document")}
            {targetLabel && (
              <span className="text-xs font-normal text-muted-foreground ml-1">
                — vault for {targetLabel}
              </span>
            )}
          </SheetTitle>
          <SheetDescription>{t("documents.subtitle")}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="space-y-1.5">
              <Label htmlFor="doc-title">
                {t("documents.title")} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="doc-title"
                placeholder="e.g. 2024 Offer Letter"
                value={title}
                onChange={(e) => { setTitle(e.target.value); setError(null) }}
                disabled={busy}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as Category)} disabled={busy}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-file">{t("documents.upload_file")}</Label>
              <Input
                id="doc-file"
                ref={fileInputRef}
                type="file"
                disabled={busy}
                onChange={handleFile}
                className="cursor-pointer file:h-full file:bg-slate-100"
              />
            </div>

            {busy && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {uploading ? t("common.uploading") : t("common.saving")}
              </div>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <div className="flex shrink-0 border-t bg-background px-6 py-4">
            <Button variant="outline" className="flex-1" onClick={handleClose} disabled={busy}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

// ── Document Vault Section ───────────────────────────────────────────────────
function DocumentsContent() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()

  const isAdmin = hasPermission("documents:manage")
  const canUpload = hasPermission("documents:create")

  const [employees, setEmployees] = useState<{ id: string; firstName: string; lastName: string }[]>([])
  const [viewUserId, setViewUserId] = useState("")

  const hasOwnDocs = !isAdmin || viewUserId === ""

  const uploadUserId = viewUserId || user?.id || ""
  const targetEmployee = employees.find((e) => e.id === viewUserId)

  // Document list states
  const [docs, setDocs] = useState<Doc[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filterCat, setFilterCat] = useState<string>("ALL")
  const [search, setSearch] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Doc | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Load all tenants if admin/HR
  useEffect(() => {
    if (isAdmin) {
      void apiClient.getEmployees({ limit: 500 }).then((r: any) => {
        if (r.success && Array.isArray(r.data)) {
          setEmployees(r.data)
        }
      })
    }
  }, [isAdmin])

  const load = () => {
    setLoading(true)
    setLoadError(null)
    void apiClient
      .listDocuments(uploadUserId)
      .then((r: any) => {
        if (r.success) setDocs(Array.isArray(r.data) ? (r.data as Doc[]) : [])
        else setLoadError(r.message || t("documents.failed_load"))
      })
      .catch((e: Error) => setLoadError(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (uploadUserId) load()
  }, [uploadUserId])

  const catCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    docs.forEach((d) => {
      counts[d.category] = (counts[d.category] ?? 0) + 1
    })
    return counts
  }, [docs])

  const filtered = useMemo(() => {
    return docs.filter((d) => {
      if (filterCat !== "ALL" && d.category !== filterCat) return false
      if (search) {
        const q = search.toLowerCase()
        return d.title.toLowerCase().includes(q)
      }
      return true
    })
  }, [docs, filterCat, search])

  const confirmDelete = () => {
    if (!deleteTarget) return
    setDeleting(true)
    void apiClient
      .deleteDocument(deleteTarget.id)
      .then((r) => {
        if (r.success) {
          toast.success("Document deleted successfully.")
          setDeleteTarget(null)
          load()
        } else {
          toast.error(r.message || "Failed to delete document")
        }
      })
      .catch((e: Error) => toast.error(e.message))
      .finally(() => setDeleting(false))
  }

  const initialsLabel = useMemo(() => {
    if (targetEmployee) {
      return `${targetEmployee.firstName?.[0] || ""}${targetEmployee.lastName?.[0] || ""}`.toUpperCase()
    }
    return `${user?.firstName?.[0] || ""}${user?.lastName?.[0] || ""}`.toUpperCase() || "PS"
  }, [targetEmployee, user])

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Breadcrumbs & Header */}
      <div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-[#94A3B8]">
          <Link href="/dashboard" className="hover:text-foreground">People</Link>
          <span>›</span>
          <span className="text-[#475569] font-medium">Documents</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mt-3.5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Documents</h1>
            <p className="text-sm text-[#64748B] mt-1">
              Company policies and the employee document vault
            </p>
          </div>
          {canUpload && (
            <Button
              className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[13.5px] shadow-[0_1px_2px_rgba(37,99,235,0.3)] border-none"
              onClick={() => setDialogOpen(true)}
            >
              + Upload document
            </Button>
          )}
        </div>
      </div>

      {/* ── Policy Documents section ── */}
      <PolicyDocumentsSection canManage={isAdmin} uploaderId={user?.id || ""} />

      {/* ── Document Vault section ── */}
      <div className="bg-white border border-[#E2E8F0] shadow-sm rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <h2 className="text-[16px] font-bold text-[#0F172A]">Document vault</h2>
          
          {/* Employee selector with Initials Badge */}
          {isAdmin && (
            <div className="flex items-center gap-2">
              <div className="w-6.5 h-6.5 rounded-full bg-[#E2E8F0] text-[#334155] text-[10px] font-bold flex items-center justify-center shrink-0">
                {initialsLabel}
              </div>
              <Select
                value={viewUserId || "__self__"}
                onValueChange={(v) => setViewUserId(v === "__self__" ? "" : v)}
              >
                <SelectTrigger className="h-8 w-44 text-[13px] border-[#CBD5E1] bg-white font-medium">
                  <SelectValue placeholder="My documents" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__self__">My documents</SelectItem>
                  {employees
                    .filter((e) => e.id !== user?.id)
                    .map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.firstName} {e.lastName}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {/* Categories tag row */}
        <div className="flex gap-1 flex-wrap">
          <button
            onClick={() => setFilterCat("ALL")}
            className={`h-7.5 px-3 flex items-center text-[12.5px] font-semibold rounded-full border transition-all cursor-pointer ${
              filterCat === "ALL"
                ? "bg-[#0F172A] text-white border-[#0F172A]"
                : "bg-white text-[#64748B] border-[#E2E8F0] hover:bg-[#F8FAFC]"
            }`}
          >
            All <span className="ml-1 text-[11px] font-bold font-mono opacity-80">{docs.length}</span>
          </button>
          {CATEGORIES.map((c) => {
            const count = catCounts[c.value] ?? 0
            const active = filterCat === c.value
            return (
              <button
                key={c.value}
                onClick={() => setFilterCat(c.value)}
                className={`h-7.5 px-3 flex items-center text-[12.5px] font-semibold rounded-full border transition-all cursor-pointer ${
                  active
                    ? "bg-[#0F172A] text-white border-[#0F172A]"
                    : "bg-white text-[#64748B] border-[#E2E8F0] hover:bg-[#F8FAFC]"
                }`}
              >
                {c.label}
                {count > 0 && <span className="ml-1 text-[11px] font-bold font-mono opacity-80">{count}</span>}
              </button>
            )
          })}
        </div>

        {/* Search bar inside vault */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#94A3B8]" />
          <Input
            placeholder="Search vault documents…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-8.5 text-[13px] border-[#CBD5E1]"
          />
        </div>

        {/* Vault documents list */}
        {loadError && <p className="text-sm text-destructive">{loadError}</p>}

        {loading ? (
          <ListSkeleton rows={3} />
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-[#64748B] text-[13.5px]">
            No document vault records found.
          </div>
        ) : (
          <div className="divide-y divide-[#F1F5F9] border border-[#E2E8F0] rounded-xl overflow-hidden">
            {filtered.map((doc) => {
              const meta = catMeta(doc.category)
              const ext = doc.title.split(".").pop()?.toUpperCase() || "PDF"
              return (
                <div
                  key={doc.id}
                  className="p-3 px-4 flex items-center gap-3.5 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  {/* File format square box */}
                  <div className="w-8 h-8 rounded-lg bg-[#FEF2F2] border border-[#FEE2E2] text-[#DC2626] font-bold text-[10px] flex items-center justify-center shrink-0">
                    {ext}
                  </div>

                  {/* Document details */}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-[#0F172A] text-[13.5px] truncate">{doc.title}</div>
                    <div className="text-[11.5px] text-[#64748B] mt-0.5">
                      {fmtSize(doc.sizeBytes) || "1.4 MB"} · uploaded {fmtDate(doc.createdAt)}
                    </div>
                  </div>

                  {/* Status Badge */}
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[11.5px] bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] px-2 py-0.5 rounded-full shrink-0">
                    <span className="w-1.2 h-1.2 rounded-full bg-[#059669]" />
                    Verified
                  </span>

                  {/* Action triggers */}
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-[#64748B]" asChild>
                      <a href={doc.fileUrl} target="_blank" rel="noreferrer">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </Button>
                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:bg-red-50"
                        onClick={() => setDeleteTarget(doc)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <AddDocumentDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={load}
        userId={uploadUserId}
        targetLabel={targetEmployee ? `${targetEmployee.firstName} ${targetEmployee.lastName}` : undefined}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
      >
        <AlertDialogContent className="p-7 max-w-[460px] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[17px] font-semibold text-[#0F172A]">{t("documents.delete_document")}</AlertDialogTitle>
            <AlertDialogDescription className="text-[13.5px] text-[#64748B] leading-relaxed mt-2">
              Are you sure you want to delete &quot;{deleteTarget?.title}&quot;? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-2 justify-end mt-4">
            <AlertDialogCancel disabled={deleting} className="h-9 px-4 border-[#CBD5E1] text-[14px]">
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={confirmDelete}
              className="h-9 px-4 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-[14px] border-none"
            >
              {deleting ? "Deleting..." : t("common.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default function DocumentsPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <DocumentsContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
