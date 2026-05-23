"use client"

import { useState } from "react"
import { useTranslation } from "react-i18next"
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
} from "@/components/ui/sheet"
import {
  Building,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
} from "lucide-react"
import { Department, Manager } from "@/lib/api"
import { useCreateDepartment, useUpdateDepartment, useDeleteDepartment } from "@/lib/hooks/use-settings"
import { z } from "zod"
import { toast } from "sonner"
import { requiredText, optionalLongText, validateForm, LIMITS } from "@/lib/validation/limits"

const departmentSchema = z.object({
  name: requiredText("Name", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
})

interface DepartmentManagementProps {
  departments: Department[]
  managers: Manager[]
  loading: boolean
}

export function DepartmentManagement({ departments, managers, loading }: DepartmentManagementProps) {
  const { t } = useTranslation()
  const [showDepartmentModal, setShowDepartmentModal] = useState(false)
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null)
  const [newDepartment, setNewDepartment] = useState({
    name: "",
    description: "",
    managerId: "none",
    isActive: true
  })
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [departmentToDelete, setDepartmentToDelete] = useState<Department | null>(null)

  // React Query mutations
  const createDepartmentMutation = useCreateDepartment()
  const updateDepartmentMutation = useUpdateDepartment()
  const deleteDepartmentMutation = useDeleteDepartment()

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault()
    
    const validation = validateForm(departmentSchema, newDepartment)
    if (!validation.success) {
      toast.error(validation.firstError || t('common.unexpected_error'))
      return
    }

    const departmentData = {
      ...newDepartment,
      managerId: newDepartment.managerId === "none" ? null : newDepartment.managerId
    }
    
    createDepartmentMutation.mutate(departmentData, {
      onSuccess: () => {
        setShowDepartmentModal(false)
        setNewDepartment({ name: "", description: "", managerId: "none", isActive: true })
      }
    })
  }

  const handleUpdateDepartment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingDepartment) return

    const validation = validateForm(departmentSchema, editingDepartment)
    if (!validation.success) {
      toast.error(validation.firstError || t('common.unexpected_error'))
      return
    }

    const updates = {
      name: editingDepartment.name,
      description: editingDepartment.description,
      managerId: editingDepartment.managerId === "none" ? null : editingDepartment.managerId,
      isActive: editingDepartment.isActive
    }

    updateDepartmentMutation.mutate(
      { id: editingDepartment.id, updates },
      {
        onSuccess: () => {
          setEditingDepartment(null)
        }
      }
    )
  }

  const handleDeleteDepartment = (department: Department) => {
    setDepartmentToDelete(department)
    setShowDeleteModal(true)
  }

  const confirmDeleteDepartment = async () => {
    if (!departmentToDelete) return

    deleteDepartmentMutation.mutate(departmentToDelete.id, {
      onSuccess: () => {
        setShowDeleteModal(false)
        setDepartmentToDelete(null)
      }
    })
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Building className="h-5 w-5" />
                {t('settings.departments.title')}
              </CardTitle>
              <CardDescription>{t('settings.departments.subtitle')}</CardDescription>
            </div>
            <Button className="w-full sm:w-auto" onClick={() => setShowDepartmentModal(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t('settings.departments.add_button')}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('settings.departments.table.name')}</TableHead>
                  <TableHead>{t('settings.departments.table.manager')}</TableHead>
                  <TableHead>{t('settings.departments.table.employees')}</TableHead>
                  <TableHead>{t('settings.departments.table.status')}</TableHead>
                  <TableHead>{t('settings.departments.table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.map((dept) => (
                  <TableRow key={dept.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{dept.name}</p>
                        {dept.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {dept.description}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {dept.manager ? (
                        <div>
                          <p className="font-medium">{dept.manager.firstName} {dept.manager.lastName}</p>
                          <p className="text-sm text-muted-foreground">{dept.manager.email}</p>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">{t('settings.departments.table.no_manager')}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {t('settings.departments.table.employees_count', { count: dept._count?.users || 0 })}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={dept.isActive ? "default" : "secondary"}>
                        {dept.isActive ? t('common.active') : t('common.inactive')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingDepartment(dept)}
                          disabled={updateDepartmentMutation.isPending}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteDepartment(dept)}
                          disabled={updateDepartmentMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden space-y-4">
            {departments.map((dept) => (
              <Card key={dept.id}>
                <CardContent className="p-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-medium">{dept.name}</h3>
                        {dept.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                            {dept.description}
                          </p>
                        )}
                      </div>
                      <Badge variant={dept.isActive ? "default" : "secondary"}>
                        {dept.isActive ? t('common.active') : t('common.inactive')}
                      </Badge>
                    </div>

                    {/* Manager Info */}
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">{t('common.manager')}</p>
                      {dept.manager ? (
                        <div>
                          <p className="text-sm">{dept.manager.firstName} {dept.manager.lastName}</p>
                          <p className="text-xs text-muted-foreground">{dept.manager.email}</p>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">{t('settings.departments.table.no_manager')}</p>
                      )}
                    </div>

                    {/* Employees Count */}
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">{t('common.employees')}</p>
                      <Badge variant="outline">
                        {t('settings.departments.table.employees_count', { count: dept._count?.users || 0 })}
                      </Badge>
                    </div>

                    {/* Actions */}
                    <div className="flex space-x-2 pt-2 border-t">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingDepartment(dept)}
                        disabled={updateDepartmentMutation.isPending}
                        className="flex-1"
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        {t('common.edit')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteDepartment(dept)}
                        disabled={updateDepartmentMutation.isPending}
                        className="flex-1"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        {t('common.delete')}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Add department sheet */}
      <Sheet open={showDepartmentModal} onOpenChange={setShowDepartmentModal}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t('settings.departments.add_title')}</SheetTitle>
            <SheetDescription>{t('settings.departments.add_description')}</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreateDepartment} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="departmentName">{t('settings.departments.label.name')}</Label>
                <Input
                  id="departmentName"
                  value={newDepartment.name}
                  onChange={(e) => setNewDepartment((prev) => ({ ...prev, name: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="departmentDescription">{t('common.description')}</Label>
                <Textarea
                  id="departmentDescription"
                  value={newDepartment.description}
                  onChange={(e) => setNewDepartment((prev) => ({ ...prev, description: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="departmentManager">{t('common.manager')}</Label>
                <Select
                  value={newDepartment.managerId}
                  onValueChange={(value) => setNewDepartment((prev) => ({ ...prev, managerId: value }))}
                >
                  <SelectTrigger id="departmentManager">
                    <SelectValue placeholder={t('settings.departments.placeholder.manager')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('common.none')}</SelectItem>
                    {managers.map((manager) => (
                      <SelectItem key={manager.id} value={manager.id}>
                        {manager.firstName} {manager.lastName} ({manager.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label className="text-base font-medium">{t('common.status')}</Label>
                  <p className="text-sm text-muted-foreground">{t('settings.departments.label.status_description')}</p>
                </div>
                <Switch
                  checked={newDepartment.isActive}
                  onCheckedChange={(checked) => setNewDepartment((prev) => ({ ...prev, isActive: checked }))}
                />
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setShowDepartmentModal(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" className="flex-1" disabled={createDepartmentMutation.isPending}>
                {createDepartmentMutation.isPending ? t('common.creating') : t('settings.departments.add_button')}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Edit department sheet */}
      <Sheet open={!!editingDepartment} onOpenChange={(open) => { if (!open) setEditingDepartment(null) }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t('settings.departments.edit_title')}</SheetTitle>
            <SheetDescription>{t('settings.departments.edit_description')}</SheetDescription>
          </SheetHeader>
          {editingDepartment && (
            <form onSubmit={handleUpdateDepartment} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <div className="space-y-2">
                  <Label htmlFor="editDepartmentName">{t('settings.departments.label.name')}</Label>
                  <Input
                    id="editDepartmentName"
                    value={editingDepartment.name}
                    onChange={(e) =>
                      setEditingDepartment((prev: Department | null) =>
                        prev ? { ...prev, name: e.target.value } : null
                      )
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="editDepartmentDescription">{t('common.description')}</Label>
                  <Textarea
                    id="editDepartmentDescription"
                    value={editingDepartment.description || ""}
                    onChange={(e) =>
                      setEditingDepartment((prev: Department | null) =>
                        prev ? { ...prev, description: e.target.value } : null
                      )
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="editDepartmentManager">{t('common.manager')}</Label>
                  <Select
                    value={editingDepartment.managerId || "none"}
                    onValueChange={(value) =>
                      setEditingDepartment((prev: Department | null) =>
                        prev ? { ...prev, managerId: value === "none" ? null : value } : null
                      )
                    }
                  >
                    <SelectTrigger id="editDepartmentManager">
                      <SelectValue placeholder={t('settings.departments.placeholder.manager')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t('common.none')}</SelectItem>
                      {managers.map((manager) => (
                        <SelectItem key={manager.id} value={manager.id}>
                          {manager.firstName} {manager.lastName} ({manager.role})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">{t('common.status')}</Label>
                    <p className="text-sm text-muted-foreground">{t('settings.departments.label.status_description')}</p>
                  </div>
                  <Switch
                    checked={editingDepartment.isActive ?? true}
                    onCheckedChange={(checked) =>
                      setEditingDepartment((prev: Department | null) =>
                        prev ? { ...prev, isActive: checked } : null
                      )
                    }
                  />
                </div>
              </div>
              <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setEditingDepartment(null)}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" className="flex-1" disabled={updateDepartmentMutation.isPending}>
                  {updateDepartmentMutation.isPending ? t('common.updating') : t('common.save_changes')}
                </Button>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>

      {/* Delete Department Confirmation Modal */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent className="w-[95vw] max-w-md mx-2">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              {t('settings.departments.delete_title')}
            </DialogTitle>
            <DialogDescription>
              {t('settings.departments.delete_description', { name: departmentToDelete?.name || "" })}
            </DialogDescription>
          </DialogHeader>
          {departmentToDelete && (
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg">
                <h4 className="font-medium">{departmentToDelete.name}</h4>
                {departmentToDelete.description && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {departmentToDelete.description}
                  </p>
                )}
                <div className="flex items-center gap-4 mt-2">
                  <Badge variant="outline">
                    {t('settings.departments.table.employees_count', { count: departmentToDelete._count?.users || 0 })}
                  </Badge>
                  <Badge variant={departmentToDelete.isActive ? "default" : "secondary"}>
                    {departmentToDelete.isActive ? t('common.active') : t('common.inactive')}
                  </Badge>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowDeleteModal(false)
                    setDepartmentToDelete(null)
                  }}
                  className="w-full sm:w-auto"
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  variant="destructive"
                  onClick={confirmDeleteDepartment}
                  disabled={deleteDepartmentMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {deleteDepartmentMutation.isPending ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      {t('common.deleting')}
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      {t('settings.departments.delete_title')}
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
