"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { LocationPicker } from "@/components/ui/location-picker"
import {
  Clock,
  Save,
  RefreshCw,
} from "lucide-react"
import { AttendanceRules as ApiAttendanceRules } from "@/lib/api"
import { useUpdateAttendanceRules, useResetAttendanceRules } from "@/lib/hooks/use-settings"
import { z } from "zod"
import { toast } from "sonner"
import { optionalEmailField, validateForm, LIMITS } from "@/lib/validation/limits"

const attendanceRulesSchema = z.object({
  lateThreshold: z.coerce.number().int().min(0).max(1440),
  halfDayThreshold: z.coerce.number().min(0).max(24),
  workingHoursPerDay: z.coerce.number().min(0).max(24),
  breakDurationMinutes: z.coerce.number().int().min(0).max(1440),
  gracePeriodMinutes: z.coerce.number().int().min(0).max(1440),
  maxLateArrivalsPerMonth: z.coerce.number().int().min(0).max(31),
  autoMarkAbsentAfterHours: z.coerce.number().min(0).max(24),
  overtimeThreshold: z.coerce.number().min(0).max(24),
  overtimeMultiplier: z.coerce.number().min(0).max(10),
  allowedCheckInRadius: z.coerce.number().int().min(10).max(1000).optional().nullable(),
  notificationEmail: optionalEmailField("Notification email"),
})

interface AttendanceRulesManagementProps {
  attendanceRules: ApiAttendanceRules | null
  loading: boolean
}

