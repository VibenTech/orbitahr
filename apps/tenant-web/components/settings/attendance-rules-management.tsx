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
    workingHoursStart: "09:00",
    workingHoursEnd: "18:00",
    requireLocationCheckIn: false,
    allowedCheckInRadius: 100,
    officeLatitude: null as number | null,
    officeLongitude: null as number | null,
    lateThresholdMinutes: 15,
    halfDayThresholdMinutes: 240,
    autoCheckOutEnabled: false,
    autoCheckOutTime: "19:00",
    flexibleTimings: false,
    remoteWorkAllowed: false,
    breakDurationMinutes: 60,
    gracePeriodMinutes: 5,
    maxLateArrivalsPerMonth: 3,
    overtimeThreshold: 8.0,
    workingDays: [1, 2, 3, 4, 5] as number[],
  })

  useEffect(() => {
    if (attendanceRules) {
      setFormData({
        workingHoursStart: attendanceRules.workingHoursStart || "09:00",
        workingHoursEnd: attendanceRules.workingHoursEnd || "18:00",
        requireLocationCheckIn: !!attendanceRules.requireLocationCheckIn,
        allowedCheckInRadius: attendanceRules.allowedCheckInRadius || 100,
        officeLatitude: attendanceRules.officeLatitude || null,
        officeLongitude: attendanceRules.officeLongitude || null,
        lateThresholdMinutes: attendanceRules.lateThresholdMinutes || 15,
        halfDayThresholdMinutes: attendanceRules.halfDayThresholdMinutes || 240,
        autoCheckOutEnabled: !!attendanceRules.autoCheckOutEnabled,
        autoCheckOutTime: attendanceRules.autoCheckOutTime || "19:00",
        flexibleTimings: !!attendanceRules.flexibleTimings,
        remoteWorkAllowed: !!attendanceRules.remoteWorkAllowed,
        breakDurationMinutes: attendanceRules.breakDurationMinutes || 60,
        gracePeriodMinutes: attendanceRules.gracePeriodMinutes || 5,
        maxLateArrivalsPerMonth: attendanceRules.maxLateArrivalsPerMonth || 3,
        overtimeThreshold: attendanceRules.overtimeThreshold || 8.0,
        workingDays: Array.isArray(attendanceRules.workingDays) ? attendanceRules.workingDays : [1, 2, 3, 4, 5],
      })
    }
  }, [attendanceRules])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await updateMutation.mutateAsync(formData as any)
      toast.success(t('profile.update_success'))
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
        {/* Working Hours & Flexibility */}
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
                <Label htmlFor="start-time" className="text-xs font-bold uppercase tracking-wider opacity-70">{t('attendance.in')}</Label>
                <Input
                  id="start-time"
                  type="time"
                  disabled={formData.flexibleTimings}
                  value={formData.workingHoursStart}
                  onChange={(e) => setFormData(p => ({ ...p, workingHoursStart: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end-time" className="text-xs font-bold uppercase tracking-wider opacity-70">{t('attendance.out')}</Label>
                <Input
                  id="end-time"
                  type="time"
                  disabled={formData.flexibleTimings}
                  value={formData.workingHoursEnd}
                  onChange={(e) => setFormData(p => ({ ...p, workingHoursEnd: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl border bg-primary/5 border-primary/10">
              <div className="space-y-0.5">
                <Label className="text-sm font-bold flex items-center gap-2">
                  <Zap className="h-3.5 w-3.5 text-yellow-500" />
                  {t('settings.attendance.flexible_timings') || "Flexible Timings"}
                </Label>
                <p className="text-xs text-muted-foreground">{t('settings.attendance.flexible_timings_desc') || "Allow employees to check in anytime."}</p>
              </div>
              <Switch
                checked={formData.flexibleTimings}
                onCheckedChange={(val) => setFormData(p => ({ ...p, flexibleTimings: val }))}
              />
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="late-threshold" className="text-xs font-bold uppercase">{t('settings.attendance.late_threshold')}</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="late-threshold"
                    type="number"
                    value={formData.lateThresholdMinutes}
                    onChange={(e) => setFormData(p => ({ ...p, lateThresholdMinutes: parseInt(e.target.value) }))}
                    className="max-w-[100px]"
                  />
                  <span className="text-xs text-muted-foreground font-medium">{t('team.minutes')}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="grace-period" className="text-xs font-bold uppercase">{t('settings.attendance.grace_period') || "Grace Period"}</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="grace-period"
                    type="number"
                    value={formData.gracePeriodMinutes}
                    onChange={(e) => setFormData(p => ({ ...p, gracePeriodMinutes: parseInt(e.target.value) }))}
                    className="max-w-[100px]"
                  />
                  <span className="text-xs text-muted-foreground font-medium">{t('team.minutes')}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Working Days & Remote */}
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

            <div className="flex items-center justify-between p-4 rounded-xl border bg-blue-50/50 dark:bg-blue-950/20 border-blue-100 dark:border-blue-900/30">
              <div className="space-y-0.5">
                <Label className="text-sm font-bold flex items-center gap-2 text-blue-700 dark:text-blue-400">
                  <Globe className="h-3.5 w-3.5" />
                  {t('settings.attendance.remote_allowed') || "Remote Work Allowed"}
                </Label>
                <p className="text-xs text-muted-foreground">{t('settings.attendance.remote_allowed_desc') || "Allow check-ins from outside the office."}</p>
              </div>
              <Switch
                checked={formData.remoteWorkAllowed}
                onCheckedChange={(val) => setFormData(p => ({ ...p, remoteWorkAllowed: val }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="max-late" className="text-xs font-bold uppercase">{t('settings.attendance.max_late') || "Max Late Arrivals / Month"}</Label>
              <div className="flex items-center gap-3">
                <Input
                  id="max-late"
                  type="number"
                  value={formData.maxLateArrivalsPerMonth}
                  onChange={(e) => setFormData(p => ({ ...p, maxLateArrivalsPerMonth: parseInt(e.target.value) }))}
                  className="max-w-[100px]"
                />
                <ShieldAlert className="h-4 w-4 text-orange-500" />
              </div>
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
                  onChange={(e) => setFormData(p => ({ ...p, breakDurationMinutes: parseInt(e.target.value) }))}
                  className="max-w-[120px]"
                />
                <span className="text-xs text-muted-foreground font-medium">{t('team.minutes')}</span>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label htmlFor="overtime-threshold" className="text-xs font-bold uppercase">{t('settings.attendance.overtime_threshold') || "Overtime Trigger (Daily Hours)"}</Label>
              <div className="flex items-center gap-3">
                <Input
                  id="overtime-threshold"
                  type="number"
                  step="0.5"
                  value={formData.overtimeThreshold}
                  onChange={(e) => setFormData(p => ({ ...p, overtimeThreshold: parseFloat(e.target.value) }))}
                  className="max-w-[120px]"
                />
                <ArrowUpRight className="h-4 w-4 text-green-500" />
                <span className="text-xs text-muted-foreground font-medium">{t('attendance.hours') || "Hours"}</span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">
                {t('settings.attendance.overtime_help') || "Work done beyond this threshold will be counted as overtime."}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Location Tracking */}
        <Card className="border-primary/5 shadow-sm">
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
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase">{t('settings.attendance.latitude')}</Label>
                    <Input
                      type="number"
                      step="any"
                      value={formData.officeLatitude || ""}
                      onChange={(e) => setFormData(p => ({ ...p, officeLatitude: parseFloat(e.target.value) }))}
                      placeholder="0.0000"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold uppercase">{t('settings.attendance.longitude')}</Label>
                    <Input
                      type="number"
                      step="any"
                      value={formData.officeLongitude || ""}
                      onChange={(e) => setFormData(p => ({ ...p, officeLongitude: parseFloat(e.target.value) }))}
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

                <div className="space-y-2">
                  <Label htmlFor="radius" className="text-xs font-bold uppercase">{t('settings.attendance.radius')}</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="radius"
                      type="number"
                      value={formData.allowedCheckInRadius}
                      onChange={(e) => setFormData(p => ({ ...p, allowedCheckInRadius: parseInt(e.target.value) }))}
                      className="max-w-[100px]"
                    />
                    <span className="text-xs text-muted-foreground font-medium">{t('settings.attendance.meters')}</span>
                  </div>
                </div>
              </div>
            )}

            {!formData.requireLocationCheckIn && (
              <div className="flex items-center gap-2 p-4 rounded-xl bg-muted/30 text-muted-foreground italic text-xs">
                <AlertTriangle className="h-4 w-4" />
                {t('settings.attendance.location_disabled_note')}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Automation & Cleanup */}
        <Card className="border-primary/5 shadow-sm lg:col-span-2">
          <CardHeader className="bg-muted/10 border-b">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <RefreshCw className="h-4 w-4" />
              {t('settings.attendance.automation')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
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
