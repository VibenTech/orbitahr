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
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'fr' ? 'fr-FR' : i18n.language === 'es' ? 'es-ES' : 'en-US'
  
  const [showModal, setShowModal] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState<PublicHoliday | null>(null)
  const [form, setForm] = useState<HolidayForm>(emptyForm)
  const [editForm, setEditForm] = useState<HolidayForm>(emptyForm)
  const [formError, setFormError] = useState<string | null>(null)
  const [editError, setEditError] = useState<string | null>(null)

  const createMutation = useCreateHoliday()
  const updateMutation = useUpdateHoliday()
  const deleteMutation = useDeleteHoliday()

  function formatDateRange(startDate: string, endDate: string) {
    const start = new Date(startDate)
    const end = new Date(endDate)
    const opts: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' }
    if (start.toDateString() === end.toDateString()) {
      return start.toLocaleDateString(locale, { weekday: 'long', ...opts })
    }
    return `${start.toLocaleDateString(locale, opts)} – ${end.toLocaleDateString(locale, opts)}`
  }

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
      const errorMsg = validation.firstError || t('common.unexpected_error')
      setFormError(errorMsg)
      toast.error(errorMsg)
      return
    }

    if (form.endDate && form.endDate < form.startDate) {
      setFormError(t('settings.holidays.error.date_range'))
      toast.error(t('settings.holidays.error.date_range'))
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
      const errorMsg = validation.firstError || t('common.unexpected_error')
      setEditError(errorMsg)
      toast.error(errorMsg)
      return
    }

    if (editForm.endDate && editForm.endDate < editForm.startDate) {
      setEditError(t('settings.holidays.error.date_range'))
      toast.error(t('settings.holidays.error.date_range'))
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
                {t('settings.holidays.title')}
              </CardTitle>
              <CardDescription>{t('settings.holidays.subtitle')}</CardDescription>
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
              {t('settings.holidays.add_button')}
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {/* Desktop Table */}
          <div className="hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('settings.holidays.table.name')}</TableHead>
                  <TableHead>{t('settings.holidays.table.from')}</TableHead>
                  <TableHead>{t('settings.holidays.table.to')}</TableHead>
                  <TableHead>{t('settings.holidays.table.duration')}</TableHead>
                  <TableHead>{t('settings.holidays.table.type')}</TableHead>
                  <TableHead>{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {holidays.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      {t('settings.holidays.table.no_holidays')}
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
                        {new Date(holiday.startDate).toLocaleDateString(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                      </TableCell>
                      <TableCell className="text-sm">
                        {new Date(holiday.endDate).toLocaleDateString(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{t('settings.holidays.table.days_count', { count: days })}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={holiday.isRecurring ? "default" : "secondary"}>
                          {holiday.isRecurring ? t('settings.holidays.type.recurring') : t('settings.holidays.type.one_time')}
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
                <h3 className="text-lg font-medium text-muted-foreground">{t('settings.holidays.no_holidays_mobile')}</h3>
                <p className="text-sm text-muted-foreground">{t('settings.holidays.no_holidays_mobile_desc')}</p>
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
                              {holiday.isRecurring ? t('settings.holidays.type.recurring') : t('settings.holidays.type.one_time')}
                            </Badge>
                            <Badge variant="outline" className="text-xs">{t('settings.holidays.table.days_count', { count: days })}</Badge>
                          </div>
                        </div>

                        {holiday.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2">{holiday.description}</p>
                        )}

                        <div className="flex gap-2 pt-2 border-t">
                          <Button variant="outline" size="sm" onClick={() => openEdit(holiday)} className="flex-1">
                            <Edit className="h-4 w-4 mr-1" /> {t('common.edit')}
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => handleDelete(holiday.id)} disabled={deleteMutation.isPending} className="flex-1">
                            <Trash2 className="h-4 w-4 mr-1" /> {t('common.delete')}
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
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t('settings.holidays.add_title')}</SheetTitle>
            <SheetDescription>
              {t('settings.holidays.add_description')}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreate} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="holidayName">
                  {t('settings.holidays.label.name')} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="holidayName"
                  placeholder={t('settings.holidays.placeholder.name')}
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="holidayStart">
                    {t('settings.holidays.table.from')} <span className="text-destructive">*</span>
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
                  <Label htmlFor="holidayEnd">{t('settings.holidays.table.to')}</Label>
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
                  {t('settings.holidays.table.duration')}: {t('settings.holidays.table.days_count', { count: durationDays(form.startDate, form.endDate) })}
                </p>
              )}
              <div className="space-y-2">
                <Label htmlFor="holidayDescription">{t('common.description')}</Label>
                <Textarea
                  id="holidayDescription"
                  placeholder={t('settings.holidays.placeholder.description')}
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
                <Label>{t('settings.holidays.label.recurring')}</Label>
              </div>
              {formError && <p className="text-sm text-destructive">{formError}</p>}
            </div>
            <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setShowModal(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" className="flex-1" disabled={createMutation.isPending}>
                {createMutation.isPending ? t('common.creating') : t('settings.holidays.add_button')}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Edit holiday sheet */}
      <Sheet open={!!editingHoliday} onOpenChange={(open) => { if (!open) setEditingHoliday(null) }}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>{t('settings.holidays.edit_title')}</SheetTitle>
            <SheetDescription>{t('settings.holidays.edit_description')}</SheetDescription>
          </SheetHeader>
          {editingHoliday && (
            <form onSubmit={handleUpdate} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <div className="space-y-2">
                  <Label htmlFor="editName">
                    {t('settings.holidays.label.name')} <span className="text-destructive">*</span>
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
                      {t('settings.holidays.table.from')} <span className="text-destructive">*</span>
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
                    <Label htmlFor="editEnd">{t('settings.holidays.table.to')}</Label>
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
                    {t('settings.holidays.table.duration')}: {t('settings.holidays.table.days_count', { count: durationDays(editForm.startDate, editForm.endDate) })}
                  </p>
                )}
                <div className="space-y-2">
                  <Label htmlFor="editDescription">{t('common.description')}</Label>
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
                  <Label>{t('settings.holidays.label.recurring_short')}</Label>
                </div>
                {editError && <p className="text-sm text-destructive">{editError}</p>}
              </div>
              <div className="flex shrink-0 gap-3 border-t bg-background px-6 py-4">
                <Button type="button" variant="outline" className="flex-1" onClick={() => setEditingHoliday(null)}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" className="flex-1" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? t('common.updating') : t('common.save_changes')}
                </Button>
              </div>
            </form>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
