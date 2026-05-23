"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Clock,
  MapPin,
  Save,
  RefreshCw,
  AlertTriangle,
  Globe,
  Zap,
  Calendar,
  Coffee,
  ShieldAlert,
  ArrowUpRight,
  Calculator,
  BellRing,
} from "lucide-react"
import { useUpdateAttendanceRules } from "@/lib/hooks/use-settings"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"
import { AttendanceRules } from "@/lib/api"
import { cn } from "@/lib/utils"

interface AttendanceRulesManagementProps {
  attendanceRules: AttendanceRules | null
  loading: boolean
}

const DAYS_OF_WEEK = [
  { id: 1, label: "Monday", short: "Mon", key: "monday" },
  { id: 2, label: "Tuesday", short: "Tue", key: "tuesday" },
  { id: 3, label: "Wednesday", short: "Wed", key: "wednesday" },
  { id: 4, label: "Thursday", short: "Thu", key: "thursday" },
  { id: 5, label: "Friday", short: "Fri", key: "friday" },
  { id: 6, label: "Saturday", short: "Sat", key: "saturday" },
  { id: 0, label: "Sunday", short: "Sun", key: "sunday" },
]

export function AttendanceRulesManagement({ attendanceRules, loading }: AttendanceRulesManagementProps) {
  const { t } = useTranslation()
  const updateMutation = useUpdateAttendanceRules()
  
  const [formData, setFormData] = useState({
    standardCheckInTime: "09:00",
    standardCheckOutTime: "18:00",
    requireLocationCheckIn: false,
    allowedCheckInRadius: 100,
    officeLatitude: null as number | null,
    officeLongitude: null as number | null,
    lateThreshold: "15",
    halfDayThreshold: "4.0",
    autoCheckOutEnabled: false,
    autoCheckOutTime: "19:00",
    flexibleTimings: false,
    remoteWorkAllowed: false,
    breakDurationMinutes: 60,
    gracePeriodMinutes: 5,
    maxLateArrivalsPerMonth: 3,
    overtimeThreshold: 8.0,
    overtimeMultiplier: 1.5,
    workingDays: [1, 2, 3, 4, 5] as number[],
    workingHoursStart: "08:00",
    workingHoursEnd: "20:00",
    sendLateNotifications: true,
    sendOvertimeNotifications: true,
    weekendWorking: false,
    holidayWorking: false,
    workingHoursPerDay: 8.0,
    autoMarkAbsentAfterHours: 2.0,
  })

  useEffect(() => {
    if (attendanceRules) {
      setFormData({
        standardCheckInTime: attendanceRules.standardCheckInTime || "09:00",
        standardCheckOutTime: attendanceRules.standardCheckOutTime || "18:00",
        requireLocationCheckIn: !!attendanceRules.requireLocationCheckIn,
        allowedCheckInRadius: attendanceRules.allowedCheckInRadius || 100,
        officeLatitude: attendanceRules.officeLatitude ?? null,
        officeLongitude: attendanceRules.officeLongitude ?? null,
        lateThreshold: attendanceRules.lateThreshold || "15",
        halfDayThreshold: attendanceRules.halfDayThreshold || "4.0",
        autoCheckOutEnabled: !!attendanceRules.autoCheckOutEnabled,
        autoCheckOutTime: attendanceRules.autoCheckOutTime || "19:00",
        flexibleTimings: !!attendanceRules.flexibleTimings,
        remoteWorkAllowed: !!attendanceRules.remoteWorkAllowed,
        breakDurationMinutes: attendanceRules.breakDurationMinutes || 60,
        gracePeriodMinutes: attendanceRules.gracePeriodMinutes || 5,
        maxLateArrivalsPerMonth: attendanceRules.maxLateArrivalsPerMonth || 3,
        overtimeThreshold: attendanceRules.overtimeThreshold || 8.0,
        overtimeMultiplier: attendanceRules.overtimeMultiplier || 1.5,
        workingDays: Array.isArray(attendanceRules.workingDays) ? attendanceRules.workingDays : [1, 2, 3, 4, 5],
        workingHoursStart: attendanceRules.workingHoursStart || "08:00",
        workingHoursEnd: attendanceRules.workingHoursEnd || "20:00",
        sendLateNotifications: !!attendanceRules.sendLateNotifications,
        sendOvertimeNotifications: !!attendanceRules.sendOvertimeNotifications,
        weekendWorking: !!attendanceRules.weekendWorking,
        holidayWorking: !!attendanceRules.holidayWorking,
        workingHoursPerDay: attendanceRules.workingHoursPerDay || 8.0,
        autoMarkAbsentAfterHours: attendanceRules.autoMarkAbsentAfterHours || 2.0,
      })
    }
  }, [attendanceRules])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      // Basic time validation
      const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/
      const timeFields = ['standardCheckInTime', 'standardCheckOutTime', 'workingHoursStart', 'workingHoursEnd', 'autoCheckOutTime']
      
      for (const field of timeFields) {
        const val = (formData as any)[field]
        if (val && !timeRegex.test(val)) {
          toast.error(`Invalid format for ${field}. Please use HH:MM`)
          return
        }
      }

      await updateMutation.mutateAsync(formData as any)
    } catch (err) {}
  }

  const toggleDay = (dayId: number) => {
    setFormData(prev => {
      const days = [...prev.workingDays]
      if (days.includes(dayId)) {
        return { ...prev, workingDays: days.filter(d => d !== dayId) }
      } else {
        return { ...prev, workingDays: [...days, dayId].sort() }
      }
    })
  }

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser")
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormData(prev => ({
          ...prev,
          officeLatitude: position.coords.latitude,
          officeLongitude: position.coords.longitude,
        }))
        toast.success("Current location captured!")
      },
      () => {
        toast.error("Unable to retrieve your location")
      }
    )
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="animate-pulse h-64 bg-muted/50" />
          <Card className="animate-pulse h-64 bg-muted/50" />
          <Card className="animate-pulse h-64 bg-muted/50" />
          <Card className="animate-pulse h-64 bg-muted/50" />
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{t('settings.attendance_rules')}</h2>
          <p className="text-muted-foreground">{t('settings.attendance_rules_desc')}</p>
        </div>
        <Button type="submit" disabled={updateMutation.isPending} className="shadow-lg shadow-primary/20">
          {updateMutation.isPending ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          {t('common.save_changes')}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Standard Timings & Grace */}
        <Card className="border-primary/5 shadow-sm">
          <CardHeader className="bg-muted/10 border-b">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <Clock className="h-4 w-4" />
              {t('settings.attendance.working_hours')}
            </CardTitle>
            <CardDescription>{t('settings.attendance.working_hours_desc')}</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="standard-in" className="text-xs font-bold uppercase tracking-wider opacity-70">{t('attendance.check_in')}</Label>
                <Input
                  id="standard-in"
                  type="time"
                  disabled={formData.flexibleTimings}
                  value={formData.standardCheckInTime}
                  onChange={(e) => setFormData(p => ({ ...p, standardCheckInTime: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="standard-out" className="text-xs font-bold uppercase tracking-wider opacity-70">{t('attendance.check_out')}</Label>
                <Input
                  id="standard-out"
                  type="time"
                  disabled={formData.flexibleTimings}
                  value={formData.standardCheckOutTime}
                  onChange={(e) => setFormData(p => ({ ...p, standardCheckOutTime: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl border bg-primary/5 border-primary/10">
              <div className="space-y-0.5">
                <Label className="text-sm font-bold flex items-center gap-2">
                  <Zap className="h-3.5 w-3.5 text-yellow-500" />
                  {t('settings.attendance.flexible_timings')}
                </Label>
                <p className="text-xs text-muted-foreground">{t('settings.attendance.flexible_timings_desc')}</p>
              </div>
              <Switch
                checked={formData.flexibleTimings}
                onCheckedChange={(val) => setFormData(p => ({ ...p, flexibleTimings: val }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="late-threshold" className="text-xs font-bold uppercase">{t('settings.attendance.late_threshold')}</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="late-threshold"
                    type="number"
                    value={formData.lateThreshold}
                    onChange={(e) => setFormData(p => ({ ...p, lateThreshold: e.target.value }))}
                    className="max-w-[100px]"
                  />
                  <span className="text-xs text-muted-foreground font-medium">{t('team.minutes')}</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="grace-period" className="text-xs font-bold uppercase">{t('settings.attendance.grace_period')}</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="grace-period"
                    type="number"
                    value={formData.gracePeriodMinutes}
                    onChange={(e) => setFormData(p => ({ ...p, gracePeriodMinutes: parseInt(e.target.value) || 0 }))}
                    className="max-w-[100px]"
                  />
                  <span className="text-xs text-muted-foreground font-medium">{t('team.minutes')}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Global Access Hours */}
        <Card className="border-primary/5 shadow-sm">
          <CardHeader className="bg-muted/10 border-b">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <Globe className="h-4 w-4" />
              {t('settings.attendance.access_hours')}
            </CardTitle>
            <CardDescription>{t('settings.attendance.access_hours_desc')}</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="access-start" className="text-xs font-bold uppercase opacity-70">{t('attendance.in')}</Label>
                <Input
                  id="access-start"
                  type="time"
                  value={formData.workingHoursStart}
                  onChange={(e) => setFormData(p => ({ ...p, workingHoursStart: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="access-end" className="text-xs font-bold uppercase opacity-70">{t('attendance.out')}</Label>
                <Input
                  id="access-end"
                  type="time"
                  value={formData.workingHoursEnd}
                  onChange={(e) => setFormData(p => ({ ...p, workingHoursEnd: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="hours-per-day" className="text-xs font-bold uppercase">{t('settings.attendance.std_hours')}</Label>
                <Input
                  id="hours-per-day"
                  type="number"
                  step="0.5"
                  value={formData.workingHoursPerDay}
                  onChange={(e) => setFormData(p => ({ ...p, workingHoursPerDay: parseFloat(e.target.value) || 8.0 }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="auto-absent" className="text-xs font-bold uppercase">{t('settings.attendance.auto_absent')}</Label>
                <Input
                  id="auto-absent"
                  type="number"
                  step="0.5"
                  value={formData.autoMarkAbsentAfterHours}
                  onChange={(e) => setFormData(p => ({ ...p, autoMarkAbsentAfterHours: parseFloat(e.target.value) || 2.0 }))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Work Schedule & Days */}
        <Card className="border-primary/5 shadow-sm">
          <CardHeader className="bg-muted/10 border-b">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <Calendar className="h-4 w-4" />
              {t('settings.attendance.working_days') || "Work Schedule"}
            </CardTitle>
            <CardDescription>{t('settings.attendance.working_days_desc') || "Define active working days and remote policy."}</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="space-y-3">
              <Label className="text-xs font-bold uppercase tracking-wider opacity-70">{t('settings.attendance.active_days') || "Active Working Days"}</Label>
              <div className="flex flex-wrap gap-2">
                {DAYS_OF_WEEK.map((day) => {
                  const isActive = formData.workingDays.includes(day.id)
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => toggleDay(day.id)}
                      className={cn(
                        "h-10 px-4 rounded-lg border transition-all text-xs font-bold uppercase tracking-tight",
                        isActive 
                          ? "bg-primary text-primary-foreground border-primary shadow-md shadow-primary/20 scale-105" 
                          : "bg-background border-muted hover:border-primary/30 text-muted-foreground"
                      )}
                    >
                      {t(`common.${day.key.slice(0, 3)}`)}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
               <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/10">
                  <Label className="text-xs font-bold uppercase">Weekends</Label>
                  <Switch checked={formData.weekendWorking} onCheckedChange={(v) => setFormData(p => ({ ...p, weekendWorking: v }))} />
               </div>
               <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/10">
                  <Label className="text-xs font-bold uppercase">Holidays</Label>
                  <Switch checked={formData.holidayWorking} onCheckedChange={(v) => setFormData(p => ({ ...p, holidayWorking: v }))} />
               </div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl border bg-blue-50/50 dark:bg-blue-950/20 border-blue-100 dark:border-blue-900/30">
              <div className="space-y-0.5">
                <Label className="text-sm font-bold flex items-center gap-2 text-blue-700 dark:text-blue-400">
                  <Globe className="h-3.5 w-3.5" />
                  {t('settings.attendance.remote_allowed') || "Remote Work Allowed"}
                </Label>
                <p className="text-xs text-muted-foreground text-blue-600/80 dark:text-blue-400/70">{t('settings.attendance.remote_allowed_desc') || "Allow check-ins from outside the office."}</p>
              </div>
              <Switch
                checked={formData.remoteWorkAllowed}
                onCheckedChange={(val) => setFormData(p => ({ ...p, remoteWorkAllowed: val }))}
              />
            </div>
          </CardContent>
        </Card>

        {/* Break & Overtime */}
        <Card className="border-primary/5 shadow-sm">
          <CardHeader className="bg-muted/10 border-b">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <Coffee className="h-4 w-4" />
              {t('settings.attendance.break_overtime') || "Break & Overtime"}
            </CardTitle>
            <CardDescription>{t('settings.attendance.break_overtime_desc') || "Manage break duration and overtime triggers."}</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="space-y-2">
              <Label htmlFor="break-duration" className="text-xs font-bold uppercase">{t('settings.attendance.break_duration') || "Standard Break Duration"}</Label>
              <div className="flex items-center gap-3">
                <Input
                  id="break-duration"
                  type="number"
                  value={formData.breakDurationMinutes}
                  onChange={(e) => setFormData(p => ({ ...p, breakDurationMinutes: parseInt(e.target.value) || 0 }))}
                  className="max-w-[120px]"
                />
                <span className="text-xs text-muted-foreground font-medium">{t('team.minutes')}</span>
              </div>
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="overtime-threshold" className="text-xs font-bold uppercase">{t('settings.attendance.overtime_threshold') || "Overtime Trigger (Daily Hours)"}</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="overtime-threshold"
                    type="number"
                    step="0.5"
                    value={formData.overtimeThreshold}
                    onChange={(e) => setFormData(p => ({ ...p, overtimeThreshold: parseFloat(e.target.value) || 0 }))}
                    className="w-full"
                  />
                  <ArrowUpRight className="h-4 w-4 text-green-500 shrink-0" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="overtime-multiplier" className="text-xs font-bold uppercase">{t('settings.attendance.overtime_multiplier') || "Overtime Multiplier"}</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="overtime-multiplier"
                    type="number"
                    step="0.1"
                    value={formData.overtimeMultiplier}
                    onChange={(e) => setFormData(p => ({ ...p, overtimeMultiplier: parseFloat(e.target.value) || 1.0 }))}
                    className="w-full"
                  />
                  <Calculator className="h-4 w-4 text-primary shrink-0" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Location Tracking */}
        <Card className="border-primary/5 shadow-sm lg:col-span-2">
          <CardHeader className="bg-muted/10 border-b">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <MapPin className="h-4 w-4" />
              {t('settings.attendance.location_tracking')}
            </CardTitle>
            <CardDescription>{t('settings.attendance.location_desc')}</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="flex items-center justify-between p-4 rounded-xl border bg-muted/20">
              <div className="space-y-0.5">
                <Label className="text-sm font-bold">{t('settings.attendance.require_location')}</Label>
                <p className="text-xs text-muted-foreground">{t('settings.attendance.require_location_help')}</p>
              </div>
              <Switch
                checked={formData.requireLocationCheckIn}
                onCheckedChange={(val) => setFormData(p => ({ ...p, requireLocationCheckIn: val }))}
              />
            </div>

            {formData.requireLocationCheckIn && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="space-y-4">
                   <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase">{t('settings.attendance.latitude')}</Label>
                      <Input
                        type="number"
                        step="any"
                        value={formData.officeLatitude || ""}
                        onChange={(e) => setFormData(p => ({ ...p, officeLatitude: parseFloat(e.target.value) || null }))}
                        placeholder="0.0000"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-bold uppercase">{t('settings.attendance.longitude')}</Label>
                      <Input
                        type="number"
                        step="any"
                        value={formData.officeLongitude || ""}
                        onChange={(e) => setFormData(p => ({ ...p, officeLongitude: parseFloat(e.target.value) || null }))}
                        placeholder="0.0000"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold uppercase tracking-tight" onClick={getCurrentLocation}>
                      <MapPin className="h-3 w-3 mr-1" />
                      {t('settings.attendance.use_current_location')}
                    </Button>
                    <p className="text-[10px] text-muted-foreground">{t('settings.attendance.location_accuracy_note')}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="radius" className="text-xs font-bold uppercase">{t('settings.attendance.radius')}</Label>
                    <div className="flex items-center gap-3">
                      <Input
                        id="radius"
                        type="number"
                        value={formData.allowedCheckInRadius}
                        onChange={(e) => setFormData(p => ({ ...p, allowedCheckInRadius: parseInt(e.target.value) || 0 }))}
                        className="max-w-[100px]"
                      />
                      <span className="text-xs text-muted-foreground font-medium">{t('settings.attendance.meters')}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground leading-relaxed">
                       {t('settings.attendance.radius_help') || "Max allowed distance from office for check-in to be valid."}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Notifications & Automation */}
        <Card className="border-primary/5 shadow-sm lg:col-span-2">
          <CardHeader className="bg-muted/10 border-b">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <BellRing className="h-4 w-4" />
              {t('settings.attendance.automation_notif') || "Notifications & Automation"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <div className="flex items-center justify-between p-4 rounded-xl border bg-muted/10">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-bold">Late Notifications</Label>
                    <p className="text-[10px] text-muted-foreground">Alert HR when employees arrive late.</p>
                  </div>
                  <Switch checked={formData.sendLateNotifications} onCheckedChange={(v) => setFormData(p => ({ ...p, sendLateNotifications: v }))} />
               </div>
               <div className="flex items-center justify-between p-4 rounded-xl border bg-muted/10">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-bold">Overtime Alerts</Label>
                    <p className="text-[10px] text-muted-foreground">Notify managers of significant overtime.</p>
                  </div>
                  <Switch checked={formData.sendOvertimeNotifications} onCheckedChange={(v) => setFormData(p => ({ ...p, sendOvertimeNotifications: v }))} />
               </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-sm font-bold">{t('settings.attendance.auto_checkout')}</Label>
                <p className="text-xs text-muted-foreground">{t('settings.attendance.auto_checkout_desc')}</p>
              </div>
              <div className="flex items-center gap-4">
                {formData.autoCheckOutEnabled && (
                   <Input
                    type="time"
                    value={formData.autoCheckOutTime || "19:00"}
                    onChange={(e) => setFormData(p => ({ ...p, autoCheckOutTime: e.target.value }))}
                    className="w-32 h-9"
                  />
                )}
                <Switch
                  checked={formData.autoCheckOutEnabled}
                  onCheckedChange={(val) => setFormData(p => ({ ...p, autoCheckOutEnabled: val }))}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  )
}
