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
  SheetFooter,
} from "@/components/ui/sheet"
import { CalendarDays, Plus, Edit, Trash2, RefreshCw } from "lucide-react"
import { PublicHoliday } from "@/lib/api"
import { useCreateHoliday, useUpdateHoliday, useDeleteHoliday } from "@/lib/hooks/use-settings"
import { z } from "zod"
import { toast } from "sonner"
import { requiredText, optionalLongText, validateForm, LIMITS } from "@/lib/validation/limits"
import { useTranslation } from "react-i18next"

interface HolidayManagementProps {
  holidays: PublicHoliday[]
  loading: boolean
}

function formatDateRange(startDate: string, endDate: string, t: any) {
  const start = new Date(startDate)
  const end = new Date(endDate)
  const opts: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' }
  if (start.toDateString() === end.toDateString()) {
    return start.toLocaleDateString(undefined, { weekday: 'long', ...opts })
  }
  return `${start.toLocaleDateString(undefined, opts)} – ${end.toLocaleDateString(undefined, opts)}`
}

function durationDays(startDate: string, endDate: string) {
  const start = new Date(startDate)
  const end = new Date(endDate)
  return Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
}

export function HolidayManagement({ holidays, loading }: HolidayManagementProps) {
  const { t } = useTranslation()
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [editingHoliday, setEditingHoliday] = useState<PublicHoliday | null>(null)

  const holidaySchema = z.object({
    name: requiredText(t('settings.holidays.label.name'), LIMITS.NAME),
    description: optionalLongText(t('settings.holidays.label.description') || "Description", LIMITS.LONG),
  })

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    startDate: "",
    endDate: "",
    isRecurring: false,
  })

  const createMutation = useCreateHoliday()
  const updateMutation = useUpdateHoliday()
  const deleteMutation = useDeleteHoliday()

  const handleOpenSheet = (holiday?: PublicHoliday) => {
    if (holiday) {
      setEditingHoliday(holiday)
      setFormData({
        name: holiday.name,
        description: holiday.description || "",
        startDate: new Date(holiday.startDate).toISOString().split('T')[0],
        endDate: new Date(holiday.endDate).toISOString().split('T')[0],
        isRecurring: holiday.isRecurring,
      })
    } else {
      setEditingHoliday(null)
      const today = new Date().toISOString().split('T')[0]
      setFormData({
        name: "",
        description: "",
        startDate: today,
        endDate: today,
        isRecurring: false,
      })
    }
    setIsSheetOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.startDate || !formData.endDate) {
      toast.error(t('validation.fix_errors'))
      return
    }

    if (new Date(formData.endDate) < new Date(formData.startDate)) {
      toast.error(t('settings.holidays.error.date_range'))
      return
    }

    const result = validateForm(holidaySchema, formData)
    if (!result.success) {
      toast.error(result.firstError)
      return
    }

    try {
      if (editingHoliday) {
        await updateMutation.mutateAsync({ id: editingHoliday.id, updates: formData })
        toast.success(t('profile.update_success'))
      } else {
        await createMutation.mutateAsync(formData)
        toast.success(t('profile.company_saved'))
      }
      setIsSheetOpen(false)
    } catch (err) {}
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t('settings.holidays.title')}</h2>
          <p className="text-sm text-muted-foreground">{t('settings.holidays.subtitle')}</p>
        </div>
        <Button onClick={() => handleOpenSheet()}>
          <Plus className="h-4 w-4 mr-2" />
          {t('settings.holidays.add_button')}
        </Button>
      </div>

      <div className="hidden md:block">
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('settings.holidays.table.name')}</TableHead>
                  <TableHead>{t('settings.holidays.table.from')}</TableHead>
                  <TableHead>{t('settings.holidays.table.to')}</TableHead>
                  <TableHead>{t('settings.holidays.table.duration')}</TableHead>
                  <TableHead>{t('settings.holidays.table.type')}</TableHead>
                  <TableHead className="text-right">{t('settings.departments.table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      <div className="flex justify-center"><CalendarDays className="h-6 w-6 animate-pulse text-muted-foreground" /></div>
                    </TableCell>
                  </TableRow>
                ) : holidays.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground italic">
                      {t('settings.holidays.table.no_holidays')}
                    </TableCell>
                  </TableRow>
                ) : (
                  holidays.map((holiday) => (
                    <TableRow key={holiday.id}>
                      <TableCell className="font-bold">{holiday.name}</TableCell>
                      <TableCell className="text-sm">{new Date(holiday.startDate).toLocaleDateString()}</TableCell>
                      <TableCell className="text-sm">{new Date(holiday.endDate).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-bold text-[10px] uppercase">
                          {durationDays(holiday.startDate, holiday.endDate) === 1 
                            ? t('settings.holidays.table.days_count', { count: 1 })
                            : t('settings.holidays.table.days_count_plural', { count: durationDays(holiday.startDate, holiday.endDate) })
                          }
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={holiday.isRecurring ? "default" : "outline"} className="font-bold text-[10px] uppercase">
                          {holiday.isRecurring ? t('settings.holidays.type.recurring') : t('settings.holidays.type.one_time')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenSheet(holiday)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => {
                            if (confirm(t('settings.departments.delete_title'))) {
                              deleteMutation.mutate(holiday.id)
                            }
                          }}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div className="md:hidden space-y-4">
        {holidays.map((holiday) => (
          <Card key={holiday.id} className="relative overflow-hidden border-primary/10">
            <CardHeader className="pb-3 border-b bg-muted/20">
              <div className="flex items-center justify-between pr-2">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-primary" />
                  {holiday.name}
                </CardTitle>
                <Badge variant={holiday.isRecurring ? "default" : "outline"} className="text-[9px] font-bold uppercase">
                  {holiday.isRecurring ? t('settings.holidays.label.recurring_short') : t('settings.holidays.type.one_time')}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                {formatDateRange(holiday.startDate, holiday.endDate, t)}
              </p>
              <div className="flex items-center justify-between pt-2">
                <Badge variant="secondary" className="text-[9px] font-bold uppercase">
                  {durationDays(holiday.startDate, holiday.endDate) === 1 
                    ? t('settings.holidays.table.days_count', { count: 1 })
                    : t('settings.holidays.table.days_count_plural', { count: durationDays(holiday.startDate, holiday.endDate) })
                  }
                </Badge>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenSheet(holiday)}>
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => deleteMutation.mutate(holiday.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {holidays.length === 0 && !loading && (
          <div className="text-center py-12 rounded-xl border border-dashed bg-muted/20">
            <h3 className="text-sm font-medium">{t('settings.holidays.no_holidays_mobile')}</h3>
            <p className="text-xs text-muted-foreground mt-1">{t('settings.holidays.no_holidays_mobile_desc')}</p>
          </div>
        )}
      </div>

      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="sm:max-w-xl flex flex-col gap-0 p-0">
          <SheetHeader className="px-6 py-5 border-b">
            <SheetTitle>{editingHoliday ? t('settings.holidays.edit_title') : t('settings.holidays.add_title')}</SheetTitle>
            <SheetDescription>
              {editingHoliday ? t('settings.holidays.edit_description') : t('settings.holidays.add_description')}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="holiday-name">{t('settings.holidays.label.name')}</Label>
                  <Input
                    id="holiday-name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder={t('settings.holidays.placeholder.name')}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="holiday-start">{t('settings.holidays.label.from')}</Label>
                    <Input
                      id="holiday-start"
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="holiday-end">{t('settings.holidays.label.to')}</Label>
                    <Input
                      id="holiday-end"
                      type="date"
                      value={formData.endDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="holiday-desc">{t('settings.holidays.label.description')}</Label>
                  <Textarea
                    id="holiday-desc"
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder={t('settings.holidays.placeholder.description')}
                    rows={4}
                  />
                </div>

                <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/20">
                  <div className="space-y-0.5">
                    <Label htmlFor="holiday-recurring" className="cursor-pointer">
                      {t('settings.holidays.label.recurring')}
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {t('settings.holidays.label.recurring_desc') || "This holiday repeats every year on the same dates."}
                    </p>
                  </div>
                  <Switch
                    id="holiday-recurring"
                    checked={formData.isRecurring}
                    onCheckedChange={(val) => setFormData(prev => ({ ...prev, isRecurring: val }))}
                  />
                </div>
              </div>
            </div>

            <SheetFooter className="px-6 py-4 border-t bg-muted/20">
              <Button type="button" variant="outline" onClick={() => setIsSheetOpen(false)} disabled={createMutation.isPending || updateMutation.isPending}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {(createMutation.isPending || updateMutation.isPending) && <RefreshCw className="h-4 w-4 mr-2 animate-spin" />}
                {editingHoliday ? t('common.save') : t('common.add')}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}
