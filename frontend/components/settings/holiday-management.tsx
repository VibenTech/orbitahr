"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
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
  CalendarDays,
  Plus,
  Edit,
  Trash2,
} from "lucide-react"
import { apiClient, PublicHoliday } from "@/lib/api"
import { toast } from "sonner"

interface HolidayManagementProps {
  holidays: PublicHoliday[]
  loading: boolean
  onRefresh: () => Promise<void>
}

export function HolidayManagement({ holidays, loading, onRefresh }: HolidayManagementProps) {
  const [showHolidayModal, setShowHolidayModal] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState<PublicHoliday | null>(null)
  const [newHoliday, setNewHoliday] = useState({
    name: "",
    date: "",
    description: "",
    isRecurring: false
  })

  const handleCreateHoliday = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const holidayData = {
        ...newHoliday,
        companyId: "temp-company-id" // This should come from user context
      }
      const response = await apiClient.createHoliday(holidayData)
      
      if (response.success) {
        toast.success('Holiday created successfully!')
        setShowHolidayModal(false)
        setNewHoliday({ name: "", date: "", description: "", isRecurring: false })
        await onRefresh()
      } else {
        toast.error(response.message || 'Failed to create holiday')
      }
    } catch (error) {
      console.error('Error creating holiday:', error)
      toast.error('Failed to create holiday')
    }
  }

  const handleUpdateHoliday = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingHoliday) return

    try {
      const updates = {
        name: editingHoliday.name,
        date: editingHoliday.date,
        description: editingHoliday.description,
        isRecurring: editingHoliday.isRecurring
      }

      const response = await apiClient.updateHoliday(editingHoliday.id, updates)
      
      if (response.success) {
        toast.success('Holiday updated successfully!')
        setEditingHoliday(null)
        await onRefresh()
      } else {
        toast.error(response.message || 'Failed to update holiday')
      }
    } catch (error) {
      console.error('Error updating holiday:', error)
      toast.error('Failed to update holiday')
    }
  }

  const handleDeleteHoliday = async (holidayId: string) => {
    try {
      const response = await apiClient.deleteHoliday(holidayId)
      
      if (response.success) {
        toast.success('Holiday deleted successfully!')
        await onRefresh()
      } else {
        toast.error(response.message || 'Failed to delete holiday')
      }
    } catch (error) {
      console.error('Error deleting holiday:', error)
      toast.error('Failed to delete holiday')
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5" />
                Public Holidays Management
              </CardTitle>
              <CardDescription>Manage company public holidays and recurring holidays</CardDescription>
            </div>
            <Dialog open={showHolidayModal} onOpenChange={setShowHolidayModal}>
              <DialogTrigger asChild>
                <Button className="w-full sm:w-auto">
                  <Plus className="mr-2 h-4 w-4" />
                  Add Holiday
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[95vw] max-w-2xl mx-2 sm:mx-0">
                <DialogHeader>
                  <DialogTitle>Add New Holiday</DialogTitle>
                  <DialogDescription>Create a new public holiday for your organization</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateHoliday} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="holidayName">Holiday Name *</Label>
                    <Input
                      id="holidayName"
                      value={newHoliday.name}
                      onChange={(e) => setNewHoliday(prev => ({ ...prev, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="holidayDate">Date *</Label>
                    <Input
                      id="holidayDate"
                      type="date"
                      value={newHoliday.date}
                      onChange={(e) => setNewHoliday(prev => ({ ...prev, date: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="holidayDescription">Description</Label>
                    <Textarea
                      id="holidayDescription"
                      value={newHoliday.description}
                      onChange={(e) => setNewHoliday(prev => ({ ...prev, description: e.target.value }))}
                    />
                  </div>
                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={newHoliday.isRecurring}
                      onCheckedChange={(checked) => setNewHoliday(prev => ({ ...prev, isRecurring: checked }))}
                    />
                    <Label>Recurring Holiday</Label>
                  </div>
                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={() => setShowHolidayModal(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={loading}>
                      {loading ? 'Creating...' : 'Create Holiday'}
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
                  <TableHead>Holiday Name</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {holidays.map((holiday) => (
                  <TableRow key={holiday.id}>
                    <TableCell>
                      <p className="font-medium">{holiday.name}</p>
                    </TableCell>
                    <TableCell>
                      {new Date(holiday.date).toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm text-muted-foreground">{holiday.description || 'No description'}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={holiday.isRecurring ? "default" : "outline"}>
                        {holiday.isRecurring ? "Recurring" : "One-time"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingHoliday(holiday)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteHoliday(holiday.id)}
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
            {holidays.length === 0 ? (
              <div className="text-center py-8">
                <CalendarDays className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium text-muted-foreground">No holidays found</h3>
                <p className="text-sm text-muted-foreground">Create your first holiday to get started</p>
              </div>
            ) : (
              holidays.map((holiday) => (
                <Card key={holiday.id} className="overflow-hidden">
                  <CardContent className="p-4">
                    <div className="space-y-4">
                      {/* Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-lg truncate">{holiday.name}</h3>
                          <p className="text-sm text-muted-foreground mt-1">
                            {new Date(holiday.date).toLocaleDateString('en-US', {
                              weekday: 'long',
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })}
                          </p>
                        </div>
                        <Badge 
                          variant={holiday.isRecurring ? "default" : "outline"}
                          className="ml-2 flex-shrink-0"
                        >
                          {holiday.isRecurring ? "Recurring" : "One-time"}
                        </Badge>
                      </div>

                      {/* Description */}
                      {holiday.description && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-muted-foreground">Description</p>
                          <p className="text-sm text-muted-foreground line-clamp-3">
                            {holiday.description}
                          </p>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingHoliday(holiday)}
                          className="flex items-center justify-center space-x-1 flex-1"
                        >
                          <Edit className="h-4 w-4" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteHoliday(holiday.id)}
                          className="flex items-center justify-center space-x-1 flex-1"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>Delete</span>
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

      {/* Edit Holiday Modal */}
      <Dialog open={!!editingHoliday} onOpenChange={() => setEditingHoliday(null)}>
        <DialogContent className="w-[95vw] max-w-2xl mx-2 sm:mx-0">
          <DialogHeader>
            <DialogTitle>Edit Holiday</DialogTitle>
            <DialogDescription>Update holiday information</DialogDescription>
          </DialogHeader>
          {editingHoliday && (
            <form onSubmit={handleUpdateHoliday} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="editHolidayName">Holiday Name *</Label>
                <Input
                  id="editHolidayName"
                  value={editingHoliday.name}
                  onChange={(e) => setEditingHoliday(prev => prev ? { ...prev, name: e.target.value } : null)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editHolidayDate">Date *</Label>
                <Input
                  id="editHolidayDate"
                  type="date"
                  value={editingHoliday.date}
                  onChange={(e) => setEditingHoliday(prev => prev ? { ...prev, date: e.target.value } : null)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editHolidayDescription">Description</Label>
                <Textarea
                  id="editHolidayDescription"
                  value={editingHoliday.description || ""}
                  onChange={(e) => setEditingHoliday(prev => prev ? { ...prev, description: e.target.value } : null)}
                />
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={editingHoliday.isRecurring}
                  onCheckedChange={(checked) => setEditingHoliday(prev => prev ? { ...prev, isRecurring: checked } : null)}
                />
                <Label>Recurring Holiday</Label>
              </div>
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setEditingHoliday(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Updating...' : 'Update Holiday'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
