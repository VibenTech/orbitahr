"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  GripVertical, Plus, Trash2, Pencil, Check, X, Loader2, Columns3, Flag,
  Mail, UserPlus, Users
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  DndContext, DragEndEvent, PointerSensor, useSensor, useSensors,
  closestCenter,
} from "@dnd-kit/core"
import {
  SortableContext, useSortable, verticalListSortingStrategy, arrayMove,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  KanbanColumn, TaskPriorityConfig,
  useUpdateKanbanColumns, useUpdateTaskPriorities,
} from "@/lib/hooks/use-tasks"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"
import { LIMITS } from "@/lib/validation/limits"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"


/** Strict cap for short status/priority labels. Returns trimmed value or null if invalid. */
function validLabel(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.length > LIMITS.TINY) {
    toast.error(`Name must be at most ${LIMITS.TINY} characters`)
    return null
  }
  return trimmed
}

// ── Shared color palette ─────────────────────────────────────────────────────

const COLOR_OPTIONS = [
  { name: "gray",   hex: "#6B7280" },
  { name: "blue",   hex: "#3b82f6" },
  { name: "green",  hex: "#4CAF50" },
  { name: "yellow", hex: "#D4A843" },
  { name: "orange", hex: "#f97316" },
  { name: "red",    hex: "#ef4444" },
  { name: "purple", hex: "#8B8FC7" },
  { name: "pink",   hex: "#ec4899" },
]

const COLOR_MAP: Record<string, string> = Object.fromEntries(COLOR_OPTIONS.map(c => [c.name, c.hex]))

function resolveColor(color: string): string {
  return COLOR_MAP[color] ?? (color.startsWith("#") ? color : "#6B7280")
}

function generateId(label: string, existing: string[]): string {
  const base = label.toUpperCase().replace(/\s+/g, "_").replace(/[^A-Z0-9_]/g, "").slice(0, 20) || "ITEM"
  let id = base
  let n = 1
  while (existing.includes(id)) { id = `${base}_${n}`; n++ }
  return id
}

// ── Inline-editable sortable row ─────────────────────────────────────────────

interface SortableRowProps {
  key?: React.Key
  id: string
  label: string
  color: string
  onDelete: () => void
  onUpdate: (label: string, color: string) => void
  canDelete: boolean
}

function SortableRow({ id, label, color, onDelete, onUpdate, canDelete }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(label)
  const [draftColor, setDraftColor] = useState(color)

  const commit = () => {
    const valid = validLabel(draft)
    if (valid) onUpdate(valid, draftColor)
    setEditing(false)
  }

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      className={cn(
        "flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5",
        isDragging && "shadow-lg",
      )}
    >
      <button
        type="button"
        aria-label="Drag to reorder"
        className="cursor-grab text-muted-foreground/40 hover:text-muted-foreground active:cursor-grabbing"
        {...listeners}
        {...attributes}
      >
        <GripVertical className="h-4 w-4" />
      </button>

      {/* Color dot */}
      <div
        className="h-3 w-3 flex-shrink-0 rounded-full"
        style={{ backgroundColor: resolveColor(editing ? draftColor : color) }}
      />

      {editing ? (
        <div className="flex flex-1 flex-col gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false) }}
            className="h-7 text-sm"
            autoFocus
          />
          <div className="flex flex-wrap gap-1.5">
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => setDraftColor(c.name)}
                className={cn(
                  "h-5 w-5 rounded-full border-2 transition-transform hover:scale-110",
                  draftColor === c.name ? "border-foreground scale-110" : "border-transparent",
                )}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      ) : (
        <span className="flex-1 text-sm font-medium text-foreground">{label}</span>
      )}

      <div className="flex items-center gap-1 ml-auto">
        {editing ? (
          <>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={commit} aria-label="Save changes">
              <Check className="h-3.5 w-3.5 text-green-600" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditing(false)} aria-label="Cancel editing">
              <X className="h-3.5 w-3.5" />
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setDraft(label); setDraftColor(color); setEditing(true) }} aria-label={`Edit ${label}`}>
              <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-destructive hover:text-destructive"
              onClick={onDelete}
              disabled={!canDelete}
              title={canDelete ? "Delete" : "Cannot delete the last item"}
              aria-label={canDelete ? `Delete ${label}` : "Cannot delete the last item"}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

// ── Add-item dialog ───────────────────────────────────────────────────────────