export function AttendanceRulesManagement({ attendanceRules, loading }: AttendanceRulesManagementProps) {
  const [rules, setRules] = useState<ApiAttendanceRules | null>(
    attendanceRules ? {
      ...attendanceRules,
      workingDays: attendanceRules.workingDays || [1, 2, 3, 4, 5], // Default to weekdays
      workingHoursStart: attendanceRules.workingHoursStart || "08:00",
      workingHoursEnd: attendanceRules.workingHoursEnd || "20:00",
      requireLocationCheckIn: attendanceRules.requireLocationCheckIn || false,
      allowedCheckInRadius: attendanceRules.allowedCheckInRadius || 100,
      officeLatitude: attendanceRules.officeLatitude || null,
      officeLongitude: attendanceRules.officeLongitude || null,
      sendLateNotifications: attendanceRules.sendLateNotifications || true,
      sendOvertimeNotifications: attendanceRules.sendOvertimeNotifications || true,
      notificationEmail: attendanceRules.notificationEmail || null
    } : null
  )

  // React Query mutations
  const updateAttendanceRulesMutation = useUpdateAttendanceRules()
  const resetAttendanceRulesMutation = useResetAttendanceRules()

  const handleUpdateAttendanceRules = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rules) return

    const validation = validateForm(attendanceRulesSchema, rules)
    if (!validation.success) {
      toast.error(validation.firstError || "Validation error")
      return
    }

    if (rules.requireLocationCheckIn) {
      if (rules.officeLatitude == null || rules.officeLongitude == null) {
        toast.error("Office location is required when location check-in is enabled")
        return
      }
    }

    try {
      // Clean the rules object before sending
      const cleanRules = {
        ...rules,
        workingDays: rules.workingDays || [1, 2, 3, 4, 5],
        workingHoursStart: rules.workingHoursStart || "08:00",
        workingHoursEnd: rules.workingHoursEnd || "20:00"
      }
      
      // Handle optional fields - only include them if they have valid values
      // Special handling for notificationEmail - must be valid email format
      if (rules.notificationEmail && rules.notificationEmail.trim() !== '') {
        cleanRules.notificationEmail = rules.notificationEmail.trim()
      } else {
        delete cleanRules.notificationEmail
      }
      
      // Handle numeric optional fields
      if (rules.allowedCheckInRadius !== null && rules.allowedCheckInRadius !== undefined) {
        cleanRules.allowedCheckInRadius = rules.allowedCheckInRadius
      } else {
        delete cleanRules.allowedCheckInRadius
      }
      
      if (rules.officeLatitude !== null && rules.officeLatitude !== undefined) {
        cleanRules.officeLatitude = rules.officeLatitude
      } else {
        delete cleanRules.officeLatitude
      }
      
      if (rules.officeLongitude !== null && rules.officeLongitude !== undefined) {
        cleanRules.officeLongitude = rules.officeLongitude
      } else {
        delete cleanRules.officeLongitude
      }
      
      await updateAttendanceRulesMutation.mutateAsync(cleanRules)
      setRules(cleanRules)
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleResetAttendanceRules = async () => {
    try {
      const resetData = await resetAttendanceRulesMutation.mutateAsync()
      setRules(resetData || null)
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  if (!rules) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">
            <p className="text-muted-foreground">Loading attendance rules...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Attendance Rules
              </CardTitle>
              <CardDescription>Configure company-wide attendance policies and rules</CardDescription>
            </div>
            <Button
              variant="outline"
              onClick={handleResetAttendanceRules}
              disabled={updateAttendanceRulesMutation.isPending}
              className="w-full sm:w-auto"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Reset to Defaults
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdateAttendanceRules} className="space-y-6 [&_input]:text-base [&_input]:sm:text-sm">
            {/* Basic Settings */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Basic Settings</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="standardCheckInTime">Standard Check-in Time</Label>
                  <Input
                    id="standardCheckInTime"
                    type="time"
                    value={rules.standardCheckInTime}
                    onChange={(e) => setRules(prev => prev ? { ...prev, standardCheckInTime: e.target.value } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="standardCheckOutTime">Standard Check-out Time</Label>
                  <Input
                    id="standardCheckOutTime"
                    type="time"
                    value={rules.standardCheckOutTime}
                    onChange={(e) => setRules(prev => prev ? { ...prev, standardCheckOutTime: e.target.value } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lateThreshold">Late Arrival Threshold (minutes)</Label>
                  <Input
                    id="lateThreshold"
                    type="number"
                    value={rules.lateThreshold}
                    onChange={(e) => setRules(prev => prev ? { ...prev, lateThreshold: e.target.value } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="halfDayThreshold">Half Day Threshold (hours)</Label>
                  <Input
                    id="halfDayThreshold"
                    type="number"
                    step="0.5"
                    value={rules.halfDayThreshold}
                    onChange={(e) => setRules(prev => prev ? { ...prev, halfDayThreshold: e.target.value } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="workingHoursPerDay">Working Hours Per Day</Label>
                  <Input
                    id="workingHoursPerDay"
                    type="number"
                    step="0.5"
                    value={rules.workingHoursPerDay}
                    onChange={(e) => setRules(prev => prev ? { ...prev, workingHoursPerDay: parseFloat(e.target.value) || 0 } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="breakDurationMinutes">Break Duration (minutes)</Label>
                  <Input
                    id="breakDurationMinutes"
                    type="number"
                    value={rules.breakDurationMinutes}
                    onChange={(e) => setRules(prev => prev ? { ...prev, breakDurationMinutes: parseInt(e.target.value) || 0 } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gracePeriodMinutes">Grace Period (minutes)</Label>
                  <Input
                    id="gracePeriodMinutes"
                    type="number"
                    value={rules.gracePeriodMinutes}
                    onChange={(e) => setRules(prev => prev ? { ...prev, gracePeriodMinutes: parseInt(e.target.value) || 0 } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maxLateArrivalsPerMonth">Max Late Arrivals Per Month</Label>
                  <Input
                    id="maxLateArrivalsPerMonth"
                    type="number"
                    value={rules.maxLateArrivalsPerMonth}
                    onChange={(e) => setRules(prev => prev ? { ...prev, maxLateArrivalsPerMonth: parseInt(e.target.value) || 0 } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="autoMarkAbsentAfterHours">Auto Mark Absent After (hours)</Label>
                  <Input
                    id="autoMarkAbsentAfterHours"
                    type="number"
                    step="0.5"
                    value={rules.autoMarkAbsentAfterHours}
                    onChange={(e) => setRules(prev => prev ? { ...prev, autoMarkAbsentAfterHours: parseFloat(e.target.value) || 0 } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="workingHoursStart">Working Hours Start</Label>
                  <Input
                    id="workingHoursStart"
                    type="time"
                    value={rules.workingHoursStart}
                    onChange={(e) => setRules(prev => prev ? { ...prev, workingHoursStart: e.target.value } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="workingHoursEnd">Working Hours End</Label>
                  <Input
                    id="workingHoursEnd"
                    type="time"
                    value={rules.workingHoursEnd}
                    onChange={(e) => setRules(prev => prev ? { ...prev, workingHoursEnd: e.target.value } : null)}
                  />
                </div>
              </div>
            </div>

            {/* Working Days */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Working Days</h3>
              <div className="space-y-3">
                <Label className="text-base font-medium">Select working days of the week</Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { value: 0, label: 'Sunday' },
                    { value: 1, label: 'Monday' },
                    { value: 2, label: 'Tuesday' },
                    { value: 3, label: 'Wednesday' },
                    { value: 4, label: 'Thursday' },
                    { value: 5, label: 'Friday' },
                    { value: 6, label: 'Saturday' }
                  ].map((day) => (
                    <div key={day.value} className="flex items-center space-x-2">
                      <Checkbox
                        id={`workingDay-${day.value}`}
                        checked={rules.workingDays?.includes(day.value) || false}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setRules(prev => prev ? {
                              ...prev,
                              workingDays: [...(prev.workingDays || []), day.value]
                            } : null)
                          } else {
                            setRules(prev => prev ? {
                              ...prev,
                              workingDays: (prev.workingDays || []).filter(d => d !== day.value)
                            } : null)
                          }
                        }}
                      />
                      <Label htmlFor={`workingDay-${day.value}`} className="text-sm">
                        {day.label}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Policy Settings */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Policy Settings</h3>
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border rounded-lg">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Weekend Working</Label>
                    <p className="text-sm text-muted-foreground">Allow employees to work on weekends</p>
                  </div>
                  <Switch
                    checked={rules.weekendWorking}
                    onCheckedChange={(checked) => setRules(prev => prev ? { ...prev, weekendWorking: checked } : null)}
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border rounded-lg">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Holiday Working</Label>
                    <p className="text-sm text-muted-foreground">Allow employees to work on public holidays</p>
                  </div>
                  <Switch
                    checked={rules.holidayWorking}
                    onCheckedChange={(checked) => setRules(prev => prev ? { ...prev, holidayWorking: checked } : null)}
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border rounded-lg">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Flexible Timings</Label>
                    <p className="text-sm text-muted-foreground">Allow flexible start and end times</p>
                  </div>
                  <Switch
                    checked={rules.flexibleTimings}
                    onCheckedChange={(checked) => setRules(prev => prev ? { ...prev, flexibleTimings: checked } : null)}
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border rounded-lg">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Remote Work Allowed</Label>
                    <p className="text-sm text-muted-foreground">Allow employees to work remotely</p>
                  </div>
                  <Switch
                    checked={rules.remoteWorkAllowed}
                    onCheckedChange={(checked) => setRules(prev => prev ? { ...prev, remoteWorkAllowed: checked } : null)}
                  />
                </div>
              </div>
            </div>

            {/* Overtime Settings */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Overtime Settings</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="overtimeThreshold">Overtime Threshold (hours)</Label>
                  <Input
                    id="overtimeThreshold"
                    type="number"
                    step="0.5"
                    value={rules.overtimeThreshold}
                    onChange={(e) => setRules(prev => prev ? { ...prev, overtimeThreshold: parseFloat(e.target.value) || 0 } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="overtimeMultiplier">Overtime Multiplier</Label>
                  <Input
                    id="overtimeMultiplier"
                    type="number"
                    step="0.1"
                    value={rules.overtimeMultiplier}
                    onChange={(e) => setRules(prev => prev ? { ...prev, overtimeMultiplier: parseFloat(e.target.value) || 0 } : null)}
                  />
                </div>
              </div>
            </div>

            {/* Location Settings */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Location Settings</h3>
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border rounded-lg">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Require Location Check-in</Label>
                    <p className="text-sm text-muted-foreground">Employees must be at the office location to check in</p>
                  </div>
                  <Switch
                    checked={rules.requireLocationCheckIn}
                    onCheckedChange={(checked) => setRules(prev => prev ? { ...prev, requireLocationCheckIn: checked } : null)}
                  />
                </div>
                
                {rules.requireLocationCheckIn && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="allowedCheckInRadius">Allowed Check-in Radius (meters)</Label>
                      <Input
                        id="allowedCheckInRadius"
                        type="number"
                        min="10"
                        max="1000"
                        value={rules.allowedCheckInRadius || 100}
                        onChange={(e) => setRules(prev => prev ? { ...prev, allowedCheckInRadius: parseInt(e.target.value) || 100 } : null)}
                      />
                      <p className="text-sm text-muted-foreground">
                        Employees must be within this distance from the office to check in
                      </p>
                    </div>
                    
                    <LocationPicker
                      latitude={rules.officeLatitude}
                      longitude={rules.officeLongitude}
                      onLocationSelect={(lat, lng) => {
                        setRules(prev => prev ? { 
                          ...prev, 
                          officeLatitude: lat, 
                          officeLongitude: lng 
                        } : null)
                      }}
                      disabled={updateAttendanceRulesMutation.isPending}
                    />
                  </>
                )}
              </div>
            </div>

            {/* Notification Settings */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Notification Settings</h3>
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border rounded-lg">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Send Late Notifications</Label>
                    <p className="text-sm text-muted-foreground">Notify when employees arrive late</p>
                  </div>
                  <Switch
                    checked={rules.sendLateNotifications}
                    onCheckedChange={(checked) => setRules(prev => prev ? { ...prev, sendLateNotifications: checked } : null)}
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border rounded-lg">
                  <div className="space-y-0.5">
                    <Label className="text-base font-medium">Send Overtime Notifications</Label>
                    <p className="text-sm text-muted-foreground">Notify when employees work overtime</p>
                  </div>
                  <Switch
                    checked={rules.sendOvertimeNotifications}
                    onCheckedChange={(checked) => setRules(prev => prev ? { ...prev, sendOvertimeNotifications: checked } : null)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notificationEmail">Notification Email</Label>
                  <Input
                    id="notificationEmail"
                    type="email"
                    placeholder="notifications@company.com"
                    value={rules.notificationEmail || ""}
                    onChange={(e) => setRules(prev => prev ? { ...prev, notificationEmail: e.target.value || null } : null)}
                  />
                  <p className="text-sm text-muted-foreground">
                    Email address to receive attendance notifications
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-4 border-t">
              <Button type="submit" disabled={updateAttendanceRulesMutation.isPending} className="w-full sm:w-auto">
                {updateAttendanceRulesMutation.isPending ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
