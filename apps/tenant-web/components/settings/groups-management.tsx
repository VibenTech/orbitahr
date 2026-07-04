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
  RefreshCw, 
  Plus, 
  Trash2,
  FolderOpen
} from "lucide-react"
import { 
  usePermissionGroups, 
  useCreatePermissionGroup, 
  useUpdatePermissionGroup, 
  useDeletePermissionGroup, 
  usePermissions 
} from "@/lib/hooks/use-settings"
import { PermissionMatrix } from "./position-management"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"
import { useHasPermission } from "@/components/auth/permission-guard"

export function GroupsManagement() {
  const hasPermission = useHasPermission()
  const canManageGroups = hasPermission("roles:manage")
  const { t } = useTranslation()
  const [search, setSearch] = useState("")
  const [editingGroup, setEditingGroup] = useState<any>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    selectedPermissionIds: new Set<string>()
  })

  const { data: groups = [], isLoading } = usePermissionGroups()
  const { data: allPermissions = [] } = usePermissions()
  
  const createMutation = useCreatePermissionGroup()
  const updateMutation = useUpdatePermissionGroup()
  const deleteMutation = useDeletePermissionGroup()

  const filteredGroups = useMemo(() => {
    return groups.filter((g: any) => 
      g.name.toLowerCase().includes(search.toLowerCase()) ||
      (g.description || "").toLowerCase().includes(search.toLowerCase())
    )
  }, [groups, search])

  const handleEdit = (group: any) => {
    setEditingGroup(group)
    setFormData({
      name: group.name,
      description: group.description || "",
      selectedPermissionIds: new Set(group.permissions?.map((p: any) => p.id) ?? [])
    })
    setIsSheetOpen(true)
  }

  const handleAdd = () => {
    setEditingGroup(null)
    setFormData({
      name: "",
      description: "",
      selectedPermissionIds: new Set<string>()
    })
    setIsSheetOpen(true)
  }

  const handleDelete = (group: any) => {
    if (confirm(`Are you sure you want to delete the permission group "${group.name}"?`)) {
      deleteMutation.mutate(group.id)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name.trim()) return

    try {
      if (editingGroup) {
        await updateMutation.mutateAsync({ 
          id: editingGroup.id, 
          data: {
            name: formData.name.trim(),
            description: formData.description.trim(),
            permissionIds: Array.from(formData.selectedPermissionIds)
          }
        })
      } else {
        await createMutation.mutateAsync({
          name: formData.name.trim(),
          description: formData.description.trim(),
          permissionIds: Array.from(formData.selectedPermissionIds)
        })
      }
      setIsSheetOpen(false)
    } catch (err) {
      // Handled in hooks
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t('settings.tabs.permission_groups', 'Permission Groups')}</h2>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t('settings.groups.search_placeholder', 'Search permission groups...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 sm:w-64"
            />
          </div>
        </div>
        {canManageGroups && (
          <Button onClick={handleAdd} className="sm:self-end">
            <Plus className="h-4 w-4 mr-2" />
            {t('settings.groups.add_button', 'Add Group')}
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('common.name')}</TableHead>
                <TableHead>{t('common.description')}</TableHead>
                <TableHead>{t('settings.roles.table.permissions', 'Permissions')}</TableHead>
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
              ) : filteredGroups.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground italic">
                    {t('common.none')}
                  </TableCell>
                </TableRow>
              ) : (
                filteredGroups.map((group: any) => (
                  <TableRow key={group.id} className="group hover:bg-muted/30">
                    <TableCell className="font-bold">{group.name}</TableCell>
                    <TableCell className="text-muted-foreground text-sm max-w-xs truncate">{group.description || t('common.none')}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {group.permissions?.length || 0} {t('settings.positions.label.custom_permissions')}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canManageGroups && (
                          <Button variant="ghost" size="sm" className="h-8 gap-2" onClick={() => handleEdit(group)}>
                            <Edit className="h-3.5 w-3.5" />
                            {t('common.manage', 'Manage')}
                          </Button>
                        )}
                        {canManageGroups && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => handleDelete(group)}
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
              {editingGroup 
                ? t('settings.groups.edit_title', `Edit Permission Group: ${editingGroup?.name}`)
                : t('settings.groups.add_title', 'Create Permission Group')
              }
            </SheetTitle>
            <SheetDescription>
              {t('settings.groups.sheet_desc', 'Define group name, description and configure permissions for dynamic assignment.')}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="group-name">{t('common.name')}</Label>
                <Input
                  id="group-name"
                  value={formData.name}
                  onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Attendance Viewers"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="group-desc">{t('common.description')}</Label>
                <Input
                  id="group-desc"
                  value={formData.description}
                  onChange={(e) => setFormData(p => ({ ...p, description: e.target.value }))}
                  placeholder="e.g. Allows viewing of company-wide attendance logs"
                />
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
                  {t('settings.groups.granted_help', 'Select the fine-grained permissions included in this permission group.')}
                </p>
              </div>
              
              <PermissionMatrix
                allPermissions={allPermissions}
                selectedIds={formData.selectedPermissionIds}
                inheritedIds={new Set<string>()}
                onChange={(id, checked) => {
                  setFormData(prev => {
                    const next = new Set(prev.selectedPermissionIds)
                    checked ? next.add(id) : next.delete(id)
                    return { ...prev, selectedPermissionIds: next }
                  })
                }}
              />
            </div>
          </div>

          <SheetFooter className="px-6 py-4 border-t bg-muted/20">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setIsSheetOpen(false)}
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {t('common.cancel')}
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingGroup ? t('common.save') : t('common.add')}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
