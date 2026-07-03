"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet"
import {
  Building,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  Search,
} from "lucide-react"
import { Department, Manager } from "@/lib/api"
import { useCreateDepartment, useUpdateDepartment, useDeleteDepartment } from "@/lib/hooks/use-settings"
import { z } from "zod"
import { toast } from "sonner"
import { requiredText, optionalLongText, validateForm, LIMITS } from "@/lib/validation/limits"
import { useTranslation } from "react-i18next"
import { useHasPermission } from "@/components/auth/permission-guard"

interface DepartmentManagementProps {
  departments: Department[]
  managers: Manager[]
  loading: boolean
}

export function DepartmentManagement({ departments, managers, loading }: DepartmentManagementProps) {
  const hasPermission = useHasPermission()
  const canManageDepartments = hasPermission("settings:edit")
  const { t } = useTranslation()
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [editingDept, setEditingDept] = useState<Department | null>(null)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deptToDelete, setDeptToDelete] = useState<Department | null>(null)

  const departmentSchema = z.object({
    name: requiredText(t('settings.departments.label.name'), LIMITS.NAME),
    description: optionalLongText(t('settings.departments.label.description') || "Description", LIMITS.LONG),
  })

  const [formData, setFormData] = useState({
    name: "",
    managerId: "none",
    description: "",
    isActive: true,
  })

  const createMutation = useCreateDepartment()
  const updateMutation = useUpdateDepartment()
  const deleteMutation = useDeleteDepartment()

  const handleOpenSheet = (dept?: Department) => {
    if (dept) {
      setEditingDept(dept)
      setFormData({
        name: dept.name,
        managerId: dept.managerId || "none",
        description: dept.description || "",
        isActive: !!dept.isActive,
      })
    } else {
      setEditingDept(null)
      setFormData({
        name: "",
        managerId: "none",
        description: "",
        isActive: true,
      })
    }
    setIsSheetOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    const result = validateForm(departmentSchema, formData)
    if (!result.success) {
      toast.error(result.firstError)
      return
    }

    const payload = {
      name: formData.name,
      description: formData.description,
      isActive: formData.isActive,
      managerId: formData.managerId === "none" ? null : formData.managerId,
    }

    try {
      if (editingDept) {
        await updateMutation.mutateAsync({ id: editingDept.id, updates: payload })
        toast.success(t('profile.update_success'))
      } else {
        await createMutation.mutateAsync(payload)
        toast.success(t('profile.company_saved'))
      }
      setIsSheetOpen(false)
    } catch (err) {}
  }

  const handleDelete = async () => {
    if (!deptToDelete) return
    try {
      await deleteMutation.mutateAsync(deptToDelete.id)
      toast.success(t('common.delete_success') || "Department deleted")
      setShowDeleteDialog(false)
      setDeptToDelete(null)
    } catch (err) {}
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t('settings.departments.title')}</h2>
          <p className="text-sm text-muted-foreground">{t('settings.departments.subtitle')}</p>
        </div>
        {canManageDepartments && (
          <Button onClick={() => handleOpenSheet()}>
            <Plus className="h-4 w-4 mr-2" />
            {t('settings.departments.add_button')}
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('settings.departments.table.name')}</TableHead>
                <TableHead>{t('settings.departments.table.manager')}</TableHead>
                <TableHead>{t('settings.departments.table.employees')}</TableHead>
                <TableHead>{t('settings.departments.table.status')}</TableHead>
                <TableHead className="text-right">{t('settings.departments.table.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : departments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground italic">
                    {t('settings.departments.table.no_results')}
                  </TableCell>
                </TableRow>
              ) : (
                departments.map((dept) => (
                  <TableRow key={dept.id}>
                    <TableCell className="font-bold">{dept.name}</TableCell>
                    <TableCell>
                      {dept.manager ? (
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary">
                            {dept.manager.firstName[0]}{dept.manager.lastName[0]}
                          </div>
                          <span className="text-sm font-medium">{dept.manager.firstName} {dept.manager.lastName}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground italic">{t('settings.departments.table.no_manager')}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="font-bold text-[10px] uppercase">
                        {dept._count?.users === 1 
                          ? t('settings.departments.table.employees_count_singular', { count: dept._count.users })
                          : t('settings.departments.table.employees_count', { count: dept._count?.users || 0 })
                        }
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={dept.isActive ? "default" : "secondary"} className="font-bold text-[10px] uppercase">
                        {dept.isActive ? t('common.active') : t('common.inactive')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {canManageDepartments && (
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenSheet(dept)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                        )}
                        {canManageDepartments && (
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => {
                            setDeptToDelete(dept)
                            setShowDeleteDialog(true)
                          }}>
                            <Trash2 className="h-4 w-4" />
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
            <SheetTitle>{editingDept ? t('settings.departments.edit_title') : t('settings.departments.add_title')}</SheetTitle>
            <SheetDescription>
              {editingDept ? t('settings.departments.edit_description') : t('settings.departments.add_description')}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 space-y-2">
                  <Label htmlFor="dept-name">{t('settings.departments.label.name')}</Label>
                  <Input
                    id="dept-name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder={t('settings.departments.placeholder.name')}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dept-manager">{t('settings.departments.label.manager')}</Label>
                  <Select
                    value={formData.managerId}
                    onValueChange={(val) => setFormData(prev => ({ ...prev, managerId: val }))}
                  >
                    <SelectTrigger id="dept-manager">
                      <SelectValue placeholder={t('settings.departments.placeholder.manager')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t('common.none')}</SelectItem>
                      {managers.map((m) => (
                        <SelectItem key={m.id} value={m.id}>{m.firstName} {m.lastName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>{t('settings.departments.label.status')}</Label>
                  <div className="flex items-center gap-3 h-10 px-3 rounded-lg border bg-muted/20">
                    <Switch
                      checked={formData.isActive}
                      onCheckedChange={(val) => setFormData(prev => ({ ...prev, isActive: val }))}
                    />
                    <span className="text-xs font-bold uppercase">
                      {formData.isActive ? t('common.active') : t('common.inactive')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dept-desc">{t('settings.departments.label.description')}</Label>
                <Textarea
                  id="dept-desc"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  rows={4}
                  placeholder={t('settings.departments.placeholder.description')}
                />
              </div>
            </div>

            <SheetFooter className="px-6 py-4 border-t bg-muted/20">
              <Button type="button" variant="outline" onClick={() => setIsSheetOpen(false)} disabled={createMutation.isPending || updateMutation.isPending}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {(createMutation.isPending || updateMutation.isPending) && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
                {editingDept ? t('common.save') : t('common.add')}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('settings.departments.delete_title')}</DialogTitle>
            <DialogDescription>
              {t('settings.departments.delete_description', { name: deptToDelete?.name })}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>{t('common.cancel')}</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
              {t('common.delete')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
