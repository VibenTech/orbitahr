"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Clock, MapPin, Coffee, LogOut, LogIn, ArrowLeft, RefreshCw, CheckCircle } from "lucide-react"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { useTodayAttendance, useCheckIn, useCheckOut, useAttendanceRules } from "@/lib/hooks/use-attendance"
import { RealtimeClock } from "@/components/ui/realtime-clock"
import { toast } from "sonner"

export default function CheckInPage() {
  const user = useUser()
  const [location, setLocation] = useState("office")
  const [notes, setNotes] = useState("")

  // React Query hooks
  const { 
    data: todayAttendance, 
    isLoading, 
    error
  } = useTodayAttendance()
  
  const { 
    data: attendanceRules, 
    isLoading: rulesLoading,
    error: rulesError 
  } = useAttendanceRules()
  
  const checkInMutation = useCheckIn()
  const checkOutMutation = useCheckOut()

  // Get current status from today's attendance
  const currentStatus = todayAttendance?.status || "not_checked_in"
  const attendance = todayAttendance?.attendance
  const checkInTime = attendance?.checkIn
  const checkOutTime = attendance?.checkOut
  const totalHours = attendance?.totalHours || "0h 0m"

  const handleCheckIn = async () => {
    // Prevent check-in if already checked out for today
    if (currentStatus === "checked_out") {
      toast.error("You have already completed your attendance for today. Check-in is not allowed after check-out.")
      return
    }

    try {
      const result = await checkInMutation.mutateAsync({
        location,
        notes: notes || undefined
      })
      
      // Show validation feedback if available
      if (result?.validation) {
        const { checkInValidation, locationValidation, statusResult } = result.validation
        
        if (checkInValidation.isLate) {
          toast.warning(`Late by ${checkInValidation.lateMinutes} minutes`)
        } else if (checkInValidation.isEarly) {
          toast.info(`Early by ${checkInValidation.earlyMinutes} minutes`)
        }
        
        if (!locationValidation.isValid) {
          toast.error(locationValidation.reason)
        }
        
        if (statusResult.status === 'LATE') {
          toast.warning(`Status: ${statusResult.reason}`)
        }
      }
      
      toast.success("Checked in successfully!")
      // Clear notes after successful check-in
      setNotes("")
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const handleCheckOut = async () => {
    // Prevent check-out if already checked out for today
    if (currentStatus === "checked_out") {
      toast.error("You have already checked out for today. Check-out is not allowed multiple times per day.")
      return
    }

    try {
      const result = await checkOutMutation.mutateAsync({
        location,
        notes: notes || undefined
      })
      
      // Show validation feedback if available
      if (result?.validation) {
        const { checkOutValidation, locationValidation, statusResult } = result.validation
        
        if (checkOutValidation.isOvertime) {
          toast.info(`Overtime: ${checkOutValidation.overtimeHours.toFixed(2)} hours`)
        }
        
        if (checkOutValidation.isHalfDay) {
          toast.warning(`Half day: ${checkOutValidation.totalHours.toFixed(2)} hours`)
        }
        
        if (!locationValidation.isValid) {
          toast.error(locationValidation.reason)
        }
      }
      
      // Show overtime calculation if available
      if (result?.overtimeCalculation) {
        const { totalHours, regularHours, overtimeHours } = result.overtimeCalculation
        toast.success(`Total: ${totalHours.toFixed(2)}h (Regular: ${regularHours.toFixed(2)}h, Overtime: ${overtimeHours.toFixed(2)}h)`)
      }
      
      toast.success("Checked out successfully!")
      // Clear notes after successful check-out
      setNotes("")
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  const getCurrentTime = () => {
    return new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
  }

  const getCurrentDate = () => {
    return new Date().toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }

  const calculateTotalHours = () => {
    if (!checkInTime) return "0h 0m"
    
    const endTime = checkOutTime ? new Date(checkOutTime) : new Date()
    const startTime = new Date(checkInTime)
    const diffMs = endTime.getTime() - startTime.getTime()
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
    
    return `${diffHours}h ${diffMinutes}m`
  }

  const getStatusBadge = () => {
    switch (currentStatus) {
      case "checked_in":
        return <Badge className="bg-green-100 text-green-800">Checked In</Badge>
      case "checked_out":
        return <Badge className="bg-gray-100 text-gray-800">Checked Out</Badge>
      case "not_checked_in":
      default:
        return <Badge className="bg-blue-100 text-blue-800">Not Checked In</Badge>
    }
  }

  const getStatusIcon = () => {
    switch (currentStatus) {
      case "checked_in":
        return <LogIn className="h-5 w-5 text-green-600" />
      case "checked_out":
        return <LogOut className="h-5 w-5 text-gray-600" />
      case "not_checked_in":
      default:
        return <Clock className="h-5 w-5 text-blue-600" />
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading attendance status...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">Failed to load attendance status</div>
          <p className="text-muted-foreground">{error.message}</p>
          <p className="text-sm text-muted-foreground">Data will refresh automatically</p>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Reload Page
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 py-4 sm:py-6 space-y-6">
      {/* Header */}
      <div className="space-y-4">
        {/* Top row - Back button and title */}
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-4">
            <Link href="/attendance">
              <Button variant="outline" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold">Check In/Out</h1>
              <p className="text-sm sm:text-base text-muted-foreground">Record your daily attendance</p>
            </div>
          </div>
        </div>
        
        {/* Bottom row - Clock */}
        <div className="flex items-center justify-start">
          <RealtimeClock />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Current Status */}
        <div className="lg:col-span-2 space-y-4 sm:space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {getStatusIcon()}
                Current Status
              </CardTitle>
              <CardDescription>
                {getCurrentDate()} • {getCurrentTime()}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Status:</span>
                {getStatusBadge()}
              </div>
              
              {checkInTime && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Check In Time:</span>
                  <span className="text-sm text-muted-foreground">
                    {new Date(checkInTime).toLocaleTimeString("en-US", {
                      hour: "numeric",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </span>
                </div>
              )}

              {checkOutTime && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Check Out Time:</span>
                  <span className="text-sm text-muted-foreground">
                    {new Date(checkOutTime).toLocaleTimeString("en-US", {
                      hour: "numeric",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Total Hours Today:</span>
                <span className="text-sm font-semibold text-emerald-600">{calculateTotalHours()}</span>
              </div>
            </CardContent>
          </Card>

          {/* Action Form */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg sm:text-xl">
                {currentStatus === "not_checked_in" ? "Check In" : 
                 currentStatus === "checked_in" ? "Check Out" : 
                 "Attendance Complete"}
              </CardTitle>
              <CardDescription className="text-sm">
                {currentStatus === "not_checked_in" ? "Record your arrival at work" :
                 currentStatus === "checked_in" ? "Record your departure from work" :
                 "You have completed your attendance for today"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="location" className="text-sm font-medium">Location</Label>
                <Select 
                  value={location} 
                  onValueChange={setLocation}
                  disabled={currentStatus === "checked_out"}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select location" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="office">Office</SelectItem>
                    <SelectItem value="remote">Remote</SelectItem>
                    <SelectItem value="client-site">Client Site</SelectItem>
                    <SelectItem value="field">Field Work</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes" className="text-sm font-medium">Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add any notes about your attendance..."
                  rows={3}
                  className="resize-none"
                  disabled={currentStatus === "checked_out"}
                />
              </div>

              <div className="flex space-x-2">
                {currentStatus === "not_checked_in" ? (
                  <Button 
                    onClick={handleCheckIn}
                    disabled={checkInMutation.isPending}
                    className="flex-1 h-11 text-base font-medium"
                  >
                    {checkInMutation.isPending ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Checking In...
                      </>
                    ) : (
                      <>
                        <LogIn className="mr-2 h-4 w-4" />
                        Check In
                      </>
                    )}
                  </Button>
                ) : currentStatus === "checked_in" ? (
                  <Button 
                    onClick={handleCheckOut}
                    disabled={checkOutMutation.isPending}
                    variant="destructive"
                    className="flex-1 h-11 text-base font-medium"
                  >
                    {checkOutMutation.isPending ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Checking Out...
                      </>
                    ) : (
                      <>
                        <LogOut className="mr-2 h-4 w-4" />
                        Check Out
                      </>
                    )}
                  </Button>
                ) : (
                  <Button 
                    disabled
                    variant="outline"
                    className="flex-1 h-11 text-base font-medium"
                  >
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Attendance Complete
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions & Info */}
        <div className="space-y-4 sm:space-y-6">
          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" className="w-full justify-start">
                <Coffee className="mr-2 h-4 w-4" />
                Start Break
              </Button>
              <Button variant="outline" className="w-full justify-start">
                <Clock className="mr-2 h-4 w-4" />
                View History
              </Button>
              <Button variant="outline" className="w-full justify-start">
                <MapPin className="mr-2 h-4 w-4" />
                Update Location
              </Button>
            </CardContent>
          </Card>

          {/* Today's Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Today's Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                {getStatusBadge()}
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Check In</span>
                <span className="text-sm font-medium">
                  {checkInTime 
                    ? new Date(checkInTime).toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                        hour12: true,
                      })
                    : "Not checked in"
                  }
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Check Out</span>
                <span className="text-sm font-medium">
                  {checkOutTime 
                    ? new Date(checkOutTime).toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                        hour12: true,
                      })
                    : currentStatus === "checked_in" ? "Still working" : "Not checked out"
                  }
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Total Hours</span>
                <span className="text-sm font-semibold text-emerald-600">{calculateTotalHours()}</span>
              </div>
            </CardContent>
          </Card>

          {/* Attendance Rules */}
          <Card>
            <CardHeader>
              <CardTitle>Attendance Rules</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              {rulesLoading ? (
                <div className="text-center py-4">
                  <RefreshCw className="h-4 w-4 animate-spin mx-auto mb-2" />
                  <p>Loading rules...</p>
                </div>
              ) : rulesError ? (
                <div className="text-center py-4">
                  <p className="text-red-500 text-sm">Failed to load rules</p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => window.location.reload()}
                    className="mt-2"
                  >
                    Retry
                  </Button>
                </div>
              ) : attendanceRules ? (
                <>
                  <div className="flex items-center justify-between">
                    <span>Working Hours:</span>
                    <span>{attendanceRules.standardCheckInTime} - {attendanceRules.standardCheckOutTime}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Late Threshold:</span>
                    <span>{attendanceRules.lateThreshold} minutes</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Half Day Threshold:</span>
                    <span>{attendanceRules.halfDayThreshold} hours</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Break Duration:</span>
                    <span>{attendanceRules.breakDurationMinutes} minutes</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Grace Period:</span>
                    <span>{attendanceRules.gracePeriodMinutes} minutes</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Overtime Rate:</span>
                    <span>{attendanceRules.overtimeMultiplier}x</span>
                  </div>
                  {attendanceRules.weekendWorking && (
                    <div className="flex items-center justify-between text-green-600">
                      <span>Weekend Working:</span>
                      <span>Allowed</span>
                    </div>
                  )}
                  {attendanceRules.holidayWorking && (
                    <div className="flex items-center justify-between text-green-600">
                      <span>Holiday Working:</span>
                      <span>Allowed</span>
                    </div>
                  )}
                  {attendanceRules.flexibleTimings && (
                    <div className="flex items-center justify-between text-green-600">
                      <span>Flexible Timings:</span>
                      <span>Allowed</span>
                    </div>
                  )}
                  {attendanceRules.remoteWorkAllowed && (
                    <div className="flex items-center justify-between text-green-600">
                      <span>Remote Work:</span>
                      <span>Allowed</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-4">
                  <p>No rules configured</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}