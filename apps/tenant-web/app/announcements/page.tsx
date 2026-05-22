"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { z } from "zod"
import { LIMITS, requiredText, validateForm } from "@/lib/validation/limits"

const announcementSchema = z.object({
  title: requiredText("Title", LIMITS.NAME),
  content: requiredText("Content", LIMITS.RICH),
  isPinned: z.boolean().optional(),
  targetRole: z.string().nullable().optional(),
  expiresAt: z.string().nullable().optional(),
})
import { formatDistanceToNow } from "date-fns"
import {
  Bell,
  Pin,
  Pencil,
  Trash2,
  Plus,
  CalendarClock,
  Megaphone,
} from "lucide-react"

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { useUser } from "@/lib/stores/auth-store"
import { apiClient } from "@/lib/api"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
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

// ── Types ─────────────────────────────────────────────────────────────────────

interface AnnouncementAuthor {
  id: string
  firstName: string
  lastName: string
  avatarUrl: string | null
}

interface Announcement {
  id: string
  title: string
  content: string
  isPinned: boolean
  targetRole: string | null
  expiresAt: string | null
  createdAt: string
  createdBy: AnnouncementAuthor
}

interface AnnouncementFormData {
  title: string
  content: string
  isPinned: boolean
  targetRole: string | null
  expiresAt: string | null
}

const DEFAULT_FORM: AnnouncementFormData = {
  title: "",
  content: "",
  isPinned: false,
  targetRole: null,
  expiresAt: null,
}

const TARGET_ROLE_OPTIONS = [
  { value: "ALL", label: "All roles" },
  { value: "ADMIN", label: "Admin" },
  { value: "HR", label: "HR" },
  { value: "MANAGER", label: "Manager" },
  { value: "EMPLOYEE", label: "Employee" },
]

// ── Skeleton cards ────────────────────────────────────────────────────────────

function AnnouncementCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
        <div className="flex items-center gap-2 pt-1">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-3 w-28" />
        </div>
      </CardContent>
    </Card>
  )
}

// ── Announcement card ─────────────────────────────────────────────────────────

interface AnnouncementCardProps {
  announcement: Announcement
  canManage: boolean
  onEdit: (a: Announcement) => void
  onDelete: (id: string) => void
}

