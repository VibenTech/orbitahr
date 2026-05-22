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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { CalendarDays, Plus, Edit, Trash2 } from "lucide-react"
import { PublicHoliday } from "@/lib/api"
import { useCreateHoliday, useUpdateHoliday, useDeleteHoliday } from "@/lib/hooks/use-settings"
import { z } from "zod"
import { toast } from "sonner"
import { requiredText, optionalLongText, validateForm, LIMITS } from "@/lib/validation/limits"

const holidaySchema = z.object({
  name: requiredText("Holiday name", LIMITS.NAME),
  description: optionalLongText("Description", LIMITS.LONG),
})

interface HolidayManagementProps {
  holidays: PublicHoliday[]
  loading: boolean
}

function formatDateRange(startDate: string, endDate: string) {
  const start = new Date(startDate)
  const end = new Date(endDate)
  const opts: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' }
  if (start.toDateString() === end.toDateString()) {
    return start.toLocaleDateString('en-US', { weekday: 'long', ...opts })
  }
  return `${start.toLocaleDateString('en-US', opts)} – ${end.toLocaleDateString('en-US', opts)}`
}

function durationDays(startDate: string, endDate: string) {
  const start = new Date(startDate)
  const end = new Date(endDate)
  return Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
}

type HolidayForm = {
  name: string
  startDate: string
  endDate: string
  description: string
  isRecurring: boolean
}

const emptyForm: HolidayForm = { name: "", startDate: "", endDate: "", description: "", isRecurring: false }