function AddItemSheet({
  open,
  onClose,
  onAdd,
  isSaving,
  placeholder,
  existingIds,
}: {
  open: boolean
  onClose: () => void
  onAdd: (id: string, label: string, color: string) => void
  isSaving: boolean
  placeholder: string
  existingIds: string[]
}) {
  const { t } = useTranslation()
  const [label, setLabel] = useState("")
  const [color, setColor] = useState("blue")

  const handleAdd = () => {
    const trimmed = validLabel(label)
    if (!trimmed) return
    const id = generateId(trimmed, existingIds)
    onAdd(id, trimmed, color)
    setLabel("")
    setColor("blue")
  }

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle>Add {placeholder}</SheetTitle>
          <SheetDescription>Choose a name and color for the new {placeholder.toLowerCase()}.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground">{t("projects.components.settings.name_label")}</label>
              <Input
                placeholder={placeholder}
                value={label}
                onChange={(e) => setLabel(e.target.value.slice(0, 30))}
                onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground">{t("projects.components.settings.color_label")}</label>
              <div className="flex flex-wrap gap-2">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setColor(c.name)}
                    className={cn(
                      "h-7 w-7 rounded-full border-2 transition-transform hover:scale-110",
                      color === c.name ? "border-foreground scale-110" : "border-transparent",
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={isSaving}>
              {t("projects.page.cancel")}
            </Button>
            <Button className="flex-1" onClick={handleAdd} disabled={!label.trim() || isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("projects.page.create")}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

interface Props {
  projectId: string
  kanbanColumns: KanbanColumn[]
  taskPriorities: TaskPriorityConfig[]
}

export function ProjectSettingsTab({ projectId, kanbanColumns, taskPriorities }: Props) {
  const { t } = useTranslation()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  const updateColumns   = useUpdateKanbanColumns(projectId)
  const updatePriorities = useUpdateTaskPriorities(projectId)

  const [addColOpen, setAddColOpen] = useState(false)
  const [addPriOpen, setAddPriOpen] = useState(false)

  const queryClient = useQueryClient()
  const [inviteEmail, setInviteEmail] = useState("")
  const [inviteRole, setInviteRole] = useState("VIEWER")
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [isInviting, setIsInviting] = useState(false)

  // Query project details (specifically for users and invites)
  const { data: projectDetails } = useQuery({
    queryKey: ["project-settings-details", projectId],
    queryFn: async () => {
      const res = await apiClient.getProject(projectId)
      if (!res.success) throw new Error(res.message || "Failed to load project details")
      return res.data
    },
    enabled: !!projectId,
  })

  const activeGuests = (projectDetails?.users || []).filter(
    (pu: any) => pu.user?.role === "GUEST"
  )
  const pendingInvites = projectDetails?.invites || []

  // Mutate guest role
  const updateGuestRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      const res = await apiClient.addProjectMember(projectId, { userId, role })
      if (!res.success) throw new Error(res.message || "Failed to update role")
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-settings-details", projectId] })
      queryClient.invalidateQueries({ queryKey: ["project", projectId] })
      toast.success("Guest access level updated successfully")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to update guest role")
    },
  })

  // Remove guest
  const removeGuestMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiClient.removeProjectMember(projectId, userId)
      if (!res.success) throw new Error(res.message || "Failed to remove guest")
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-settings-details", projectId] })
      queryClient.invalidateQueries({ queryKey: ["project", projectId] })
      toast.success("Guest collaborator access revoked")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to remove guest")
    },
  })

  // Revoke invite
  const revokeInviteMutation = useMutation({
    mutationFn: async (inviteId: string) => {
      const res = await apiClient.revokeProjectInvite(projectId, inviteId)
      if (!res.success) throw new Error(res.message || "Failed to revoke invitation")
      return res
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project-settings-details", projectId] })
      toast.success("Pending invitation revoked")
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to revoke invitation")
    },
  })

  const handleInviteGuest = async () => {
    if (!inviteEmail.trim()) return
    setIsInviting(true)
    try {
      const res = await apiClient.inviteProjectGuest(projectId, inviteEmail.trim(), inviteRole)
      if (res.success) {
        toast.success("Invitation email sent successfully")
        setInviteEmail("")
        setInviteRole("VIEWER")
        setInviteDialogOpen(false)
        queryClient.invalidateQueries({ queryKey: ["project-settings-details", projectId] })
      } else {
        toast.error(res.message || "Failed to send guest invitation")
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send guest invitation")
    } finally {
      setIsInviting(false)
    }
  }

  // ── Column helpers ──────────────────────────────────────────────────────────

  const sortedColumns = [...kanbanColumns].sort((a, b) => a.position - b.position)

  const handleColDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIdx = sortedColumns.findIndex(c => c.id === active.id)
    const newIdx = sortedColumns.findIndex(c => c.id === over.id)
    if (oldIdx === -1 || newIdx === -1) return
    updateColumns.mutate(arrayMove(sortedColumns, oldIdx, newIdx).map((c, i) => ({ ...c, position: i })))
  }

  const addColumn = (id: string, label: string, color: string) => {
    const next = [...sortedColumns, { id, label, color, position: sortedColumns.length }]
    updateColumns.mutate(next, { onSuccess: () => setAddColOpen(false) })
  }

  const updateColumn = (id: string, label: string, color: string) => {
    updateColumns.mutate(sortedColumns.map(c => c.id === id ? { ...c, label, color } : c))
  }

  const deleteColumn = (id: string) => {
    updateColumns.mutate(sortedColumns.filter(c => c.id !== id).map((c, i) => ({ ...c, position: i })))
  }

  // ── Priority helpers ────────────────────────────────────────────────────────

  const sortedPriorities = [...taskPriorities].sort((a, b) => a.position - b.position)

  const handlePriDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIdx = sortedPriorities.findIndex(p => p.id === active.id)
    const newIdx = sortedPriorities.findIndex(p => p.id === over.id)
    if (oldIdx === -1 || newIdx === -1) return
    updatePriorities.mutate(arrayMove(sortedPriorities, oldIdx, newIdx).map((p, i) => ({ ...p, position: i })))
  }

  const addPriority = (id: string, label: string, color: string) => {
    const next = [...sortedPriorities, { id, label, color, position: sortedPriorities.length }]
    updatePriorities.mutate(next, { onSuccess: () => setAddPriOpen(false) })
  }

  const updatePriority = (id: string, label: string, color: string) => {
    updatePriorities.mutate(sortedPriorities.map(p => p.id === id ? { ...p, label, color } : p))
  }

  const deletePriority = (id: string) => {
    updatePriorities.mutate(sortedPriorities.filter(p => p.id !== id).map((p, i) => ({ ...p, position: i })))
  }

  return (
    <div className="w-full space-y-8">
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* ── Kanban Columns ─────────────────────────────────────────────────── */}
        <section className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Columns3 className="h-5 w-5 text-muted-foreground" />
              <div>
                <h2 className="text-sm font-bold text-foreground">{t("projects.components.settings.kanban_columns")}</h2>
                <p className="text-xs text-muted-foreground">{t("projects.components.settings.kanban_hint")}</p>
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={() => setAddColOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Column
            </Button>
          </div>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleColDragEnd}>
            <SortableContext items={sortedColumns.map(c => c.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {sortedColumns.map((col) => (
                  <SortableRow
                    key={col.id}
                    id={col.id}
                    label={col.label}
                    color={col.color}
                    canDelete={sortedColumns.length > 1}
                    onDelete={() => deleteColumn(col.id)}
                    onUpdate={(label, color) => updateColumn(col.id, label, color)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {sortedColumns.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("projects.components.settings.no_columns")}</p>
          )}
        </section>

        {/* ── Task Priorities ────────────────────────────────────────────────── */}
        <section className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Flag className="h-5 w-5 text-muted-foreground" />
              <div>
                <h2 className="text-sm font-bold text-foreground">{t("projects.components.settings.priorities")}</h2>
                <p className="text-xs text-muted-foreground">{t("projects.components.settings.priorities_hint")}</p>
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={() => setAddPriOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Priority
            </Button>
          </div>

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handlePriDragEnd}>
            <SortableContext items={sortedPriorities.map(p => p.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {sortedPriorities.map((pri) => (
                  <SortableRow
                    key={pri.id}
                    id={pri.id}
                    label={pri.label}
                    color={pri.color}
                    canDelete={sortedPriorities.length > 1}
                    onDelete={() => deletePriority(pri.id)}
                    onUpdate={(label, color) => updatePriority(pri.id, label, color)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {sortedPriorities.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("projects.components.settings.no_priorities")}</p>
          )}
        </section>
      </div>

      <AddItemSheet
        open={addColOpen}
        onClose={() => setAddColOpen(false)}
        onAdd={addColumn}
        isSaving={updateColumns.isPending}
        placeholder={t("projects.components.settings.column_placeholder")}
        existingIds={sortedColumns.map(c => c.id)}
      />

      <AddItemSheet
        open={addPriOpen}
        onClose={() => setAddPriOpen(false)}
        onAdd={addPriority}
        isSaving={updatePriorities.isPending}
        placeholder={t("projects.components.settings.priority_placeholder")}
        existingIds={sortedPriorities.map(p => p.id)}
      />

      {/* ── Guests & Permissions ────────────────────────────────────────────── */}
      <section className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-500" />
            <div>
              <h2 className="text-sm font-bold text-foreground">Guests & Collaborators</h2>
              <p className="text-xs text-muted-foreground">Manage external guests (clients, contractors) who have isolated access to this project.</p>
            </div>
          </div>
          <Button size="sm" variant="outline" className="border-indigo-500/20 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/20" onClick={() => setInviteDialogOpen(true)}>
            <UserPlus className="h-3.5 w-3.5 mr-1" /> Invite Guest
          </Button>
        </div>

        {/* Active Guests List */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-muted-foreground tracking-wider uppercase">Active Guests ({activeGuests.length})</h3>
          
          {activeGuests.length === 0 ? (
            <div className="text-center py-6 border border-dashed rounded-lg border-border/60 bg-muted/20">
              <p className="text-xs text-muted-foreground">No active guests in this project.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {activeGuests.map((pu: any) => (
                <div key={pu.user.id} className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-3.5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-indigo-100 dark:bg-indigo-950 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold text-sm">
                      {pu.user.firstName ? `${pu.user.firstName[0]}${pu.user.lastName[0]}`.toUpperCase() : "G"}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{pu.user.firstName} {pu.user.lastName}</span>
                        <Badge className="bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400 text-[10px] py-0 px-1.5 border-none font-semibold">Guest</Badge>
                      </div>
                      <span className="text-xs text-muted-foreground block">{pu.user.email}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Select
                      value={pu.role}
                      onValueChange={(role) => updateGuestRoleMutation.mutate({ userId: pu.user.id, role })}
                      disabled={updateGuestRoleMutation.isPending}
                    >
                      <SelectTrigger className="w-28 h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="VIEWER">Viewer</SelectItem>
                        <SelectItem value="COMMENTER">Commenter</SelectItem>
                        <SelectItem value="COLLABORATOR">Collaborator</SelectItem>
                      </SelectContent>
                    </Select>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:bg-destructive/10"
                      onClick={() => {
                        if (confirm(`Are you sure you want to remove guest ${pu.user.firstName || pu.user.email} from this project?`)) {
                          removeGuestMutation.mutate(pu.user.id)
                        }
                      }}
                      disabled={removeGuestMutation.isPending}
                      aria-label="Remove guest"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pending Invites List */}
        <div className="space-y-3 pt-2">
          <h3 className="text-xs font-semibold text-muted-foreground tracking-wider uppercase">Pending Invitations ({pendingInvites.length})</h3>
          
          {pendingInvites.length === 0 ? (
            <div className="text-center py-6 border border-dashed rounded-lg border-border/60 bg-muted/20">
              <p className="text-xs text-muted-foreground">No pending invitations.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {pendingInvites.map((invite: any) => (
                <div key={invite.id} className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-3.5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-amber-50 dark:bg-amber-950/20 border border-amber-200/50 flex items-center justify-center text-amber-500">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{invite.email}</span>
                        <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 text-[10px] py-0 px-1.5 border-none font-semibold">Pending</Badge>
                      </div>
                      <span className="text-[10px] text-muted-foreground block">
                        Role: {invite.projectRole.toLowerCase()} • Expires: {new Date(invite.expiresAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs text-destructive hover:bg-destructive/10 border-destructive/20"
                    onClick={() => {
                      if (confirm(`Revoke invitation for ${invite.email}?`)) {
                        revokeInviteMutation.mutate(invite.id)
                      }
                    }}
                    disabled={revokeInviteMutation.isPending}
                  >
                    Revoke
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Invite Guest Sheet */}
      <Sheet open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Invite Guest Collaborator</SheetTitle>
            <SheetDescription>
              Guests get isolated access to only this project, with no exposure to corporate-wide tools or directories.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground">Email Address</label>
                <Input
                  type="email"
                  placeholder="guest@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  autoFocus
                />
              </div>
              
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground">Project Access Level</label>
                <Select value={inviteRole} onValueChange={setInviteRole}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="VIEWER">Viewer (Read-only view)</SelectItem>
                    <SelectItem value="COMMENTER">Commenter (View + Comment only)</SelectItem>
                    <SelectItem value="COLLABORATOR">Collaborator (Add & edit tasks)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button variant="outline" className="flex-1" onClick={() => setInviteDialogOpen(false)} disabled={isInviting}>Cancel</Button>
              <Button className="flex-1" onClick={handleInviteGuest} disabled={!inviteEmail.trim() || isInviting}>
                {isInviting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send Invitation"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