function AnnouncementCard({ announcement, canManage, onEdit, onDelete }: AnnouncementCardProps) {
  const { id, title, content, isPinned, targetRole, expiresAt, createdAt, createdBy } = announcement

  const relativeTime = formatDistanceToNow(new Date(createdAt), { addSuffix: true })
  const expiry = expiresAt ? new Date(expiresAt) : null
  const isExpired = expiry ? expiry < new Date() : false

  const roleLabel = TARGET_ROLE_OPTIONS.find((o) => o.value === targetRole)?.label

  return (
    <Card className={isPinned ? "border-primary/40 bg-primary/[0.02]" : ""}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              {isPinned && (
                <Badge variant="secondary" className="gap-1 text-xs shrink-0">
                  <Pin className="h-3 w-3" />
                  Pinned
                </Badge>
              )}
              <h3 className="font-semibold text-base leading-tight line-clamp-2 text-foreground">
                {title}
              </h3>
            </div>
            <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
              <span>{relativeTime}</span>
              {targetRole && targetRole !== "ALL" && (
                <>
                  <span>·</span>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal">
                    {roleLabel ?? targetRole}
                  </Badge>
                </>
              )}
              {expiry && (
                <>
                  <span>·</span>
                  <span
                    className={`flex items-center gap-1 ${isExpired ? "text-destructive" : "text-muted-foreground"}`}
                  >
                    <CalendarClock className="h-3 w-3" />
                    {isExpired ? "Expired" : `Expires ${expiry.toLocaleDateString()}`}
                  </span>
                </>
              )}
            </div>
          </div>

          {canManage && (
            <div className="flex items-center gap-1 shrink-0">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={() => onEdit(announcement)}
                title="Edit"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                onClick={() => onDelete(id)}
                title="Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground line-clamp-3 whitespace-pre-wrap leading-relaxed">
          {content}
        </p>

        <div className="flex items-center gap-2 pt-1">
          <Avatar className="h-6 w-6 shrink-0">
            <AvatarImage src={createdBy.avatarUrl ?? undefined} alt={`${createdBy.firstName} ${createdBy.lastName} avatar`} />
            <AvatarFallback className="text-[10px]">
              {createdBy.firstName[0]}
              {createdBy.lastName[0]}
            </AvatarFallback>
          </Avatar>
          <span className="text-xs text-muted-foreground">
            {createdBy.firstName} {createdBy.lastName}
          </span>
        </div>
      </CardContent>
    </Card>
  )
}

// ── Announcement form sheet ───────────────────────────────────────────────────

interface AnnouncementSheetProps {
  open: boolean
  onClose: () => void
  editing: Announcement | null
  onSuccess: () => void
}

function AnnouncementSheet({ open, onClose, editing, onSuccess }: AnnouncementSheetProps) {
  const [form, setForm] = useState<AnnouncementFormData>(() =>
    editing
      ? {
          title: editing.title,
          content: editing.content,
          isPinned: editing.isPinned,
          targetRole: editing.targetRole,
          expiresAt: editing.expiresAt
            ? new Date(editing.expiresAt).toISOString().slice(0, 10)
            : null,
        }
      : { ...DEFAULT_FORM }
  )

  // Reset form when editing target changes
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      onClose()
    }
  }

  // Keep form in sync when sheet re-opens with a different announcement
  const resetForEditing = (a: Announcement | null) => {
    if (a) {
      setForm({
        title: a.title,
        content: a.content,
        isPinned: a.isPinned,
        targetRole: a.targetRole,
        expiresAt: a.expiresAt
          ? new Date(a.expiresAt).toISOString().slice(0, 10)
          : null,
      })
    } else {
      setForm({ ...DEFAULT_FORM })
    }
  }

  // Sync when editing prop changes
  const [prevEditing, setPrevEditing] = useState(editing)
  if (prevEditing !== editing) {
    setPrevEditing(editing)
    resetForEditing(editing)
  }

  const createMutation = useMutation({
    mutationFn: (data: typeof form) =>
      apiClient.createAnnouncement({
        title: data.title,
        content: data.content,
        isPinned: data.isPinned,
        targetRole: data.targetRole === "ALL" ? null : data.targetRole,
        expiresAt: data.expiresAt ? new Date(data.expiresAt).toISOString() : null,
      }),
    onSuccess: () => {
      toast.success("Announcement created")
      onSuccess()
      onClose()
    },
    onError: (err: Error) => {
      toast.error(err.message ?? "Failed to create announcement")
    },
  })

  const updateMutation = useMutation({
    mutationFn: (data: typeof form) =>
      apiClient.updateAnnouncement(editing!.id, {
        title: data.title,
        content: data.content,
        isPinned: data.isPinned,
        targetRole: data.targetRole === "ALL" ? null : data.targetRole,
        expiresAt: data.expiresAt ? new Date(data.expiresAt).toISOString() : null,
      }),
    onSuccess: () => {
      toast.success("Announcement updated")
      onSuccess()
      onClose()
    },
    onError: (err: Error) => {
      toast.error(err.message ?? "Failed to update announcement")
    },
  })

  const isPending = createMutation.isPending || updateMutation.isPending

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const validation = validateForm(announcementSchema, form)
    if (!validation.success) {
      toast.error(validation.firstError)
      return
    }
    if (editing) {
      updateMutation.mutate(form)
    } else {
      createMutation.mutate(form)
    }
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="sm:max-w-[480px] flex flex-col p-0 gap-0">
        <SheetHeader className="px-6 py-5 border-b shrink-0">
          <SheetTitle>{editing ? "Edit Announcement" : "New Announcement"}</SheetTitle>
          <SheetDescription>
            {editing
              ? "Update the announcement details below."
              : "Create a new company-wide announcement."}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="ann-title">
                Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="ann-title"
                placeholder="Announcement title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                disabled={isPending}
              />
            </div>

            {/* Content */}
            <div className="space-y-2">
              <Label htmlFor="ann-content">
                Content <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="ann-content"
                placeholder="Write your announcement here…"
                rows={6}
                className="resize-none"
                value={form.content}
                onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                disabled={isPending}
              />
            </div>

            {/* Target role */}
            <div className="space-y-2">
              <Label htmlFor="ann-role">Target audience</Label>
              <Select
                value={form.targetRole ?? "ALL"}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, targetRole: v === "ALL" ? null : v }))
                }
                disabled={isPending}
              >
                <SelectTrigger id="ann-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TARGET_ROLE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Expiry date */}
            <div className="space-y-2">
              <Label htmlFor="ann-expiry">Expires on <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input
                id="ann-expiry"
                type="date"
                className="w-full"
                value={form.expiresAt ?? ""}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    expiresAt: e.target.value || null,
                  }))
                }
                disabled={isPending}
              />
            </div>

            {/* Pin toggle */}
            <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-4 py-3.5 gap-4">
              <div className="min-w-0">
                <Label htmlFor="ann-pinned" className="cursor-pointer font-medium text-sm">
                  Pin announcement
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Pinned announcements appear at the top
                </p>
              </div>
              <Switch
                id="ann-pinned"
                checked={form.isPinned}
                onCheckedChange={(v) => setForm((f) => ({ ...f, isPinned: v }))}
                disabled={isPending}
                className="shrink-0"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 px-6 py-4 border-t bg-background shrink-0">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={isPending}>
              {isPending
                ? editing
                  ? "Saving…"
                  : "Creating…"
                : editing
                ? "Save changes"
                : "Create announcement"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}

