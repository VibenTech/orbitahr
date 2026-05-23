"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import {
  Clock,
  MapPin,
  Save,
  RefreshCw,
  AlertTriangle,
} from "lucide-react"
import { useUpdateAttendanceRules } from "@/lib/hooks/use-settings"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"
import { AttendanceRules } from "@/lib/api"

interface AttendanceRulesManagementProps {
  attendanceRules: AttendanceRules | null
  loading: boolean
}

export function AttendanceRulesManagement({ attendanceRules, loading }: AttendanceRulesManagementProps) {
  const { t } = useTranslation()
  const updateMutation = useUpdateAttendanceRules()
  
  const [formData, setFormData] = useState({
    workingHoursStart: attendanceRules?.workingHoursStart || "09:00",
    workingHoursEnd: attendanceRules?.workingHoursEnd || "18:00",
    requireLocationCheckIn: attendanceRules?.requireLocationCheckIn || false,
    allowedCheckInRadius: attendanceRules?.allowedCheckInRadius || 100,
    officeLatitude: attendanceRules?.officeLatitude || null,
    officeLongitude: attendanceRules?.officeLongitude || null,
    lateThresholdMinutes: attendanceRules?.lateThresholdMinutes || 15,
    halfDayThresholdMinutes: attendanceRules?.halfDayThresholdMinutes || 240,
    autoCheckOutEnabled: attendanceRules?.autoCheckOutEnabled || false,
    autoCheckOutTime: attendanceRules?.autoCheckOutTime || "19:00",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      // Cast to any to bypass strict ID requirement if it's a creation-like update
      await updateMutation.mutateAsync(formData as any)
      toast.success(t('profile.update_success'))
    } catch (err) {}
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
        <Card className="animate-pulse h-64 bg-muted/50" />
        <Card className="animate-pulse h-64 bg-muted/50" />
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">{t('settings.attendance_rules')}</h2>
          <p className="text-sm text-muted-foreground">{t('settings.attendance_rules_desc')}</p>
        </div>
        <Button type="submit" disabled={updateMutation.isPending}>
          {updateMutation.isPending ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          {t('common.save_changes')}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Working Hours */}
        <Card className="border-primary/5">
          <CardHeader className="bg-muted/20 border-b">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              {t('settings.attendance.working_hours')}
            </CardTitle>
            <CardDescription>{t('settings.attendance.working_hours_desc')}</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start-time">{t('attendance.in')}</Label>
                <Input
                  id="start-time"
                  type="time"
                  value={formData.workingHoursStart}
                  onChange={(e) => setFormData(p => ({ ...p, workingHoursStart: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end-time">{t('attendance.out')}</Label>
                <Input
                  id="end-time"
                  type="time"
                  value={formData.workingHoursEnd}
                  onChange={(e) => setFormData(p => ({ ...p, workingHoursEnd: e.target.value }))}
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="late-threshold">{t('settings.attendance.late_threshold')}</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="late-threshold"
                    type="number"
                    value={formData.lateThresholdMinutes}
                    onChange={(e) => setFormData(p => ({ ...p, lateThresholdMinutes: parseInt(e.target.value) }))}
                    className="max-w-[100px]"
                  />
                  <span className="text-sm text-muted-foreground">{t('team.minutes')}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="halfday-threshold">{t('settings.attendance.halfday_threshold')}</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="halfday-threshold"
                    type="number"
                    value={formData.halfDayThresholdMinutes}
                    onChange={(e) => setFormData(p => ({ ...p, halfDayThresholdMinutes: parseInt(e.target.value) }))}
                    className="max-w-[100px]"
                  />
                  <span className="text-sm text-muted-foreground">{t('team.minutes')}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Location Tracking */}
        <Card className="border-primary/5">
          <CardHeader className="bg-muted/20 border-b">
            <CardTitle className="text-base flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              {t('settings.attendance.location_tracking')}
            </CardTitle>
            <CardDescription>{t('settings.attendance.location_desc')}</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="flex items-center justify-between p-4 rounded-lg bg-blue-50 border border-blue-100">
              <div className="space-y-0.5">
                <Label className="text-blue-900">{t('settings.attendance.require_location')}</Label>
                <p className="text-xs text-blue-700">{t('settings.attendance.require_location_help')}</p>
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
                    <Label>{t('settings.attendance.latitude')}</Label>
                    <Input
                      type="number"
                      step="any"
                      value={formData.officeLatitude || ""}
                      onChange={(e) => setFormData(p => ({ ...p, officeLatitude: parseFloat(e.target.value) }))}
                      placeholder="0.0000"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('settings.attendance.longitude')}</Label>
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
                  <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={getCurrentLocation}>
                    <MapPin className="h-3 w-3 mr-1" />
                    {t('settings.attendance.use_current_location')}
                  </Button>
                  <p className="text-[10px] text-muted-foreground">{t('settings.attendance.location_accuracy_note')}</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="radius">{t('settings.attendance.radius')}</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      id="radius"
                      type="number"
                      value={formData.allowedCheckInRadius}
                      onChange={(e) => setFormData(p => ({ ...p, allowedCheckInRadius: parseInt(e.target.value) }))}
                      className="max-w-[100px]"
                    />
                    <span className="text-sm text-muted-foreground">{t('settings.attendance.meters')}</span>
                  </div>
                </div>
              </div>
            )}

            {!formData.requireLocationCheckIn && (
              <div className="flex items-center gap-2 p-4 rounded-lg bg-muted/30 text-muted-foreground italic text-xs">
                <AlertTriangle className="h-4 w-4" />
                {t('settings.attendance.location_disabled_note')}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Automation */}
        <Card className="border-primary/5 lg:col-span-2">
          <CardHeader className="bg-muted/20 border-b">
            <CardTitle className="text-base flex items-center gap-2">
              <RefreshCw className="h-4 w-4 text-primary" />
              {t('settings.attendance.automation')}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>{t('settings.attendance.auto_checkout')}</Label>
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
