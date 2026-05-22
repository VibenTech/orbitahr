"use client"

import { useState, useMemo, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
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
import { ShieldCheck, Plus, Pencil, Trash2, Users, Lock, Briefcase, AlertTriangle } from "lucide-react"
import { toast } from "sonner"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { Role, Permission } from "@/lib/api"
import {
  useRoles,
  usePermissions,
  usePositions,
  useCreateRole,
  useUpdateRole,
  useUpdateRolePermissions,
  useDeleteRole,
} from "@/lib/hooks/use-settings"
import { z } from "zod"
import { requiredText, validateForm, LIMITS } from "@/lib/validation/limits"

const roleCreateSchema = z.object({
  name: requiredText("Internal name", LIMITS.TINY).regex(/^[A-Z0-9_]+$/, "Internal name must be uppercase alphanumeric with underscores"),
  label: requiredText("Display name", LIMITS.NAME),
})

const roleEditSchema = z.object({
  label: requiredText("Display name", LIMITS.NAME),
})

// ── Permission Matrix ──────────────────────────────────────────────────────────

interface PermissionMatrixProps {
  allPermissions: Permission[]
  selectedIds: Set<string>
  onChange: (id: string, checked: boolean) => void
  disabled?: boolean
}

function PermissionMatrix({ allPermissions, selectedIds, onChange, disabled }: PermissionMatrixProps) {
  const groups = useMemo(() => {
    const map = new Map<string, Permission[]>()
    for (const p of allPermissions) {
      const list = map.get(p.group) ?? []
      list.push(p)
      map.set(p.group, list)
    }
    return map
  }, [allPermissions])

  return (
    <div className="space-y-4 pr-1">
      {Array.from(groups.entries()).map(([group, perms]) => (
        <div key={group}>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">{group}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {perms.map((p) => (
              <label
                key={p.id}
                className="flex items-center gap-2 text-sm cursor-pointer select-none"
              >
                <Checkbox
                  checked={selectedIds.has(p.id)}
                  onCheckedChange={(v) => onChange(p.id, Boolean(v))}
                  disabled={disabled}
                />
                {p.label}
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Create Role Sheet ──────────────────────────────────────────────────────────

interface CreateRoleDialogProps {
  open: boolean
  onClose: () => void
  allPermissions: Permission[]
}

function CreateRoleDialog({ open, onClose, allPermissions }: CreateRoleDialogProps) {
  const [name, setName] = useState("")
  const [label, setLabel] = useState("")
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const { mutate: createRole, isPending } = useCreateRole()

  const handlePermissionChange = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      checked ? next.add(id) : next.delete(id)
      return next
    })
  }

  const handleSubmit = () => {
    const validation = validateForm(roleCreateSchema, { name, label })
    if (!validation.success) {
      toast.error(validation.firstError || "Validation error")
      return
    }
    
    createRole(
      { name: name.trim(), label: label.trim(), permissionIds: Array.from(selectedIds) },
      {
        onSuccess: () => {
          setName("")
          setLabel("")
          setSelectedIds(new Set())
          onClose()
        },
      },
    )
  }

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-2xl">
        <SheetHeader className="shrink-0 border-b px-6 py-5">
          <SheetTitle>Create New Role</SheetTitle>
          <SheetDescription>Define the role and select which permissions it grants.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="role-name">Internal name</Label>
                <Input
                  id="role-name"
                  placeholder="SALES_REP"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">Uppercase, no spaces (auto-formatted)</p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="role-label">Display name</Label>
                <Input
                  id="role-label"
                  placeholder="Sales Rep"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Permissions</Label>
              <ScrollArea className="h-[min(360px,50vh)] rounded-md border">
                <div className="p-3">
                  <PermissionMatrix
                    allPermissions={allPermissions}
                    selectedIds={selectedIds}
                    onChange={handlePermissionChange}
                  />
                </div>
              </ScrollArea>
            </div>
          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button className="flex-1" onClick={handleSubmit} disabled={isPending || !name.trim() || !label.trim()}>
              {isPending ? "Creating…" : "Create role"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

// ── Edit Permissions Sheet ─────────────────────────────────────────────────────

interface EditPermissionsDialogProps {
  role: Role | null
  onClose: () => void
  allPermissions: Permission[]
}

function EditPermissionsDialog({ role, onClose, allPermissions }: EditPermissionsDialogProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [label, setLabel] = useState("")

  // Sync state whenever a different role is opened for editing.
  // useState initializer only runs once on mount (when role is null), so we
  // need an effect to repopulate when the prop changes.
  useEffect(() => {
    if (role) {
      setSelectedIds(new Set(role.permissions.map((p) => p.id)))
      setLabel(role.label)
    }
  }, [role])

  const { mutate: updatePerms, isPending: savingPerms } = useUpdateRolePermissions()
  const { mutate: updateLabel, isPending: savingLabel } = useUpdateRole()
  const isPending = savingPerms || savingLabel

  // Reset when role changes
  const handlePermissionChange = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      checked ? next.add(id) : next.delete(id)
      return next
    })
  }

  const handleSave = () => {
    if (!role) return

    const validation = validateForm(roleEditSchema, { label })
    if (!validation.success) {
      toast.error(validation.firstError || "Validation error")
      return
    }

    const permsChanged = !(
      selectedIds.size === role.permissions.length &&
      role.permissions.every((p) => selectedIds.has(p.id))
    )
    const labelChanged = label.trim() !== role.label

    if (!permsChanged && !labelChanged) {
      onClose()
      return
    }

    let pending = (permsChanged ? 1 : 0) + (labelChanged ? 1 : 0)
    let hasError = false

    const onDone = (error?: boolean) => {
      if (error) hasError = true
      if (--pending === 0) {
        if (!hasError) {
          toast.success('Role saved successfully!')
          onClose()
        }
      }
    }

    if (permsChanged) {
      updatePerms(
        { id: role.id, permissionIds: Array.from(selectedIds) },
        { onSuccess: () => onDone(), onError: () => onDone(true) },
      )
    }
    if (labelChanged) {
      updateLabel(
        { id: role.id, label: label.trim() },
        { onSuccess: () => onDone(), onError: () => onDone(true) },
      )
    }
  }

  return (
    <Sheet open={!!role} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-2xl">
        {role && (
          <>
            <SheetHeader className="shrink-0 border-b px-6 py-5">
              <SheetTitle className="flex flex-wrap items-center gap-2">
                <ShieldCheck className="h-4 w-4" />
                Edit &quot;{role.label}&quot;
                {role.isSystem && <Badge variant="secondary" className="text-xs">System</Badge>}
              </SheetTitle>
              <SheetDescription>
                Change display name or adjust which permissions this role grants.
              </SheetDescription>
            </SheetHeader>
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <div className="space-y-1">
                  <Label htmlFor="edit-label">Display name</Label>
                  <Input id="edit-label" value={label} onChange={(e) => setLabel(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Permissions</Label>
                  <ScrollArea className="h-[min(360px,50vh)] rounded-md border">
                    <div className="p-3">
                      <PermissionMatrix
                        allPermissions={allPermissions}
                        selectedIds={selectedIds}
                        onChange={handlePermissionChange}
                      />
                    </div>
                  </ScrollArea>
                </div>
              </div>
              <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
                <Button variant="outline" className="flex-1" onClick={onClose} disabled={isPending}>
                  Cancel
                </Button>
                <Button className="flex-1" onClick={handleSave} disabled={isPending || !label.trim()}>
                  {isPending ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────────

export function RolesManagement() {
  const { data: roles = [], isLoading: rolesLoading } = useRoles()
  const { data: allPermissions = [], isLoading: permsLoading } = usePermissions()
  const { data: positions = [] } = usePositions()
  const { mutate: deleteRole, isPending: deleting } = useDeleteRole()

  const positionsByRole = useMemo(() => {
    const map = new Map<string, typeof positions>()
    for (const p of positions) {
      if (p.roleId) {
        const list = map.get(p.roleId) ?? []
        list.push(p)
        map.set(p.roleId, list)
      }
    }
    return map
  }, [positions])

  const [createOpen, setCreateOpen] = useState(false)
  const [editingRole, setEditingRole] = useState<Role | null>(null)
  const [deletingRole, setDeletingRole] = useState<Role | null>(null)

  const loading = rolesLoading || permsLoading

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent className="space-y-3">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between">
          <div>
            <CardTitle>Roles & Permissions</CardTitle>
            <CardDescription>
              Manage what each role can do. System roles cannot be deleted — only their permissions can change.
            </CardDescription>
          </div>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-1" />
            New Role
          </Button>
        </CardHeader>

        <CardContent className="space-y-3 max-h-[60vh] overflow-y-auto">
          {roles.map((role) => (
            <div
              key={role.id}
              className="flex items-start justify-between gap-4 p-4 rounded-lg border bg-card"
            >
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">{role.label}</span>
                  <Badge variant="outline" className="font-mono text-xs">{role.name}</Badge>
                  {role.isSystem && (
                    <Badge variant="secondary" className="text-xs gap-1">
                      <Lock className="h-3 w-3" />
                      System
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {role.userCount} {role.userCount === 1 ? "user" : "users"}
                  </span>
                </div>

                {/* Positions under this role */}
                {(() => {
                  const rolePositions = positionsByRole.get(role.id) ?? []
                  return rolePositions.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      <span className="text-xs text-muted-foreground flex items-center gap-1 mr-1">
                        <Briefcase className="h-3 w-3" /> Positions:
                      </span>
                      {rolePositions.map((p) => (
                        <Badge key={p.id} variant="outline" className="text-xs">
                          {p.title}
                          <span className="ml-1 text-muted-foreground">({p.permissions?.length ?? 0})</span>
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">No positions assigned to this role yet</p>
                  )
                })()}

                {/* Fallback permissions */}
                <div className="flex flex-wrap gap-1">
                  <span className="text-xs text-muted-foreground mr-1">Fallback permissions:</span>
                  {role.permissions.length === 0 ? (
                    <span className="text-xs text-muted-foreground italic">none</span>
                  ) : (
                    role.permissions.slice(0, 4).map((p) => (
                      <Badge key={p.id} variant="secondary" className="text-xs font-mono">{p.key}</Badge>
                    ))
                  )}
                  {role.permissions.length > 4 && (
                    <Badge variant="secondary" className="text-xs">+{role.permissions.length - 4} more</Badge>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingRole(role)}
                >
                  <Pencil className="h-3 w-3 mr-1" />
                  Edit
                </Button>
                {!role.isSystem && (() => {
                  const hasPositions = (positionsByRole.get(role.id)?.length ?? 0) > 0
                  return (
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setDeletingRole(role)}
                      disabled={deleting || hasPositions}
                      title={hasPositions ? "Unlink all positions from this role before deleting" : undefined}
                    >
                      {hasPositions ? <AlertTriangle className="h-3 w-3" /> : <Trash2 className="h-3 w-3" />}
                    </Button>
                  )
                })()}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <CreateRoleDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        allPermissions={allPermissions}
      />

      <EditPermissionsDialog
        role={editingRole}
        onClose={() => setEditingRole(null)}
        allPermissions={allPermissions}
      />

      <AlertDialog open={!!deletingRole} onOpenChange={(v) => !v && setDeletingRole(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deletingRole?.label}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. Users assigned this role will lose their access.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deletingRole) {
                  deleteRole(deletingRole.id, { onSuccess: () => setDeletingRole(null) })
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