// ── Main content ──────────────────────────────────────────────────────────────

function AnnouncementsContent() {
  const user = useUser()
  const queryClient = useQueryClient()
  const canManage = user?.role === "ADMIN" || user?.role === "HR"

  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ["announcements"],
    queryFn: () => apiClient.getAnnouncements({ page: 1, limit: 50 }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteAnnouncement(id),
    onSuccess: () => {
      toast.success("Announcement deleted")
      void queryClient.invalidateQueries({ queryKey: ["announcements"] })
      setDeleteId(null)
    },
    onError: (err: Error) => {
      toast.error(err.message ?? "Failed to delete announcement")
    },
  })

  const handleEdit = (a: Announcement) => {
    setEditingAnnouncement(a)
    setSheetOpen(true)
  }

  const handleNewAnnouncement = () => {
    setEditingAnnouncement(null)
    setSheetOpen(true)
  }

  const handleSheetClose = () => {
    setSheetOpen(false)
    setEditingAnnouncement(null)
  }

  const handleSheetSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: ["announcements"] })
  }

  const announcements: Announcement[] = Array.isArray(data?.data) ? (data.data as Announcement[]) : []

  // Sort: pinned first, then by date descending
  const sorted = [...announcements].sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1
    if (!a.isPinned && b.isPinned) return 1
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold tracking-tight">Announcements</h1>
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Company-wide notices and updates
          </p>
        </div>
        {canManage && (
          <Button onClick={handleNewAnnouncement} className="gap-2 shrink-0">
            <Plus className="h-4 w-4" />
            New Announcement
          </Button>
        )}
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <AnnouncementCardSkeleton key={i} />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
            <Bell className="h-8 w-8 text-muted-foreground" />
          </div>
          <div>
            <p className="font-semibold text-lg">No announcements yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              {canManage
                ? "Create the first announcement to keep your team informed."
                : "Check back later for company updates."}
            </p>
          </div>
          {canManage && (
            <Button onClick={handleNewAnnouncement} className="gap-2 mt-2">
              <Plus className="h-4 w-4" />
              New Announcement
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {sorted.map((a) => (
            <AnnouncementCard
              key={a.id}
              announcement={a}
              canManage={canManage}
              onEdit={handleEdit}
              onDelete={(id) => setDeleteId(id)}
            />
          ))}
        </div>
      )}

      {/* Sheet */}
      <AnnouncementSheet
        open={sheetOpen}
        onClose={handleSheetClose}
        editing={editingAnnouncement}
        onSuccess={handleSheetSuccess}
      />

      {/* Delete confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => { if (!open) setDeleteId(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete announcement?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The announcement will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AnnouncementsPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <AnnouncementsContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
