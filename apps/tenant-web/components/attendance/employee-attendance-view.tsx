"use client"

import { useState, useEffect, memo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Clock, MapPin, Coffee, LogOut, LogIn, RefreshCw, CheckCircle, Calendar, BarChart3, History, X, AlertTriangle } from "lucide-react"
import { useUser } from "@/lib/stores/auth-store"
import { useTodayAttendance, useAttendanceRecords, useCheckIn, useCheckOut, useAttendanceRules, useStartBreak, useEndBreak } from "@/lib/hooks/use-attendance"
import { RealtimeClock } from "@/components/ui/realtime-clock"
import { getCurrentLocation, validateRadius, formatDistance, type LocationCoordinates } from "@/lib/location"
import { toast } from "sonner"
import { toastErrorWithCause } from "@/lib/toast-errors"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { formatLocalYMD } from "@/lib/attendance-ui"
import { AttendanceQuickLinks } from "@/components/attendance/attendance-quick-links"

interface EmployeeAttendanceViewProps {
  className?: string
}

export const EmployeeAttendanceView = memo(function EmployeeAttendanceView({ className }: EmployeeAttendanceViewProps) {
  const user = useUser()
  const [location, setLocation] = useState("office")
  const [notes, setNotes] = useState("")
  const [userLocation, setUserLocation] = useState<LocationCoordinates | null>(null)
  const [isGettingLocation, setIsGettingLocation] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [isInitialized, setIsInitialized] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [historyPage, setHistoryPage] = useState(1)
  const [accumulatedHistory, setAccumulatedHistory] = useState<any[]>([])
  const [liveNow, setLiveNow] = useState<number>(Date.now())

  // React Query hooks for real API data
  const { 
    data: todayAttendance, 
    isLoading: todayLoading, 
    error: todayError,
    refetch: refetchToday,
  } = useTodayAttendance()
  
  const { 
    data: attendanceRecords, 
    isLoading: recordsLoading,
    error: recordsError,
    refetch: refetchRecords,
  } = useAttendanceRecords({
    page: 1,
    limit: 10,
    userId: user?.id
  })
  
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

  // Initialize date range to last month
  useEffect(() => {
    if (!dateFrom && !dateTo) {
      const today = new Date()
      const oneMonthAgo = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())
      setDateFrom(formatLocalYMD(oneMonthAgo))
      setDateTo(formatLocalYMD(today))
    }
  }, [dateFrom, dateTo])

  // Attendance history with date filtering
  const { 
    data: attendanceHistory, 
    isLoading: historyLoading,
    error: historyError,
    refetch: refetchHistory,
  } = useAttendanceRecords({
    page: historyPage,
    limit: 20,
    userId: user?.id,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined
  })

  // Initialize component to prevent flickering
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialized(true)
    }, 100) // Short delay to ensure stability
    
    return () => clearTimeout(timer)
  }, [])

  // Show toast notifications for errors
  useEffect(() => {
    if (todayError) {
      toast.error(todayError.message || "Failed to load today's attendance data")
    }
  }, [todayError])

  useEffect(() => {
    if (recordsError) {
      toast.error(recordsError.message || "Failed to load attendance records")
    }
  }, [recordsError])

  useEffect(() => {
    if (rulesError) {
      toast.error(rulesError.message || "Failed to load attendance rules")
    }
  }, [rulesError])

  useEffect(() => {
    if (historyError) {
      toast.error(historyError.message || "Failed to load attendance history")
    }
  }, [historyError])

  // Reset history when showHistory dialog is closed
  useEffect(() => {
    if (!showHistory) {
      setAccumulatedHistory([])
      setHistoryPage(1)
    }
  }, [showHistory])

  // Reset history when filters change
  useEffect(() => {
    setAccumulatedHistory([])
    setHistoryPage(1)
  }, [dateFrom, dateTo])

  // Accumulate history data when it changes
  useEffect(() => {
    if (attendanceHistory) {
      if (historyPage === 1) {
        setAccumulatedHistory(attendanceHistory)
      } else {
        setAccumulatedHistory(prev => {
          const existingIds = new Set(prev.map(r => r.id))
          const newRecords = attendanceHistory.filter((r: any) => !existingIds.has(r.id))
          return [...prev, ...newRecords]
        })
      }
    }
  }, [attendanceHistory, historyPage])

  // Get current status from today's attendance
  const currentStatus = todayAttendance?.status || "not_checked_in"
  const attendance = todayAttendance?.attendance
  const isOnBreak = currentStatus === "on_break"
  const isLateCheckIn = Boolean(attendance?.isLate)
  const lateMinutes = typeof attendance?.lateMinutes === "number" ? attendance.lateMinutes : null
  const checkInTime = attendance?.checkIn
  const checkOutTime = attendance?.checkOut
  const totalHours = attendance?.totalHours || "0h 0m"

  // Keep today's worked duration updating in real-time while checked in.
  useEffect(() => {
    if (!((currentStatus === "checked_in" || currentStatus === "on_break") && checkInTime && !checkOutTime)) return

    const timer = setInterval(() => {
      setLiveNow(Date.now())
    }, 1000)

    return () => clearInterval(timer)
  }, [currentStatus, checkInTime, checkOutTime])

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

  const getDayName = (dayOfWeek: number) => {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    return dayNames[dayOfWeek] || 'Unknown'
  }

  const getWorkingDaysNames = (workingDays: number[]) => {
    return workingDays.map(day => getDayName(day)).join(', ')
  }

  const handleCheckIn = async () => {
    // Prevent check-in if already checked out for today
    if (currentStatus === "checked_out") {
      toast.error("You have already completed your attendance for today. Check-in is not allowed after check-out.")
      return
    }

    // Validate working days
    if (attendanceRules?.workingDays) {
      const today = new Date()
      const dayOfWeek = today.getDay()
      const workingDays = attendanceRules.workingDays as number[]
      const isWeekend = !workingDays.includes(dayOfWeek)
      
      if (isWeekend && !attendanceRules.weekendWorking) {
        toast.error(`Check-in not allowed on ${getDayName(dayOfWeek)}. Working days are: ${getWorkingDaysNames(workingDays)}`)
        return
      }
    }

    // Validate remote work permission
    if (location === "remote" && !attendanceRules?.remoteWorkAllowed) {
      toast.error("Remote work is not allowed by your company's attendance policy. Please contact your administrator or select 'Office' as your location.")
      return
    }

    // Get current location for check-in (always capture location)
    let checkInLocation = userLocation
    if (!checkInLocation && location !== "remote") {
      try {
        setIsGettingLocation(true)
        setLocationError(null)
        const locationResult = await getCurrentLocation()
        if (locationResult.success && locationResult.coordinates) {
          checkInLocation = locationResult.coordinates
          setUserLocation(checkInLocation)
        } else {
          const msg =
            locationResult.error || 'Failed to get location. Check-in will proceed without location data.'
          setLocationError(msg)
          toast.warning('Location unavailable', { description: msg })
        }
      } catch (error) {
        const msg = 'Failed to get location. Check-in will proceed without location data.'
        setLocationError(msg)
        toastErrorWithCause('Could not read your location', error)
      } finally {
        setIsGettingLocation(false)
      }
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
        if (!checkInLocation) {
          // Location is required but not available
          toast.error("Location is required for check-in. Please allow location access or contact your administrator.")
          return
        }

        // Validate radius if office location is set
        if (attendanceRules.officeLatitude && attendanceRules.officeLongitude && attendanceRules.allowedCheckInRadius && checkInLocation) {
          const radiusValidation = validateRadius(
            checkInLocation.latitude,
            checkInLocation.longitude,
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
      await checkInMutation.mutateAsync({
        location,
        notes: notes || undefined,
        latitude: checkInLocation?.latitude,
        longitude: checkInLocation?.longitude,
        locationValidation: locationValidationResult
      })
      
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

    // Validate working days
    if (attendanceRules?.workingDays) {
      const today = new Date()
      const dayOfWeek = today.getDay()
      const workingDays = attendanceRules.workingDays as number[]
      const isWeekend = !workingDays.includes(dayOfWeek)
      
      if (isWeekend && !attendanceRules.weekendWorking) {
        toast.error(`Check-out not allowed on ${getDayName(dayOfWeek)}. Working days are: ${getWorkingDaysNames(workingDays)}`)
        return
      }
    }

    // Get current location for check-out
    let checkOutLocation = userLocation
    if (!checkOutLocation) {
      try {
        setIsGettingLocation(true)
        setLocationError(null)
        const locationResult = await getCurrentLocation()
        if (locationResult.success && locationResult.coordinates) {
          checkOutLocation = locationResult.coordinates
          setUserLocation(checkOutLocation)
        } else {
          const msg =
            locationResult.error || 'Failed to get location. Check-out will proceed without location data.'
          setLocationError(msg)
          toast.warning('Location unavailable', { description: msg })
        }
      } catch (error) {
        const msg = 'Failed to get location. Check-out will proceed without location data.'
        setLocationError(msg)
        toastErrorWithCause('Could not read your location', error)
      } finally {
        setIsGettingLocation(false)
      }
    }

    try {
      await checkOutMutation.mutateAsync({
        location,
        notes: notes || undefined,
        latitude: checkOutLocation?.latitude,
        longitude: checkOutLocation?.longitude
      })
      
      // Clear notes after successful check-out
      setNotes("")
    } catch (error) {
      // Error is handled by the mutation
    }
  }

  // Get user's current location
  const handleGetLocation = async () => {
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
      toastErrorWithCause(errorMessage, error)
    } finally {
      setIsGettingLocation(false)
    }
  }

  const calculateTotalHours = () => {
    if (!checkInTime) return "0h 0m"
    
    const endTime = checkOutTime ? new Date(checkOutTime) : new Date(liveNow)
    const startTime = new Date(checkInTime)
    const diffMs = endTime.getTime() - startTime.getTime()
    if (diffMs <= 0) return "0h 0m"
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
    const diffSeconds = Math.floor((diffMs % (1000 * 60)) / 1000)

    if (!checkOutTime && currentStatus === "checked_in") {
      return `${diffHours}h ${diffMinutes}m ${diffSeconds}s`
    }
    return `${diffHours}h ${diffMinutes}m`
  }

  const calculateTotalHoursWithTimes = (checkIn: string, checkOut: string) => {
    const endTime = new Date(checkOut)
    const startTime = new Date(checkIn)
    const diffMs = endTime.getTime() - startTime.getTime()
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
    
    return `${diffHours}h ${diffMinutes}m`
  }

  // Date filter handlers
  const handleDateFilterChange = () => {
    setHistoryPage(1) // Reset to first page when filters change
    toast.info("Filtering attendance history...")
  }

  const handleQuickDateFilter = (period: string) => {
    const today = new Date()
    let fromDate: Date

    switch (period) {
      case 'week':
        fromDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)
        break
      case 'month':
        fromDate = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())
        break
      case 'quarter':
        fromDate = new Date(today.getFullYear(), today.getMonth() - 3, today.getDate())
        break
      case 'year':
        fromDate = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate())
        break
      default:
        fromDate = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate())
    }

    setDateFrom(formatLocalYMD(fromDate))
    setDateTo(formatLocalYMD(today))
    setHistoryPage(1)
    toast.info(`Filtering attendance history for ${period}...`)
  }

  const getStatusBadgeForHistory = (status: string) => {
    switch (status) {
      case 'PRESENT':
        return <Badge className="bg-green-100 text-green-800">Present</Badge>
      case 'ABSENT':
        return <Badge className="bg-red-100 text-red-800">Absent</Badge>
      case 'LATE':
        return <Badge className="bg-yellow-100 text-yellow-800">Late</Badge>
      case 'HALF_DAY':
        return <Badge className="bg-orange-100 text-orange-800">Half Day</Badge>
      case 'SICK_LEAVE':
        return <Badge className="bg-blue-100 text-blue-800">Sick Leave</Badge>
      case 'VACATION':
        return <Badge className="bg-purple-100 text-purple-800">Vacation</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const getStatusBadge = () => {
    switch (currentStatus) {
      case "on_break":
        return <Badge className="bg-amber-100 text-amber-800">On Break</Badge>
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
      case "on_break":
        return <Coffee className="h-5 w-5 text-amber-600" />
      case "checked_in":
        return <LogIn className="h-5 w-5 text-green-600" />
      case "checked_out":
        return <LogOut className="h-5 w-5 text-gray-600" />
      case "not_checked_in":
      default:
        return <Clock className="h-5 w-5 text-blue-600" />
    }
  }

  // Show loading state only if we don't have any data yet and component is not initialized
  if ((todayLoading && !todayAttendance) || !isInitialized) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <BrandSpinner />
          <p className="text-muted-foreground">Loading attendance status...</p>
        </div>
      </div>
    )
  }

  if (todayError && !todayAttendance) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">Failed to load attendance status</div>
          <p className="text-muted-foreground">{todayError.message || "An error occurred while loading attendance data"}</p>
          <Button variant="outline" onClick={() => void refetchToday()}>
            Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className={`px-4 sm:px-6 py-4 sm:py-6 space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">My Attendance</h1>
          <p className="text-sm sm:text-base text-muted-foreground">Track your daily attendance and working hours</p>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-2">
          <AttendanceQuickLinks showClockIn />
          <RealtimeClock />
        </div>
      </div>

      {/* Working Days Warning */}
      {attendanceRules?.workingDays && (() => {
        const today = new Date()
        const dayOfWeek = today.getDay()
        const workingDays = attendanceRules.workingDays as number[]
        const isWeekend = !workingDays.includes(dayOfWeek)
        
        if (isWeekend && !attendanceRules.weekendWorking) {
          return (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-amber-600" />
                <div>
                  <h3 className="text-sm font-medium text-amber-800">Non-Working Day</h3>
                  <p className="text-xs text-amber-600">
                    Today is {getDayName(dayOfWeek)}. Check-in/check-out is only allowed on working days: {getWorkingDaysNames(workingDays)}
                  </p>
                </div>
              </div>
            </div>
          )
        }
        return null
      })()}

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

              {isLateCheckIn && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-700" />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-amber-800">Late Check-In</p>
                      <p className="text-xs text-amber-700">
                        {lateMinutes && lateMinutes > 0
                          ? `You checked in ${lateMinutes} minute${lateMinutes === 1 ? "" : "s"} late today.`
                          : "You checked in late today."}
                      </p>
                    </div>
                  </div>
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
                 currentStatus === "checked_in" || currentStatus === "on_break" ? "Check Out" : 
                 "Attendance Complete"}
              </CardTitle>
              <CardDescription className="text-sm">
                {currentStatus === "not_checked_in" ? "Record your arrival at work" :
                 currentStatus === "checked_in" || currentStatus === "on_break" ? "Record your departure from work" :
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
                    onClick={() => {
                      setLocation("office")
                    }}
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
                ) : currentStatus === "checked_in" || currentStatus === "on_break" ? (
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
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={() => {
                  if (isOnBreak) {
                    endBreakMutation.mutate()
                    return
                  }
                  if (currentStatus !== "checked_in") {
                    toast.error("You need to check in before starting a break")
                    return
                  }
                  startBreakMutation.mutate()
                }}
                disabled={
                  currentStatus === "not_checked_in" ||
                  currentStatus === "checked_out" ||
                  startBreakMutation.isPending ||
                  endBreakMutation.isPending
                }
              >
                <Coffee className="mr-2 h-4 w-4" />
                {isOnBreak
                  ? (endBreakMutation.isPending ? "Ending Break..." : "End Break")
                  : (startBreakMutation.isPending ? "Starting Break..." : "Start Break")}
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => {
                  setShowHistory(true)
                  toast.info("Loading attendance history...")
                }}
              >
                <History className="mr-2 h-4 w-4" />
                View History
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={handleGetLocation}
                disabled={isGettingLocation}
              >
                <MapPin className="mr-2 h-4 w-4" />
                {isGettingLocation ? "Updating location…" : "Update Location"}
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
                    : (currentStatus === "checked_in" || currentStatus === "on_break") ? "Still working" : "Not checked out"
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

      {/* Attendance History Dialog */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Attendance History
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 overflow-hidden flex flex-col space-y-4">
            {/* Date Filters */}
            <div className="flex flex-col sm:flex-row gap-4 p-4 bg-gray-50 rounded-lg">
              <div className="flex-1 space-y-2">
                <Label htmlFor="dateFrom">From Date</Label>
                <Input
                  id="dateFrom"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value)
                    handleDateFilterChange()
                  }}
                />
              </div>
              <div className="flex-1 space-y-2">
                <Label htmlFor="dateTo">To Date</Label>
                <Input
                  id="dateTo"
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value)
                    handleDateFilterChange()
                  }}
                />
              </div>
              <div className="flex-1 space-y-2">
                <Label>Quick Filters</Label>
                <Select onValueChange={handleQuickDateFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select period" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="week">Last Week</SelectItem>
                    <SelectItem value="month">Last Month</SelectItem>
                    <SelectItem value="quarter">Last 3 Months</SelectItem>
                    <SelectItem value="year">Last Year</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* History Content */}
            <div className="flex-1 overflow-auto">
              {historyLoading && accumulatedHistory.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin mr-2" />
                  <span>Loading attendance history...</span>
                </div>
              ) : historyError && accumulatedHistory.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <div className="text-red-500 text-lg mb-2">Failed to load history</div>
                    <p className="text-muted-foreground">{historyError.message}</p>
                  </div>
                </div>
              ) : accumulatedHistory && accumulatedHistory.length > 0 ? (
                <div className="space-y-2">
                  {accumulatedHistory.map((record: any) => (
                    <Card key={record.id} className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-4 mb-2">
                            <div className="text-sm font-medium">
                              {new Date(record.date).toLocaleDateString('en-US', {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                              })}
                            </div>
                            {getStatusBadgeForHistory(record.status)}
                          </div>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-muted-foreground">
                            <div>
                              <span className="font-medium">Check In:</span>{' '}
                              {record.checkIn 
                                ? new Date(record.checkIn).toLocaleTimeString('en-US', {
                                    hour: 'numeric',
                                    minute: '2-digit',
                                    hour12: true,
                                  })
                                : 'Not recorded'
                              }
                            </div>
                            <div>
                              <span className="font-medium">Check Out:</span>{' '}
                              {record.checkOut 
                                ? new Date(record.checkOut).toLocaleTimeString('en-US', {
                                    hour: 'numeric',
                                    minute: '2-digit',
                                    hour12: true,
                                  })
                                : 'Not recorded'
                              }
                            </div>
                            <div>
                              <span className="font-medium">Total Hours:</span>{' '}
                              {record.checkIn && record.checkOut 
                                ? calculateTotalHoursWithTimes(record.checkIn, record.checkOut)
                                : 'N/A'
                              }
                            </div>
                            <div>
                              <span className="font-medium">Location:</span>{' '}
                              {record.checkInLocation || 'Not specified'}
                            </div>
                          </div>
                          
                          {record.notes && (
                            <div className="mt-2 text-sm">
                              <span className="font-medium">Notes:</span>{' '}
                              <span className="text-muted-foreground">{record.notes}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                  
                  {/* Pagination */}
                  {attendanceHistory && attendanceHistory.length === 20 && (
                    <div className="flex justify-center pt-4">
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setHistoryPage(prev => prev + 1)
                          toast.info("Loading more records...")
                        }}
                        disabled={historyLoading}
                      >
                        {historyLoading ? (
                          <>
                            <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                            Loading...
                          </>
                        ) : (
                          'Load More'
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <div className="text-lg font-medium mb-2">No attendance records found</div>
                    <p className="text-muted-foreground">
                      No attendance records found for the selected date range.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
})
