"use client"

import { useState, useMemo } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import { 
  ShieldCheck, 
  Search, 
  Edit, 
  Users, 
  RefreshCw, 
  AlertCircle, 
  Plus, 
  Trash2 
} from "lucide-react"
import { 
  useRoles, 
  useUpdateRole, 
  useCreateRole, 
  useDeleteRole, 
  useUpdateRolePermissions, 
  usePermissions 
} from "@/lib/hooks/use-settings"
import { PermissionMatrix } from "./position-management"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"
import { useHasPermission } from "@/components/auth/permission-guard"

export function RolesManagement() {
  const hasPermission = useHasPermission()
  const canManageRoles = hasPermission("roles:manage")
  const { t } = useTranslation()
  const [search, setSearch] = useState("")
  const [editingRole, setEditingRole] = useState<any>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  
  const [formData, setFormData] = useState({
    name: "",
    label: "",
    selectedPermissionIds: new Set<string>()
  })

  const { data: roles = [], isLoading } = useRoles()
  const { data: allPermissions = [] } = usePermissions()
  
  const createMutation = useCreateRole()
  const updateMutation = useUpdateRole()
  const updatePermissionsMutation = useUpdateRolePermissions()
  const deleteMutation = useDeleteRole()

  const filteredRoles = useMemo(() => {
    return roles.filter((r: any) => 
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.label.toLowerCase().includes(search.toLowerCase())
    )
  }, [roles, search])

  const handleEdit = (role: any) => {
    setEditingRole(role)
    setFormData({
      name: role.name,
      label: role.label,
      selectedPermissionIds: new Set(role.permissions?.map((p: any) => p.id) ?? [])
    })
    setIsSheetOpen(true)
  }

  const handleAdd = () => {
    setEditingRole(null)
    setFormData({
      name: "",
      label: "",
      selectedPermissionIds: new Set<string>()
    })
    setIsSheetOpen(true)
  }

  const handleDelete = (role: any) => {
    if (role.isSystem) {
      toast.error(t('settings.roles.toast.cannot_delete_system', 'System roles cannot be deleted'))
      return
    }
    if (role.userCount > 0) {
      toast.error(t('settings.roles.toast.cannot_delete_assigned', 'Cannot delete role with assigned users'))
      return
    }
    if (confirm(t('settings.roles.delete_confirm', { defaultValue: `Are you sure you want to delete the role "${role.label}"?`, name: role.label }))) {
      deleteMutation.mutate(role.id)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.label.trim()) return

    try {
      if (editingRole) {
        // 1. Update display label
        await updateMutation.mutateAsync({ 
          id: editingRole.id, 
          label: formData.label.trim(),
          version: editingRole.version 
        })
        
        // 2. Update permissions (unless it's the ADMIN role, which always maintains all permissions)
        if (editingRole.name !== "ADMIN") {
          await updatePermissionsMutation.mutateAsync({
            id: editingRole.id,
            permissionIds: Array.from(formData.selectedPermissionIds)
          })
        }
        
        toast.success(t('settings.roles.toast.updated', 'Role updated successfully!'))
      } else {
        if (!formData.name.trim()) return
        
        // Normalize role name (uppercase, snake_case)
        const normalizedName = formData.name.trim().toUpperCase().replace(/\s+/g, '_')
        
        await createMutation.mutateAsync({
          name: normalizedName,
          label: formData.label.trim(),
          permissionIds: Array.from(formData.selectedPermissionIds)
        })
        
        toast.success(t('settings.roles.toast.created', 'Role created successfully!'))
      }
      setIsSheetOpen(false)
    } catch (err) {
      // Errors are handled inside the React Query hook toasts
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t('settings.roles_permissions')}</h2>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t('settings.roles.search_placeholder', 'Search roles...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 sm:w-64"
            />
          </div>
        </div>
        {canManageRoles && (
          <Button onClick={handleAdd} className="sm:self-end">
            <Plus className="h-4 w-4 mr-2" />
            {t('settings.roles.add_button', 'Add Role')}
          </Button>
        )}
      </div>

      <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
        <p className="text-sm text-blue-800 leading-relaxed">
          {t('settings.roles.system_roles_note', 'System roles (ADMIN, HR, MANAGER, EMPLOYEE) cannot be deleted, but their display labels and permissions can be adjusted (except for the Admin permission set, which always remains fully enabled).')}
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('employees.role')}</TableHead>
                <TableHead>{t('settings.roles.table.permissions', 'Permissions')}</TableHead>
                <TableHead>{t('settings.roles.table.assigned_users', 'Assigned Users')}</TableHead>
                <TableHead className="text-right">{t('common.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : filteredRoles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground italic">
                    {t('common.none')}
                  </TableCell>
                </TableRow>
              ) : (
                filteredRoles.map((role: any) => (
                  <TableRow key={role.id} className="group hover:bg-muted/30">
                    <TableCell>
                      <div className="space-y-1">
                        <p className="font-bold">{role.label}</p>
                        <Badge variant="outline" className="text-[10px] font-mono uppercase tracking-tighter h-4 px-1">
                          {role.name}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {role.permissions?.length || 0} {t('settings.positions.label.custom_permissions')}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Users className="h-3.5 w-3.5" />
                        {role.userCount || 0} {t('common.employees')}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canManageRoles && (
                          <Button variant="ghost" size="sm" className="h-8 gap-2" onClick={() => handleEdit(role)}>
                            <Edit className="h-3.5 w-3.5" />
                            {t('settings.roles.manage_role', 'Manage')}
                          </Button>
                        )}
                        {canManageRoles && !role.isSystem && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => handleDelete(role)}
                            disabled={role.userCount > 0}
                            title={role.userCount > 0 ? "Cannot delete role assigned to employees" : "Delete role"}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="sm:max-w-xl flex flex-col gap-0 p-0">
          <SheetHeader className="px-6 py-5 border-b">
            <SheetTitle>
              {editingRole 
                ? t('settings.roles.edit_title', { defaultValue: `Edit Role: ${editingRole?.name}`, name: editingRole?.name })
                : t('settings.roles.add_title', 'Create New Role')
              }
            </SheetTitle>
            <SheetDescription>
              {editingRole 
                ? t('settings.roles.edit_description', 'Configure display name and permissions for this role.')
                : t('settings.roles.add_description', 'Define role identifier, display label, and configure initial permissions.')
              }
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              {!editingRole && (
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="role-name">{t('settings.roles.label.role_key', 'Role Key (System Identifier)')}</Label>
                  <Input
                    id="role-name"
                    value={formData.name}
                    onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. RECRUITER"
                    required
                  />
                  <p className="text-[10px] text-muted-foreground italic">
                    {t('settings.roles.label.role_key_help', 'Required, must be alphanumeric (auto-converted to uppercase & snake_case).')}
                  </p>
                </div>
              )}

              <div className="col-span-2 space-y-2">
                <Label htmlFor="role-label">{t('settings.roles.label.display_label', 'Display Name')}</Label>
                <Input
                  id="role-label"
                  value={formData.label}
                  onChange={(e) => setFormData(p => ({ ...p, label: e.target.value }))}
                  placeholder="e.g. Recruiter"
                  required
                />
                <p className="text-[10px] text-muted-foreground italic">
                  {t('settings.roles.label.display_label_help', 'Display name used in selection lists and forms.')}
                </p>
              </div>
            </div>

            <Separator />

            <div className="space-y-4 pb-6">
              <div className="space-y-1">
                <Label className="text-base font-bold flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-primary" />
                  {t('settings.roles.label.granted_permissions', 'Granted Permissions')}
                </Label>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {editingRole?.name === "ADMIN" 
                    ? t('settings.roles.admin_permissions_warning', 'Admin role permissions are managed globally and are locked for safety.')
                    : t('settings.roles.granted_permissions_help', 'Select the fine-grained permissions you want to assign to this role. These act as fallback permissions for users who have this role but are not assigned a position.')
                  }
                </p>
              </div>
              
              <PermissionMatrix
                allPermissions={allPermissions}
                selectedIds={formData.selectedPermissionIds}
                inheritedIds={new Set<string>()} // Roles are the baseline fallback, no inherited permissions
                onChange={(id, checked) => {
                  setFormData(prev => {
                    const next = new Set(prev.selectedPermissionIds)
                    checked ? next.add(id) : next.delete(id)
                    return { ...prev, selectedPermissionIds: next }
                  })
                }}
                disabled={editingRole?.name === "ADMIN"}
              />
            </div>
          </div>

          <SheetFooter className="px-6 py-4 border-t bg-muted/20">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setIsSheetOpen(false)}
              disabled={createMutation.isPending || updateMutation.isPending || updatePermissionsMutation.isPending}
            >
              {t('common.cancel')}
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending || updatePermissionsMutation.isPending}
            >
              {(createMutation.isPending || updateMutation.isPending || updatePermissionsMutation.isPending) && (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingRole ? t('common.save') : t('common.add')}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
