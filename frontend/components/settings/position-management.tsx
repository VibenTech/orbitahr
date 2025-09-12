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
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Briefcase,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  Users,
} from "lucide-react"
import { apiClient, Position, Department } from "@/lib/api"
import { toast } from "sonner"

interface PositionManagementProps {
  positions: Position[]
  departments: Department[]
  loading: boolean
  onRefresh: () => Promise<void>
}

export function PositionManagement({ positions, departments, loading, onRefresh }: PositionManagementProps) {
  const [showPositionModal, setShowPositionModal] = useState(false)
  const [editingPosition, setEditingPosition] = useState<Position | null>(null)
  const [newPosition, setNewPosition] = useState({
    title: "",
    description: "",
    departmentId: "none"
  })
  const [showPositionDeleteModal, setShowPositionDeleteModal] = useState(false)
  const [positionToDelete, setPositionToDelete] = useState<Position | null>(null)

  const handleCreatePosition = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const positionData = {
        ...newPosition,
        departmentId: newPosition.departmentId === "none" ? null : newPosition.departmentId,
        isActive: true
      }
      const response = await apiClient.createPosition(positionData)
      
      if (response.success) {
        toast.success('Position created successfully!')
        setShowPositionModal(false)
        setNewPosition({ title: "", description: "", departmentId: "none" })
        await onRefresh()
      } else {
        toast.error(response.message || 'Failed to create position')
      }
    } catch (error) {
      console.error('Error creating position:', error)
      toast.error('Failed to create position')
    }
  }

  const handleUpdatePosition = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingPosition) return

    try {
      const updates = {
        title: editingPosition.title,
        description: editingPosition.description,
        departmentId: editingPosition.departmentId === "none" ? null : editingPosition.departmentId,
        isActive: editingPosition.isActive
      }

      const response = await apiClient.updatePosition(editingPosition.id, updates)
      
      if (response.success) {
        toast.success('Position updated successfully!')
        setEditingPosition(null)
        await onRefresh()
      } else {
        toast.error(response.message || 'Failed to update position')
      }
    } catch (error) {
      console.error('Error updating position:', error)
      toast.error('Failed to update position')
    }
  }

  const handleDeletePosition = (position: Position) => {
    setPositionToDelete(position)
    setShowPositionDeleteModal(true)
  }

  const confirmDeletePosition = async () => {
    if (!positionToDelete) return

    try {
      const response = await apiClient.deletePosition(positionToDelete.id)
      
      if (response.success) {
        toast.success('Position deleted successfully!')
        await onRefresh()
        setShowPositionDeleteModal(false)
        setPositionToDelete(null)
      } else {
        toast.error(response.message || 'Failed to delete position')
      }
    } catch (error) {
      console.error('Error deleting position:', error)
      toast.error('Failed to delete position')
    }
  }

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
              <CardDescription>Manage employee positions and job titles</CardDescription>
            </div>
            <Dialog open={showPositionModal} onOpenChange={setShowPositionModal}>
              <DialogTrigger asChild>
                <Button className="w-full sm:w-auto">
                  <Plus className="mr-2 h-4 w-4" />
                  Add Position
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[95vw] max-w-2xl mx-2 sm:mx-0">
                <DialogHeader>
                  <DialogTitle>Add New Position</DialogTitle>
                  <DialogDescription>Create a new position for your organization</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreatePosition} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="positionTitle">Position Title *</Label>
                    <Input
                      id="positionTitle"
                      value={newPosition.title}
                      onChange={(e) => setNewPosition(prev => ({ ...prev, title: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="positionDescription">Description</Label>
                    <Textarea
                      id="positionDescription"
                      value={newPosition.description}
                      onChange={(e) => setNewPosition(prev => ({ ...prev, description: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="positionDepartment">Department</Label>
                    <Select
                      value={newPosition.departmentId}
                      onValueChange={(value) => setNewPosition(prev => ({ ...prev, departmentId: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No Department</SelectItem>
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={() => setShowPositionModal(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={loading}>
                      {loading ? 'Creating...' : 'Create Position'}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {/* Desktop Table View */}
          <div className="hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Position Title</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Employees</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {positions.map((position) => (
                  <TableRow key={position.id}>
                    <TableCell>
                      <p className="font-medium">{position.title}</p>
                    </TableCell>
                    <TableCell>
                      {position.department ? (
                        <Badge variant="outline">{position.department.name}</Badge>
                      ) : (
                        <span className="text-muted-foreground">No department</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {position.description || 'No description'}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {position._count?.users || 0} employees
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={position.isActive ? "default" : "secondary"}>
                        {position.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingPosition(position)}
                          disabled={loading}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeletePosition(position)}
                          disabled={loading}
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
          <div className="block lg:hidden space-y-4">
            {positions.length === 0 ? (
              <div className="text-center py-8">
                <Briefcase className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium text-muted-foreground">No positions found</h3>
                <p className="text-sm text-muted-foreground">Create your first position to get started</p>
              </div>
            ) : (
              positions.map((position) => (
                <Card key={position.id} className="overflow-hidden">
                  <CardContent className="p-4">
                    <div className="space-y-4">
                      {/* Header */}
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-lg truncate">{position.title}</h3>
                          {position.department && (
                            <Badge variant="outline" className="mt-2">
                              {position.department.name}
                            </Badge>
                          )}
                        </div>
                        <Badge 
                          variant={position.isActive ? "default" : "secondary"}
                          className="flex-shrink-0 self-start sm:self-auto"
                        >
                          {position.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>

                      {/* Description */}
                      {position.description && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-muted-foreground">Description</p>
                          <p className="text-sm text-muted-foreground line-clamp-3">
                            {position.description}
                          </p>
                        </div>
                      )}

                      {/* Stats */}
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-2 border-t">
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center space-x-1">
                            <Users className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm font-medium">
                              {position._count?.users || 0} employees
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingPosition(position)}
                            disabled={loading}
                            className="flex items-center justify-center space-x-1 flex-1"
                          >
                            <Edit className="h-4 w-4" />
                            <span className="sm:hidden">Edit</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeletePosition(position)}
                            disabled={loading}
                            className="flex items-center justify-center space-x-1 flex-1"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span className="sm:hidden">Delete</span>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Edit Position Modal */}
      <Dialog open={!!editingPosition} onOpenChange={() => setEditingPosition(null)}>
        <DialogContent className="w-[95vw] max-w-2xl mx-2 sm:mx-0">
          <DialogHeader>
            <DialogTitle>Edit Position</DialogTitle>
            <DialogDescription>Update position information</DialogDescription>
          </DialogHeader>
          {editingPosition && (
            <form onSubmit={handleUpdatePosition} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="editPositionTitle">Position Title *</Label>
                <Input
                  id="editPositionTitle"
                  value={editingPosition.title}
                  onChange={(e) => setEditingPosition(prev => prev ? { ...prev, title: e.target.value } : null)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editPositionDescription">Description</Label>
                <Textarea
                  id="editPositionDescription"
                  value={editingPosition.description || ""}
                  onChange={(e) => setEditingPosition(prev => prev ? { ...prev, description: e.target.value } : null)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editPositionDepartment">Department</Label>
                <Select
                  value={editingPosition.departmentId || "none"}
                  onValueChange={(value) => setEditingPosition(prev => prev ? { ...prev, departmentId: value === "none" ? null : value } : null)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Department</SelectItem>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={editingPosition.isActive}
                  onCheckedChange={(checked) => setEditingPosition(prev => prev ? { ...prev, isActive: checked } : null)}
                />
                <Label>Active Position</Label>
              </div>
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setEditingPosition(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Updating...' : 'Update Position'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Position Confirmation Modal */}
      <Dialog open={showPositionDeleteModal} onOpenChange={setShowPositionDeleteModal}>
        <DialogContent className="w-[95vw] max-w-md mx-2 sm:mx-0">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              Delete Position
            </DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the position
              {positionToDelete && ` "${positionToDelete.title}"`} and remove all associated data.
            </DialogDescription>
          </DialogHeader>
          {positionToDelete && (
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg">
                <h4 className="font-medium">{positionToDelete.title}</h4>
                {positionToDelete.description && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {positionToDelete.description}
                  </p>
                )}
                <div className="flex items-center gap-4 mt-2">
                  <Badge variant="outline">
                    {positionToDelete._count?.users || 0} employees
                  </Badge>
                  <Badge variant={positionToDelete.isActive ? "default" : "secondary"}>
                    {positionToDelete.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowPositionDeleteModal(false)
                    setPositionToDelete(null)
                  }}
                  className="w-full sm:w-auto"
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={confirmDeletePosition}
                  disabled={loading}
                  className="w-full sm:w-auto"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Position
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
