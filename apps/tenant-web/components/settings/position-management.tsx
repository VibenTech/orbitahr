"use client"

import { useState, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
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
import { Briefcase, Plus, Edit, Trash2, RefreshCw, Users, ShieldCheck } from "lucide-react"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { Position, Department, Role, Permission } from "@/lib/api"
import {
  useCreatePosition,
  useUpdatePosition,
  useDeletePosition,
  useRoles,
  usePermissions,
} from "@/lib/hooks/use-settings"
import { z } from "zod"
import { toast } from "sonner"
import { requiredText, optionalLongText, validateForm, LIMITS } from "@/lib/validation/limits"

const positionSchema = z.object({
  title: requiredText("Position title", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
})

// ── Permission Matrix ──────────────────────────────────────────────────────────

interface PermissionMatrixProps {
  allPermissions: Permission[]
  selectedIds: Set<string>
  onChange: (id: string, checked: boolean) => void
}

function PermissionMatrix({ allPermissions, selectedIds, onChange }: PermissionMatrixProps) {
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
    <div className="space-y-3 pr-1">
      {Array.from(groups.entries()).map(([group, perms]) => (
        <div key={group}>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">{group}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {perms.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <Checkbox
                  checked={selectedIds.has(p.id)}
                  onCheckedChange={(v) => onChange(p.id, Boolean(v))}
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

// ── Position Form (shared for create + edit) ───────────────────────────────────

interface PositionFormState {
  title: string
  description: string
  departmentId: string
  roleId: string
  selectedPermissionIds: Set<string>
  isActive: boolean
}

interface PositionFormProps {
  form: PositionFormState
  departments: Department[]
  roles: Role[]
  allPermissions: Permission[]
  onChange: (updates: Partial<PositionFormState>) => void
  onPermissionChange: (id: string, checked: boolean) => void
  isEdit?: boolean
}

function PositionForm({ form, departments, roles, allPermissions, onChange, onPermissionChange, isEdit }: PositionFormProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="pos-title">Position Title *</Label>
          <Input
            id="pos-title"
            value={form.title}
            onChange={(e) => onChange({ title: e.target.value })}
            required
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="pos-role">Role (access family)</Label>
          <Select value={form.roleId} onValueChange={(v) => onChange({ roleId: v })}>
            <SelectTrigger id="pos-role">
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No Role</SelectItem>
              {roles.map((r) => (
                <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="pos-description">Description</Label>
        <Textarea
          id="pos-description"
          value={form.description}
          onChange={(e) => onChange({ description: e.target.value })}
          rows={2}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="pos-dept">Department (org chart)</Label>
        <Select value={form.departmentId} onValueChange={(v) => onChange({ departmentId: v })}>
          <SelectTrigger id="pos-dept">
            <SelectValue placeholder="Select department" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No Department</SelectItem>
            {departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-muted-foreground" />
          <Label>Permissions for this position</Label>
        </div>
        <p className="text-xs text-muted-foreground">
          These override the role's default permissions. If none are selected, the role's permissions apply as a fallback.
        </p>
        <ScrollArea className="h-[300px] rounded-md border">
          <div className="p-3">
            <PermissionMatrix
              allPermissions={allPermissions}
              selectedIds={form.selectedPermissionIds}
              onChange={onPermissionChange}
            />
          </div>
        </ScrollArea>
      </div>

      {isEdit && (
        <div className="flex items-center gap-2">
          <Switch
            checked={form.isActive}
            onCheckedChange={(v) => onChange({ isActive: v })}
          />
          <Label>Active Position</Label>
        </div>
      )}
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────────

interface PositionManagementProps {
  positions: Position[]
  departments: Department[]
  loading: boolean
}

export function PositionManagement({ positions, departments, loading }: PositionManagementProps) {
  const { data: roles = [] } = useRoles()
  const { data: allPermissions = [] } = usePermissions()

  const createMutation = useCreatePosition()
  const updateMutation = useUpdatePosition()
  const deleteMutation = useDeletePosition()

  const emptyForm = (): PositionFormState => ({
    title: "",
    description: "",
    departmentId: "none",
    roleId: "none",
    selectedPermissionIds: new Set(),
    isActive: true,
  })

  const [showCreate, setShowCreate] = useState(false)
  const [createForm, setCreateForm] = useState<PositionFormState>(emptyForm)

  const [editingPosition, setEditingPosition] = useState<Position | null>(null)
  const [editForm, setEditForm] = useState<PositionFormState>(emptyForm)

  const [deletingPosition, setDeletingPosition] = useState<Position | null>(null)

  const openEdit = (position: Position) => {
    setEditingPosition(position)
    setEditForm({
      title: position.title,
      description: position.description ?? "",
      departmentId: position.departmentId ?? "none",
      roleId: position.roleId ?? "none",
      selectedPermissionIds: new Set(position.permissions?.map((p) => p.id) ?? []),
      isActive: position.isActive,
    })
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    
    const validation = validateForm(positionSchema, createForm)
    if (!validation.success) {
      toast.error(validation.firstError || "Validation error")
      return
    }

    await createMutation.mutateAsync({
      title: createForm.title,
      description: createForm.description || undefined,
      departmentId: createForm.departmentId === "none" ? null : createForm.departmentId,
      roleId: createForm.roleId === "none" ? null : createForm.roleId,
      permissionIds: Array.from(createForm.selectedPermissionIds),
      isActive: true,
    })
    setShowCreate(false)
    setCreateForm(emptyForm())
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingPosition) return

    const validation = validateForm(positionSchema, editForm)
    if (!validation.success) {
      toast.error(validation.firstError || "Validation error")
      return
    }

    await updateMutation.mutateAsync({
      id: editingPosition.id,
      updates: {
        title: editForm.title,
        description: editForm.description || undefined,
        departmentId: editForm.departmentId === "none" ? null : editForm.departmentId,
        roleId: editForm.roleId === "none" ? null : editForm.roleId,
        permissionIds: Array.from(editForm.selectedPermissionIds),
        isActive: editForm.isActive,
      },
    })
    setEditingPosition(null)
  }

  const handleDelete = async () => {
    if (!deletingPosition) return
    await deleteMutation.mutateAsync(deletingPosition.id)
    setDeletingPosition(null)
  }

  const patchCreateForm = (updates: Partial<PositionFormState>) =>
    setCreateForm((prev) => ({ ...prev, ...updates }))

  const patchEditForm = (updates: Partial<PositionFormState>) =>
    setEditForm((prev) => ({ ...prev, ...updates }))

  const toggleCreatePerm = (id: string, checked: boolean) =>
    setCreateForm((prev) => {
      const next = new Set(prev.selectedPermissionIds)
      checked ? next.add(id) : next.delete(id)
      return { ...prev, selectedPermissionIds: next }
    })

  const toggleEditPerm = (id: string, checked: boolean) =>
    setEditForm((prev) => {
      const next = new Set(prev.selectedPermissionIds)
      checked ? next.add(id) : next.delete(id)
      return { ...prev, selectedPermissionIds: next }
    })

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="h-5 w-5" />
                Position Management
              </CardTitle>
              <CardDescription>
                Each position belongs to a role (access family) and carries its own permission set.
              </CardDescription>
            </div>
            <Button className="w-full sm:w-auto" onClick={() => setShowCreate(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Position
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {/* Desktop Table */}
          <div className="hidden lg:block max-h-[55vh] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {positions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No positions yet. Create one to get started.
                    </TableCell>
                  </TableRow>
                ) : (
                  positions.map((position) => (
                    <TableRow key={position.id}>
                      <TableCell className="font-medium">{position.title}</TableCell>
                      <TableCell>
                        {position.role ? (
                          <Badge variant="secondary">{position.role.label}</Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {position.department ? (
                          <Badge variant="outline">{position.department.name}</Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">
                          {position.permissions?.length ?? 0} permissions
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          <Users className="h-3 w-3 mr-1" />
                          {position._count?.users ?? 0}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={position.isActive ? "default" : "secondary"}>
                          {position.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" onClick={() => openEdit(position)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeletingPosition(position)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="block lg:hidden space-y-4 max-h-[55vh] overflow-y-auto">
            {positions.length === 0 ? (
              <div className="text-center py-8">
                <Briefcase className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No positions yet. Create one to get started.</p>
              </div>
            ) : (
              positions.map((position) => (
                <Card key={position.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{position.title}</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {position.role && <Badge variant="secondary">{position.role.label}</Badge>}
                          {position.department && <Badge variant="outline">{position.department.name}</Badge>}
                          <Badge variant={position.isActive ? "default" : "secondary"}>
                            {position.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    {position.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2">{position.description}</p>
                    )}
                    <div className="flex items-center justify-between pt-2 border-t">
                      <div className="flex gap-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" /> {position._count?.users ?? 0} users
                        </span>
                        <span className="flex items-center gap-1">
                          <ShieldCheck className="h-3 w-3" /> {position.permissions?.length ?? 0} perms
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEdit(position)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeletingPosition(position)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Add position sheet */}
      <Sheet open={showCreate} onOpenChange={setShowCreate}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Add New Position</SheetTitle>
            <SheetDescription>Define the job title, role family, and exact permissions.</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreate} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <PositionForm
                form={createForm}
                departments={departments}
                roles={roles}
                allPermissions={allPermissions}
                onChange={patchCreateForm}
                onPermissionChange={toggleCreatePerm}
              />
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={createMutation.isPending || !createForm.title}
              >
                {createMutation.isPending ? "Creating…" : "Create position"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Edit position sheet */}
      <Sheet open={!!editingPosition} onOpenChange={(open) => { if (!open) setEditingPosition(null) }}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-2xl">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Edit Position</SheetTitle>
            <SheetDescription>Update role, department, and permissions for this position.</SheetDescription>
          </SheetHeader>
          {editingPosition && (
            <form onSubmit={handleUpdate} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 py-5">
                <PositionForm
                  form={editForm}
                  departments={departments}
                  roles={roles}
                  allPermissions={allPermissions}
                  onChange={patchEditForm}
                  onPermissionChange={toggleEditPerm}
                  isEdit
                />
              </div>
              <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setEditingPosition(null)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={updateMutation.isPending || !editForm.title}
                >
                  {updateMutation.isPending ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingPosition} onOpenChange={(v) => !v && setDeletingPosition(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deletingPosition?.title}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone. Users assigned this position will lose their position-level permissions
              and fall back to their role's permissions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
            >
              {deleteMutation.isPending ? (
                <><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Deleting…</>
              ) : "Delete Position"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
