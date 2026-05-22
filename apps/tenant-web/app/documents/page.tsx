"use client"

import { useEffect, useRef, useState } from "react"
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

// ── Types ─────────────────────────────────────────────────────────────────────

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

// ── Constants ─────────────────────────────────────────────────────────────────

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

function FileIcon({ mimeType }: { mimeType?: string | null }) {
  if (!mimeType) return <File className="h-5 w-5 text-muted-foreground" />
  if (mimeType === "application/pdf") return <FileText className="h-5 w-5 text-red-500" />
  if (mimeType.startsWith("image/")) return <FileImage className="h-5 w-5 text-blue-500" />
  if (mimeType.includes("word") || mimeType.includes("document"))
    return <FileText className="h-5 w-5 text-blue-600" />
  return <File className="h-5 w-5 text-muted-foreground" />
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
        else setError(r.message || "Failed to load policy documents")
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
              else setFormError(res.message || "Save failed")
            })
            .catch((err: Error) => setFormError(err.message))
            .finally(() => setSaving(false))
        } else {
          setFormError(r.message || "Upload failed")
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
    <div className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-indigo-500" />
          <h2 className="text-base font-semibold">Company Policies</h2>
          {docs.length > 0 && (
            <span className="text-xs font-medium bg-muted px-1.5 py-0.5 rounded-full">{docs.length}</span>
          )}
        </div>
        {canManage && (
          <Button size="sm" variant="outline" onClick={() => setDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Add policy
          </Button>
        )}
      </div>

      {error && <p className="text-sm text-destructive mb-2">{error}</p>}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading policies…
        </div>
      ) : docs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/20 py-8 text-center">
          <FileText className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
          <p className="text-sm text-muted-foreground">No company policies published yet</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border">
          {docs.map((doc) => (
            <div key={doc.id} className="group flex items-center gap-3 px-4 py-3 hover:bg-muted/40 transition-colors">
              <div className="flex-shrink-0 flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/10">
                <FileText className="h-5 w-5 text-indigo-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{doc.title}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
                  <span className="text-xs text-muted-foreground">{fmtDate(doc.createdAt)}</span>
                  {fmtSize(doc.sizeBytes) && <span className="text-xs text-muted-foreground">{fmtSize(doc.sizeBytes)}</span>}
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" asChild>
                  <a href={doc.fileUrl} target="_blank" rel="noreferrer" title="Open">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Sheet open={dialogOpen} onOpenChange={(v) => { if (!v) { resetForm(); setDialogOpen(false) } }}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle className="flex items-center gap-2">
              <Upload className="h-4 w-4" />
              Add policy document
            </SheetTitle>
            <SheetDescription>Upload a company policy file. Saving starts when you choose a file.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="policy-title">Title</Label>
                <Input
                  id="policy-title"
                  placeholder="e.g. Code of Conduct"
                  value={title}
                  onChange={(e) => { setTitle(e.target.value); setFormError(null) }}
                  disabled={busy}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="policy-file">File</Label>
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
                  {uploading ? "Uploading…" : "Saving…"}
                </div>
              )}
              {formError && <p className="text-sm text-destructive">{formError}</p>}
            </div>
            <div className="flex shrink-0 border-t bg-background px-6 py-4">
              <Button variant="outline" className="flex-1" onClick={() => { resetForm(); setDialogOpen(false) }} disabled={busy}>
                Cancel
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
          setError(r.message || "Save failed")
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
          setError(r.message || "Upload failed")
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => {
        setUploading(false)
        if (fileInputRef.current) fileInputRef.current.value = ""
      })
  }

  function handleUrlSave() {
    const check = validateForm(addDocumentSchema, { title, pasteUrl })
    if (!check.success) {
      setError(check.firstError ?? null)
      return
    }
    saveRecord(pasteUrl.trim())
  }

  const busy = uploading || saving

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) handleClose() }}>
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4" />
            Add document
            {targetLabel && (
              <span className="text-xs font-normal text-muted-foreground ml-1">
                — for {targetLabel}
              </span>
            )}
          </SheetTitle>
          <SheetDescription>Upload a file or paste a URL for this document record.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* Title */}
          <div className="space-y-1.5">
            <Label htmlFor="doc-title">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="doc-title"
              placeholder="e.g. 2024 Offer Letter"
              value={title}
              onChange={(e) => { setTitle(e.target.value); setError(null) }}
              disabled={busy}
            />
          </div>

          {/* Category */}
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

          {/* File upload */}
          <div className="space-y-1.5">
            <Label htmlFor="doc-file">Upload file</Label>
            <Input
              id="doc-file"
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.gif,.webp"
              disabled={busy || !title.trim()}
              onChange={handleFile}
              className="cursor-pointer file:cursor-pointer file:mr-3 file:rounded-md file:border-0 file:bg-primary/10 file:px-3 file:py-1 file:text-sm file:font-medium file:text-primary hover:file:bg-primary/20"
            />
            <p className="text-xs text-muted-foreground">PDF, Word, or images — up to 10 MB.</p>
          </div>

          {/* URL paste */}
          <div className="border-t border-border pt-3 space-y-1.5">
            <Label htmlFor="doc-url">Or paste a URL</Label>
            <div className="flex gap-2">
              <Input
                id="doc-url"
                placeholder="https://…"
                value={pasteUrl}
                onChange={(e) => { setPasteUrl(e.target.value); setError(null) }}
                disabled={busy}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!title.trim() || !pasteUrl.trim() || busy}
                onClick={handleUrlSave}
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </div>

          {uploading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Uploading…
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <div className="flex shrink-0 border-t bg-background px-6 py-4">
            <Button variant="outline" className="flex-1" onClick={handleClose} disabled={busy}>
              Cancel
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

function DocumentsContent() {
  const user = useUser()
  const isAdmin = user?.role === "ADMIN"
  const isHR = user?.role === "HR"
  const isHrAdmin = isAdmin || isHR
  // Admin has no personal documents — they must select an employee
  const hasOwnDocs = !isAdmin

  const [docs, setDocs] = useState<Doc[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // Filters
  const [search, setSearch] = useState("")
  const [filterCat, setFilterCat] = useState<"ALL" | Category>("ALL")

  // Upload dialog
  const [dialogOpen, setDialogOpen] = useState(false)

  // HR/Admin employee picker (admin starts with no selection)
  const [viewUserId, setViewUserId] = useState<string>("")
  const [employees, setEmployees] = useState<{ id: string; firstName: string; lastName: string }[]>([])

  // Delete
  const [deleteTarget, setDeleteTarget] = useState<Doc | null>(null)
  const [deleting, setDeleting] = useState(false)

  const targetUserId = isHrAdmin && viewUserId ? viewUserId : undefined
  const targetEmployee = viewUserId ? employees.find((e) => e.id === viewUserId) : null
  // Admin can only upload when viewing a specific employee; everyone else can always upload
  const canUpload = hasOwnDocs || !!viewUserId

  const load = () => {
    // Admin with no employee selected — show empty state without a fetch
    if (isAdmin && !viewUserId) {
      setDocs([])
      setLoading(false)
      return
    }
    setLoadError(null)
    setLoading(true)
    void apiClient
      .listDocuments(targetUserId)
      .then((r) => {
        if (r.success) setDocs(Array.isArray(r.data) ? (r.data as Doc[]) : [])
        else setLoadError(r.message || "Failed to load documents")
      })
      .catch((e: Error) => setLoadError(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [viewUserId])

  useEffect(() => {
    if (!isHrAdmin) return
    void apiClient.getEmployees({ limit: 200 }).then((r) => {
      if (r.success && Array.isArray(r.data)) {
        setEmployees(r.data.map((u: any) => ({ id: u.id, firstName: u.firstName, lastName: u.lastName })))
      }
    })
  }, [isHrAdmin])

  function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    void apiClient
      .deleteDocument(deleteTarget.id)
      .then(() => { setDeleteTarget(null); load() })
      .catch((e: Error) => setLoadError(e.message))
      .finally(() => setDeleting(false))
  }

  const filtered = docs.filter((d) => {
    if (filterCat !== "ALL" && d.category !== filterCat) return false
    if (search.trim()) {
      const q = search.toLowerCase()
      return d.title.toLowerCase().includes(q) || d.category.toLowerCase().includes(q)
    }
    return true
  })

  // Category counts for the tab bar
  const catCounts = docs.reduce<Record<string, number>>((acc, d) => {
    acc[d.category] = (acc[d.category] ?? 0) + 1
    return acc
  }, {})

  // Admin uploads to the selected employee; HR/others upload to themselves (or selected employee)
  const uploadUserId = viewUserId || (hasOwnDocs ? user?.id ?? "" : "")

  return (
    <div className="flex flex-col h-full min-h-[calc(100vh-8rem)]">
      {/* ── Policy Documents ──────────────────────────────────────────────── */}
      <PolicyDocumentsSection canManage={isHrAdmin} uploaderId={user?.id ?? ""} />

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <Vault className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold tracking-tight">Document vault</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Securely store offer letters, NDAs, ID copies, certificates, and contracts.
          </p>
        </div>
        {canUpload && (
          <Button onClick={() => setDialogOpen(true)} className="flex-shrink-0">
            <Plus className="h-4 w-4 mr-2" />
            Add document
          </Button>
        )}
      </div>

      {/* ── HR / Admin employee picker ──────────────────────────────── */}
      {isHrAdmin && (
        <div className="flex flex-wrap items-center gap-3 mb-4 p-3 rounded-lg bg-muted/40 border border-border">
          <p className="text-sm font-medium text-muted-foreground">Viewing vault for:</p>
          <Select
            value={viewUserId || (hasOwnDocs ? "__self__" : "__none__")}
            onValueChange={(v) => setViewUserId(v === "__self__" || v === "__none__" ? "" : v)}
          >
            <SelectTrigger className="h-8 w-52 text-sm">
              <SelectValue placeholder={isAdmin ? "Select an employee…" : "My documents"} />
            </SelectTrigger>
            <SelectContent>
              {/* HR sees their own vault; Admin does not */}
              {hasOwnDocs && <SelectItem value="__self__">My documents</SelectItem>}
              {isAdmin && !viewUserId && (
                <SelectItem value="__none__" disabled>Select an employee…</SelectItem>
              )}
              {employees
                .filter((e) => e.id !== user?.id)
                .map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.firstName} {e.lastName}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          {targetEmployee ? (
            <span className="text-xs text-muted-foreground">
              Showing{" "}
              <span className="font-medium text-foreground">
                {targetEmployee.firstName} {targetEmployee.lastName}
              </span>
              &apos;s vault
            </span>
          ) : isAdmin && (
            <span className="text-xs text-muted-foreground">Select an employee to view their documents</span>
          )}
        </div>
      )}

      {/* ── Category tabs ──────────────────────────────────────────────── */}
      <div className="flex gap-1.5 flex-wrap mb-4">
        <button
          onClick={() => setFilterCat("ALL")}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            filterCat === "ALL"
              ? "bg-primary text-primary-foreground border-primary"
              : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          All
          <span className={`rounded-full px-1.5 text-[10px] ${filterCat === "ALL" ? "bg-primary-foreground/20" : "bg-muted"}`}>
            {docs.length}
          </span>
        </button>
        {CATEGORIES.map((c) => {
          const count = catCounts[c.value] ?? 0
          const active = filterCat === c.value
          const meta = catMeta(c.value)
          return (
            <button
              key={c.value}
              onClick={() => setFilterCat(active ? "ALL" : c.value)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${active ? "bg-primary-foreground" : meta.dot}`} />
              {c.label}
              {count > 0 && (
                <span className={`rounded-full px-1.5 text-[10px] ${active ? "bg-primary-foreground/20" : "bg-muted"}`}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* ── Search ────────────────────────────────────────────────────────── */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          placeholder="Search documents…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* ── Document list ──────────────────────────────────────────────── */}
      {loadError && <p className="text-sm text-destructive mb-3">{loadError}</p>}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground text-sm">
          <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-20 text-center border border-dashed border-border rounded-xl bg-muted/20">
          <Vault className="h-10 w-10 text-muted-foreground/30 mb-3" />
          {isAdmin && !viewUserId ? (
            <>
              <p className="text-sm font-medium text-muted-foreground">Select an employee above</p>
              <p className="text-xs text-muted-foreground mt-1">
                Choose an employee from the picker to view their document vault.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-muted-foreground">
                {docs.length === 0 ? "No documents yet" : "No documents match your filters"}
              </p>
              {docs.length === 0 && canUpload && (
                <>
                  <p className="text-xs text-muted-foreground mt-1 mb-4">
                    Add the first document to get started.
                  </p>
                  <Button size="sm" onClick={() => setDialogOpen(true)}>
                    <Plus className="h-3.5 w-3.5 mr-1.5" />
                    Add document
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-border bg-card overflow-hidden divide-y divide-border">
            {filtered.map((doc) => {
              const meta = catMeta(doc.category)
              return (
                <div
                  key={doc.id}
                  className="group flex items-center gap-3 px-4 py-3 hover:bg-muted/40 transition-colors"
                >
                  {/* File icon */}
                  <div className="flex-shrink-0 flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
                    <FileIcon mimeType={doc.mimeType} />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate" title={doc.title}>
                      {doc.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[10px] font-medium ${meta.pill}`}
                      >
                        <span className={`h-1 w-1 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                      <span className="text-xs text-muted-foreground">{fmtDate(doc.createdAt)}</span>
                      {fmtSize(doc.sizeBytes) && (
                        <span className="text-xs text-muted-foreground">{fmtSize(doc.sizeBytes)}</span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-foreground"
                      asChild
                    >
                      <a href={doc.fileUrl} target="_blank" rel="noreferrer" title="Open">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => setDeleteTarget(doc)}
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
          <p className="text-xs text-muted-foreground text-right mt-2">
            {filtered.length} of {docs.length} document{docs.length !== 1 ? "s" : ""}
          </p>
        </>
      )}

      {/* ── Upload dialog ──────────────────────────────────────────────── */}
      <AddDocumentDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={load}
        userId={uploadUserId}
        targetLabel={
          targetEmployee ? `${targetEmployee.firstName} ${targetEmployee.lastName}` : undefined
        }
      />

      {/* ── Delete confirmation ────────────────────────────────────────── */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete document?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deleteTarget?.title}</strong> will be removed from the vault.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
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