export function HolidayManagement({ holidays, loading }: HolidayManagementProps) {
  const [showModal, setShowModal] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState<PublicHoliday | null>(null)
  const [form, setForm] = useState<HolidayForm>(emptyForm)
  const [editForm, setEditForm] = useState<HolidayForm>(emptyForm)
  const [formError, setFormError] = useState<string | null>(null)
  const [editError, setEditError] = useState<string | null>(null)

  const createMutation = useCreateHoliday()
  const updateMutation = useUpdateHoliday()
  const deleteMutation = useDeleteHoliday()

  function openEdit(holiday: PublicHoliday) {
    setEditingHoliday(holiday)
    setEditError(null)
    setEditForm({
      name: holiday.name,
      startDate: holiday.startDate.slice(0, 10),
      endDate: holiday.endDate.slice(0, 10),
      description: holiday.description ?? "",
      isRecurring: holiday.isRecurring,
    })
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const validation = validateForm(holidaySchema, form)
    if (!validation.success) {
      const errorMsg = validation.firstError || "Validation error"
      setFormError(errorMsg)
      toast.error(errorMsg)
      return
    }

    if (form.endDate && form.endDate < form.startDate) {
      setFormError("End date must be on or after start date")
      toast.error("End date must be on or after start date")
      return
    }
    try {
      await createMutation.mutateAsync({
        name: form.name,
        startDate: form.startDate,
        endDate: form.endDate || form.startDate,
        description: form.description || undefined,
        isRecurring: form.isRecurring,
      } as any)
      setShowModal(false)
      setForm(emptyForm)
    } catch {}
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingHoliday) return
    setEditError(null)

    const validation = validateForm(holidaySchema, editForm)
    if (!validation.success) {
      const errorMsg = validation.firstError || "Validation error"
      setEditError(errorMsg)
      toast.error(errorMsg)
      return
    }

    if (editForm.endDate && editForm.endDate < editForm.startDate) {
      setEditError("End date must be on or after start date")
      toast.error("End date must be on or after start date")
      return
    }
    try {
      await updateMutation.mutateAsync({
        id: editingHoliday.id,
        updates: {
          name: editForm.name,
          startDate: editForm.startDate,
          endDate: editForm.endDate || editForm.startDate,
          description: editForm.description || undefined,
          isRecurring: editForm.isRecurring,
        } as any,
      })
      setEditingHoliday(null)
    } catch {}
  }

  const handleDelete = async (id: string) => {
    try { await deleteMutation.mutateAsync(id) } catch {}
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
              <CardDescription>Manage company public holidays. Multi-day events are supported.</CardDescription>
            </div>
            <Button
              className="w-full sm:w-auto"
              onClick={() => {
                setForm(emptyForm)
                setFormError(null)
                setShowModal(true)
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Holiday
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {/* Desktop Table */}
          <div className="hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Holiday Name</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {holidays.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No holidays found. Add your first holiday above.
                    </TableCell>
                  </TableRow>
                )}
                {holidays.map((holiday) => {
                  const days = durationDays(holiday.startDate, holiday.endDate)
                  return (
                    <TableRow key={holiday.id}>
                      <TableCell>
                        <p className="font-medium">{holiday.name}</p>
                        {holiday.description && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-[200px]">{holiday.description}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {new Date(holiday.startDate).toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                      </TableCell>
                      <TableCell className="text-sm">
                        {new Date(holiday.endDate).toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{days} day{days !== 1 ? "s" : ""}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={holiday.isRecurring ? "default" : "secondary"}>
                          {holiday.isRecurring ? "Recurring" : "One-time"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-2">
                          <Button variant="outline" size="sm" onClick={() => openEdit(holiday)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => handleDelete(holiday.id)} disabled={deleteMutation.isPending}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Cards */}
          <div className="block lg:hidden space-y-4">
            {holidays.length === 0 ? (
              <div className="text-center py-8">
                <CalendarDays className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium text-muted-foreground">No holidays found</h3>
                <p className="text-sm text-muted-foreground">Create your first holiday to get started</p>
              </div>
            ) : (
              holidays.map((holiday) => {
                const days = durationDays(holiday.startDate, holiday.endDate)
                return (
                  <Card key={holiday.id} className="overflow-hidden">
                    <CardContent className="p-4">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold truncate">{holiday.name}</h3>
                            <p className="text-sm text-muted-foreground mt-0.5">
                              {formatDateRange(holiday.startDate, holiday.endDate)}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <Badge variant={holiday.isRecurring ? "default" : "secondary"}>
                              {holiday.isRecurring ? "Recurring" : "One-time"}
                            </Badge>
                            <Badge variant="outline" className="text-xs">{days} day{days !== 1 ? "s" : ""}</Badge>
                          </div>
                        </div>

                        {holiday.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2">{holiday.description}</p>
                        )}

                        <div className="flex gap-2 pt-2 border-t">
                          <Button variant="outline" size="sm" onClick={() => openEdit(holiday)} className="flex-1">
                            <Edit className="h-4 w-4 mr-1" /> Edit
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => handleDelete(holiday.id)} disabled={deleteMutation.isPending} className="flex-1">
                            <Trash2 className="h-4 w-4 mr-1" /> Delete
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })
            )}
          </div>
        </CardContent>
      </Card>

      {/* Add holiday sheet */}
      <Sheet open={showModal} onOpenChange={setShowModal}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Add New Holiday</SheetTitle>
            <SheetDescription>
              Create a public holiday or multi-day event for your organisation
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreate} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="holidayName">
                  Holiday Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="holidayName"
                  placeholder="e.g. Independence Day"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="holidayStart">
                    From <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="holidayStart"
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, startDate: e.target.value, endDate: p.endDate || e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="holidayEnd">To</Label>
                  <Input
                    id="holidayEnd"
                    type="date"
                    value={form.endDate}
                    min={form.startDate}
                    onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                  />
                </div>
              </div>
              {form.startDate && form.endDate && form.startDate !== form.endDate && (
                <p className="text-xs text-muted-foreground">
                  Duration: {durationDays(form.startDate, form.endDate)} day
                  {durationDays(form.startDate, form.endDate) !== 1 ? "s" : ""}
                </p>
              )}
              <div className="space-y-2">
                <Label htmlFor="holidayDescription">Description</Label>
                <Textarea
                  id="holidayDescription"
                  placeholder="Optional details"
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  rows={2}
                />
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={form.isRecurring}
                  onCheckedChange={(checked) => setForm((p) => ({ ...p, isRecurring: checked }))}
                />
                <Label>Recurring holiday (repeats annually)</Label>
              </div>
              {formError && <p className="text-sm text-destructive">{formError}</p>}
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setShowModal(false)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Creating…" : "Create holiday"}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Edit holiday sheet */}
      <Sheet open={!!editingHoliday} onOpenChange={(open) => { if (!open) setEditingHoliday(null) }}>
        <SheetContent className="flex h-full flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Edit Holiday</SheetTitle>
            <SheetDescription>Update holiday information</SheetDescription>
          </SheetHeader>
          {editingHoliday && (
            <form onSubmit={handleUpdate} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <div className="space-y-2">
                  <Label htmlFor="editName">
                    Holiday Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="editName"
                    value={editForm.name}
                    onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="editStart">
                      From <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="editStart"
                      type="date"
                      value={editForm.startDate}
                      onChange={(e) => setEditForm((p) => ({ ...p, startDate: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="editEnd">To</Label>
                    <Input
                      id="editEnd"
                      type="date"
                      value={editForm.endDate}
                      min={editForm.startDate}
                      onChange={(e) => setEditForm((p) => ({ ...p, endDate: e.target.value }))}
                    />
                  </div>
                </div>
                {editForm.startDate && editForm.endDate && editForm.startDate !== editForm.endDate && (
                  <p className="text-xs text-muted-foreground">
                    Duration: {durationDays(editForm.startDate, editForm.endDate)} day
                    {durationDays(editForm.startDate, editForm.endDate) !== 1 ? "s" : ""}
                  </p>
                )}
                <div className="space-y-2">
                  <Label htmlFor="editDescription">Description</Label>
                  <Textarea
                    id="editDescription"
                    value={editForm.description}
                    onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                    rows={2}
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    checked={editForm.isRecurring}
                    onCheckedChange={(checked) => setEditForm((p) => ({ ...p, isRecurring: checked }))}
                  />
                  <Label>Recurring holiday</Label>
                </div>
                {editError && <p className="text-sm text-destructive">{editError}</p>}
              </div>
              <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setEditingHoliday(null)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? "Updating…" : "Save changes"}
                </Button>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
