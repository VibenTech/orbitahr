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
      toast.error(validation.firstError || "Validation error")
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
      toast.error(validation.firstError || "Validation error")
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
                Department Management
              </CardTitle>
              <CardDescription>Manage your organization's departments and teams</CardDescription>
            </div>
            <Button className="w-full sm:w-auto" onClick={() => setShowDepartmentModal(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Department
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Desktop Table View */}
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department Name</TableHead>
                  <TableHead>Manager</TableHead>
                  <TableHead>Employees</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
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
                        <span className="text-muted-foreground">No manager assigned</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {dept._count?.users || 0} employees
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={dept.isActive ? "default" : "secondary"}>
                        {dept.isActive ? "Active" : "Inactive"}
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
                        {dept.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>

                    {/* Manager Info */}
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">Manager</p>
                      {dept.manager ? (
                        <div>
                          <p className="text-sm">{dept.manager.firstName} {dept.manager.lastName}</p>
                          <p className="text-xs text-muted-foreground">{dept.manager.email}</p>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">No manager assigned</p>
                      )}
                    </div>

                    {/* Employees Count */}
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground">Employees</p>
                      <Badge variant="outline">
                        {dept._count?.users || 0} employees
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
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteDepartment(dept)}
                        disabled={updateDepartmentMutation.isPending}
                        className="flex-1"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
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
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Add New Department</SheetTitle>
            <SheetDescription>Create a new department for your organization</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreateDepartment} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="departmentName">Department Name *</Label>
                <Input
                  id="departmentName"
                  value={newDepartment.name}
                  onChange={(e) => setNewDepartment((prev) => ({ ...prev, name: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="departmentDescription">Description</Label>
                <Textarea
                  id="departmentDescription"
                  value={newDepartment.description}
                  onChange={(e) => setNewDepartment((prev) => ({ ...prev, description: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="departmentManager">Manager</Label>
                <Select
                  value={newDepartment.managerId}
                  onValueChange={(value) => setNewDepartment((prev) => ({ ...prev, managerId: value }))}
                >
                  <SelectTrigger id="departmentManager">
                    <SelectValue placeholder="Select manager" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Manager</SelectItem>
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
                  <Label className="text-base font-medium">Status</Label>
                  <p className="text-sm text-muted-foreground">Enable or disable this department</p>
                </div>
                <Switch
                  checked={newDepartment.isActive}
                  onCheckedChange={(checked) => setNewDepartment((prev) => ({ ...prev, isActive: checked }))}
                />
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setShowDepartmentModal(false)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={createDepartmentMutation.isPending}>
                {createDepartmentMutation.isPending ? "Creating…" : "Create department"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Edit department sheet */}
      <Sheet open={!!editingDepartment} onOpenChange={(open) => { if (!open) setEditingDepartment(null) }}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Edit Department</SheetTitle>
            <SheetDescription>Update department information</SheetDescription>
          </SheetHeader>
          {editingDepartment && (
            <form onSubmit={handleUpdateDepartment} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <div className="space-y-2">
                  <Label htmlFor="editDepartmentName">Department Name *</Label>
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
                  <Label htmlFor="editDepartmentDescription">Description</Label>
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
                  <Label htmlFor="editDepartmentManager">Manager</Label>
                  <Select
                    value={editingDepartment.managerId || "none"}
                    onValueChange={(value) =>
                      setEditingDepartment((prev: Department | null) =>
                        prev ? { ...prev, managerId: value === "none" ? null : value } : null
                      )
                    }
                  >
                    <SelectTrigger id="editDepartmentManager">
                      <SelectValue placeholder="Select manager" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Manager</SelectItem>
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
                    <Label className="text-base font-medium">Status</Label>
                    <p className="text-sm text-muted-foreground">Enable or disable this department</p>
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
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={updateDepartmentMutation.isPending}>
                  {updateDepartmentMutation.isPending ? "Updating…" : "Save changes"}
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
              Delete Department
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the department
              {departmentToDelete && ` "${departmentToDelete.name}"`} and remove all associated data.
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
                    {departmentToDelete._count?.users || 0} employees
                  </Badge>
                  <Badge variant={departmentToDelete.isActive ? "default" : "secondary"}>
                    {departmentToDelete.isActive ? "Active" : "Inactive"}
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
                  Cancel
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
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Department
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
