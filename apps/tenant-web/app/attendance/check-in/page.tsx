"use client"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { StatCardsSkeleton } from "@/components/ui/skeletons"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Clock, MapPin, Coffee, LogOut, LogIn, ArrowLeft, RefreshCw, CheckCircle } from "lucide-react"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { useTodayAttendance, useCheckIn, useCheckOut, useAttendanceRules, useStartBreak, useEndBreak } from "@/lib/hooks/use-attendance"
import { RealtimeClock } from "@/components/ui/realtime-clock"
import { toast } from "sonner"
import { getCurrentLocation, validateRadius, formatDistance, type LocationCoordinates } from "@/lib/location"
import { AttendanceQuickLinks } from "@/components/attendance/attendance-quick-links"

export default function CheckInPage() {
  const user = useUser()
  const [location, setLocation] = useState("office")
  const [notes, setNotes] = useState("")
  const [userLocation, setUserLocation] = useState<LocationCoordinates | null>(null)
  const [isGettingLocation, setIsGettingLocation] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const locationRequestRef = useRef<boolean>(false)
  const [breakElapsedSecs, setBreakElapsedSecs] = useState(0)

  // React Query hooks
  const { 
    data: todayAttendance, 
    isLoading, 
    error,
    refetch: refetchToday,
  } = useTodayAttendance()
  
  const { 
    data: attendanceRules, 
    isLoading: rulesLoading,
    error: rulesError,
    refetch: refetchRules,
  } = useAttendanceRules()

  const checkInMutation = useCheckIn()
  const checkOutMutation = useCheckOut()
  const startBreakMutation = useStartBreak()
  const endBreakMutation = useEndBreak()

  // Get current status from today's attendance
  const currentStatus = todayAttendance?.status || "not_checked_in"
  const attendance = todayAttendance?.attendance
  const checkInTime = attendance?.checkIn
  const checkOutTime = attendance?.checkOut
  const totalHours = attendance?.totalHours || "0h 0m"
  const breakStartTime = currentStatus === "on_break"
    ? (attendance?.rulesApplied as Record<string, unknown> | null)?.breakStartTime as string | undefined
    : undefined

  useEffect(() => {
    if (currentStatus !== "on_break" || !breakStartTime) {
      setBreakElapsedSecs(0)
      return
    }
    const start = new Date(breakStartTime).getTime()
    const tick = () => setBreakElapsedSecs(Math.floor((Date.now() - start) / 1000))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [currentStatus, breakStartTime])

  const handleCheckIn = async () => {
    // Prevent check-in if already checked out for today
    if (currentStatus === "checked_out") {
      toast.error("You have already completed your attendance for today. Check-in is not allowed after check-out.")
      return
    }

    // Validate remote work permission
    if (location === "remote" && !attendanceRules?.remoteWorkAllowed) {
      toast.error("Remote work is not allowed by your company's attendance policy. Please contact your administrator or select 'Office' as your location.")
      return
    }

    // Handle location validation with flexible policy
    let locationValidationResult = {
      isValid: true,
      isWithinRadius: true,
      distance: 0,
      reason: '',
      requiresApproval: false
    }

    if (attendanceRules?.requireLocationCheckIn) {
      // For remote work, location verification is not required
      if (location === "remote") {
        locationValidationResult = {
          isValid: true,
          isWithinRadius: true,
          distance: 0,
          reason: "Remote work location verified",
          requiresApproval: false
        }
        toast.success("Remote work location verified!")
      } else {
        // For office work, location verification is required
        if (!userLocation) {
          // Location is required but not available
          toast.error("Location is required for check-in. Please allow location access or contact your administrator.")
          return
        }

        // Validate radius if office location is set
        if (attendanceRules.officeLatitude && attendanceRules.officeLongitude && attendanceRules.allowedCheckInRadius && userLocation) {
          const radiusValidation = validateRadius(
            userLocation.latitude,
            userLocation.longitude,
            attendanceRules.officeLatitude,
            attendanceRules.officeLongitude,
            attendanceRules.allowedCheckInRadius
          )

          locationValidationResult = {
            isValid: true,
            isWithinRadius: radiusValidation.isWithinRadius,
            distance: radiusValidation.distance || 0,
            reason: radiusValidation.isWithinRadius 
              ? `You are ${formatDistance(radiusValidation.distance || 0)} from the office.`
              : `You are ${formatDistance(radiusValidation.distance || 0)} away from the office.`,
            requiresApproval: false
          }

          if (radiusValidation.isWithinRadius) {
            toast.success(`Location verified! ${locationValidationResult.reason}`)
          } else {
            // Show warning but allow check-in
            toast.warning(locationValidationResult.reason)
          }
        } else {
          // Location obtained but no office coordinates set
          toast.success("Location obtained successfully!")
        }
      }
    }

    try {
      const result = await checkInMutation.mutateAsync({
        location,
        notes: notes || undefined,
        latitude: userLocation?.latitude,
        longitude: userLocation?.longitude,
        locationValidation: locationValidationResult
      })
      
      // Show validation feedback if available
      if (result?.validation) {
        const { checkInValidation, locationValidation, statusResult } = result.validation
        
        // Late warning is already handled in detail by useCheckIn hook onSuccess to avoid duplication.
        if (checkInValidation.isEarly) {
          toast.info(`Early by ${checkInValidation.earlyMinutes} minutes`)
        }
        
        if (!locationValidation.isValid) {
          toast.error(locationValidation.reason)
        }
        
        // Status LATE warning is skipped to prevent duplicate late notification toasts.
      }
      
      // Success toast is shown by useCheckIn mutation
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
      
      // Success toast is shown by useCheckOut mutation
      // Clear notes after successful check-out
      setNotes("")
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  // Get user's current location
  const handleGetLocation = async () => {
    // Prevent multiple simultaneous requests using ref
    if (locationRequestRef.current || isGettingLocation) {
      return
    }
    
    locationRequestRef.current = true
    setIsGettingLocation(true)
    setLocationError(null)
    
    try {
      const result = await getCurrentLocation()
      
      if (result.success && result.coordinates) {
        setUserLocation(result.coordinates)
        
        // Check radius validation if office location is set
        if (attendanceRules?.officeLatitude && attendanceRules?.officeLongitude && attendanceRules?.allowedCheckInRadius) {
          const radiusValidation = validateRadius(
            result.coordinates.latitude,
            result.coordinates.longitude,
            attendanceRules.officeLatitude,
            attendanceRules.officeLongitude,
            attendanceRules.allowedCheckInRadius
          )

          if (radiusValidation.isWithinRadius) {
            toast.success(
              `Location verified! You are ${formatDistance(radiusValidation.distance || 0)} from the office.`
            )
          } else {
            toast.warning(
              `You are ${formatDistance(radiusValidation.distance || 0)} away from the office. ` +
              `Please be within ${formatDistance(attendanceRules.allowedCheckInRadius)} to check in.`
            )
            // Don't clear location - keep it visible but show warning
          }
        } else {
          toast.success("Location obtained successfully!")
        }
      } else {
        setLocationError(result.error || "Failed to get location")
        toast.error(result.error || "Failed to get location")
      }
    } catch (error) {
      const errorMessage = "Failed to get location"
      setLocationError(errorMessage)
      toast.error(errorMessage)
    } finally {
      // Reset both state and ref
      setIsGettingLocation(false)
      locationRequestRef.current = false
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
      case "on_break":
        return <Badge className="bg-orange-100 text-orange-800">On Break</Badge>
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
      case "on_break":
        return <Coffee className="h-5 w-5 text-orange-600" />
      case "checked_out":
        return <LogOut className="h-5 w-5 text-gray-600" />
      case "not_checked_in":
      default:
        return <Clock className="h-5 w-5 text-blue-600" />
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6 py-2">
        <div className="rounded-xl border border-border p-6 space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <StatCardsSkeleton count={3} />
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
          <Button variant="outline" onClick={() => void refetchToday()}>
            Retry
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
        
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <AttendanceQuickLinks />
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
                 currentStatus === "on_break" ? "Currently on Break" :
                 "Attendance Complete"}
              </CardTitle>
              <CardDescription className="text-sm">
                {currentStatus === "not_checked_in" ? "Record your arrival at work" :
                 currentStatus === "checked_in" ? "Record your departure from work" :
                 currentStatus === "on_break" ? "You are currently on a break. You can resume work or check out." :
                 "You have completed your attendance for today"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="location" className="text-sm font-medium">Location</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={location === "office" ? "default" : "outline"}
                    onClick={() => setLocation("office")}
                    disabled={currentStatus === "checked_out"}
                    className="flex-1"
                  >
                    Office
                  </Button>
                  <Button
                    type="button"
                    variant={location === "remote" ? "default" : "outline"}
                    onClick={() => {
                      if (attendanceRules && !attendanceRules.remoteWorkAllowed) {
                        toast.error("Remote work is not allowed by your company's attendance policy.")
                        return
                      }
                      setLocation("remote")
                    }}
                    disabled={currentStatus === "checked_out" || (attendanceRules && !attendanceRules.remoteWorkAllowed)}
                    className="flex-1"
                  >
                    Remote {attendanceRules && !attendanceRules.remoteWorkAllowed && "(Not Allowed)"}
                  </Button>
                </div>
              </div>

              {/* Location Services */}
              {attendanceRules?.requireLocationCheckIn && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Location Verification</Label>
                  <div className="space-y-2">
                    {location === "remote" ? (
                      <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                        <MapPin className="h-4 w-4 text-green-600" />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-green-800">Remote Work</p>
                          <p className="text-xs text-green-600">
                            Remote work location verified - no GPS required
                          </p>
                        </div>
                      </div>
                    ) : userLocation ? (
                      (() => {
                        const isWithinRadius = attendanceRules?.officeLatitude && attendanceRules?.officeLongitude && attendanceRules?.allowedCheckInRadius ? 
                          validateRadius(
                            userLocation.latitude,
                            userLocation.longitude,
                            attendanceRules.officeLatitude,
                            attendanceRules.officeLongitude,
                            attendanceRules.allowedCheckInRadius
                          ).isWithinRadius : true
                        
                        return (
                          <div className={`flex items-center gap-2 p-3 rounded-lg border ${
                            isWithinRadius 
                              ? 'bg-green-50 border-green-200' 
                              : 'bg-amber-50 border-amber-200'
                          }`}>
                            <MapPin className={`h-4 w-4 ${isWithinRadius ? 'text-green-600' : 'text-amber-600'}`} />
                            <div className="flex-1">
                              <p className={`text-sm font-medium ${isWithinRadius ? 'text-green-800' : 'text-amber-800'}`}>
                                {isWithinRadius ? 'Location Verified' : 'Location Detected (Outside Radius)'}
                              </p>
                              <p className={`text-xs ${isWithinRadius ? 'text-green-600' : 'text-amber-600'}`}>
                                Lat: {userLocation.latitude.toFixed(6)}, Lng: {userLocation.longitude.toFixed(6)}
                              </p>
                              {attendanceRules?.officeLatitude && attendanceRules?.officeLongitude && attendanceRules?.allowedCheckInRadius && (
                                (() => {
                                  const radiusValidation = validateRadius(
                                    userLocation.latitude,
                                    userLocation.longitude,
                                    attendanceRules.officeLatitude,
                                    attendanceRules.officeLongitude,
                                    attendanceRules.allowedCheckInRadius
                                  )
                                  return (
                                    <p className={`text-xs ${isWithinRadius ? 'text-green-600' : 'text-amber-600'}`}>
                                      Distance: {formatDistance(radiusValidation.distance || 0)} from office
                                      {radiusValidation.isWithinRadius ? ' ✓' : ' ✗'}
                                    </p>
                                  )
                                })()
                              )}
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={handleGetLocation}
                              disabled={isGettingLocation || currentStatus === "checked_out"}
                            >
                              <RefreshCw className={`h-3 w-3 mr-1 ${isGettingLocation ? 'animate-spin' : ''}`} />
                              Update
                            </Button>
                          </div>
                        )
                      })()
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                          <MapPin className="h-4 w-4 text-amber-600" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-amber-800">Location Required</p>
                            <p className="text-xs text-amber-600">
                              You must verify your location before checking in
                            </p>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleGetLocation}
                            disabled={isGettingLocation || currentStatus === "checked_out"}
                            className="w-full"
                          >
                            {isGettingLocation ? (
                              <>
                                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                                Getting Location...
                              </>
                            ) : (
                              <>
                                <MapPin className="mr-2 h-4 w-4" />
                                Get My Location
                              </>
                            )}
                          </Button>
                          
                        </div>
                        
                        {locationError && (
                          <p className="text-sm text-red-600">{locationError}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Location is required for check-in. We'll verify you're within the allowed radius.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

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
                    aria-label="Check in to start your work day"
                    disabled={
                      checkInMutation.isPending ||
                      (attendanceRules?.requireLocationCheckIn && location === "office" && !userLocation) ||
                      isGettingLocation
                    }
                    className="flex-1 h-11 text-base font-medium"
                  >
                    {checkInMutation.isPending ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Checking In...
                      </>
                    ) : attendanceRules?.requireLocationCheckIn && location === "office" && !userLocation ? (
                      <>
                        <MapPin className="mr-2 h-4 w-4" />
                        Get Location First
                      </>
                    ) : (
                      <>
                        <LogIn className="mr-2 h-4 w-4" />
                        Check In
                      </>
                    )}
                  </Button>
                ) : currentStatus === "on_break" ? (
                  <div className="flex w-full gap-2">
                    <Button
                      type="button"
                      onClick={() => endBreakMutation.mutate()}
                      aria-label="End break and resume work"
                      disabled={endBreakMutation.isPending}
                      className="flex-1 h-11 text-base font-medium bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      {endBreakMutation.isPending ? (
                        <>
                          <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                          Resuming...
                        </>
                      ) : (
                        <>
                          <Coffee className="mr-2 h-4 w-4" />
                          End Break
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      onClick={handleCheckOut}
                      aria-label="Check out directly from break"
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
                  </div>
                ) : currentStatus === "checked_in" ? (
                  <Button
                    onClick={handleCheckOut}
                    aria-label="Check out to end your work day"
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
              {currentStatus === "on_break" ? (
                <Button
                  variant="outline"
                  aria-label="End current break"
                  className="w-full justify-start"
                  onClick={() => endBreakMutation.mutate()}
                  disabled={endBreakMutation.isPending}
                >
                  <Coffee className="mr-2 h-4 w-4" />
                  {endBreakMutation.isPending
                    ? "Ending Break..."
                    : `End Break (${String(Math.floor(breakElapsedSecs / 60)).padStart(2, "0")}:${String(breakElapsedSecs % 60).padStart(2, "0")})`}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  aria-label="Start a break"
                  className="w-full justify-start"
                  onClick={() => startBreakMutation.mutate()}
                  disabled={startBreakMutation.isPending || currentStatus !== "checked_in"}
                >
                  <Coffee className="mr-2 h-4 w-4" />
                  {startBreakMutation.isPending ? "Starting Break..." : "Start Break"}
                </Button>
              )}
              <Link href="/attendance" className="block">
                <Button variant="outline" className="w-full justify-start">
                  <Clock className="mr-2 h-4 w-4" />
                  View History
                </Button>
              </Link>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={handleGetLocation}
                disabled={isGettingLocation || currentStatus === "checked_out" || currentStatus === "not_checked_in"}
              >
                <MapPin className="mr-2 h-4 w-4" />
                {isGettingLocation ? "Getting Location..." : "Update Location"}
              </Button>
            </CardContent>
          </Card>

          {/* Today's Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Today's Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between" aria-live="polite" aria-atomic="true">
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
                <div className="space-y-2 py-1">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ) : rulesError ? (
                <div className="text-center py-4">
                  <p className="text-red-500 text-sm">Failed to load rules</p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => void refetchRules()}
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