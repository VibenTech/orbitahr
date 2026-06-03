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
import { ListPageSkeleton } from "@/components/ui/skeletons"
import { formatLocalYMD } from "@/lib/attendance-ui"
import { AttendanceQuickLinks } from "@/components/attendance/attendance-quick-links"
import { useTranslation } from "react-i18next"

interface EmployeeAttendanceViewProps {
  className?: string
}

export const EmployeeAttendanceView = memo(function EmployeeAttendanceView({ className }: EmployeeAttendanceViewProps) {
  const { t } = useTranslation("attendance")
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
      toast.error(todayError.message || t("history.failed_today"))
    }
  }, [todayError, t])

  useEffect(() => {
    if (recordsError) {
      toast.error(recordsError.message || t("history.failed_records"))
    }
  }, [recordsError, t])

  useEffect(() => {
    if (rulesError) {
      toast.error(rulesError.message || t("history.failed_rules"))
    }
  }, [rulesError, t])

  useEffect(() => {
    if (historyError) {
      toast.error(historyError.message || t("history.failed_history"))
    }
  }, [historyError, t])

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
    return new Date().toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
  }

  const getCurrentDate = () => {
    return new Date().toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }

  const getDayName = (dayOfWeek: number) => {
    const dayNames = [
      t("common.sunday", { ns: "translation", defaultValue: "Sunday" }),
      t("common.monday", { ns: "translation", defaultValue: "Monday" }),
      t("common.tuesday", { ns: "translation", defaultValue: "Tuesday" }),
      t("common.wednesday", { ns: "translation", defaultValue: "Wednesday" }),
      t("common.thursday", { ns: "translation", defaultValue: "Thursday" }),
      t("common.friday", { ns: "translation", defaultValue: "Friday" }),
      t("common.saturday", { ns: "translation", defaultValue: "Saturday" })
    ]
    return dayNames[dayOfWeek] || 'Unknown'
  }

  const getWorkingDaysNames = (workingDays: number[]) => {
    return workingDays.map(day => getDayName(day)).join(', ')
  }

  const handleCheckIn = async () => {
    // Prevent check-in if already checked out for today
    if (currentStatus === "checked_out") {
      toast.error(t("already_checked_out_error"))
      return
    }

    // Validate working days
    if (attendanceRules?.workingDays) {
      const today = new Date()
      const dayOfWeek = today.getDay()
      const workingDays = attendanceRules.workingDays as number[]
      const isWeekend = !workingDays.includes(dayOfWeek)
      
      if (isWeekend && !attendanceRules.weekendWorking) {
        toast.error(`${t("non_working_day")} on ${getDayName(dayOfWeek)}.`)
        return
      }
    }

    // Validate remote work permission
    if (location === "remote" && !attendanceRules?.remoteWorkAllowed) {
      toast.error(t("remote_not_allowed"))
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
            locationResult.error || t("failed_location")
          setLocationError(msg)
          toast.warning(t("status.location_unavailable"), { description: msg })
        }
      } catch (error) {
        const msg = t("failed_location")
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
          reason: t("remote_verified"),
          requiresApproval: false
        }
        toast.success(t("remote_verified"))
      } else {
        // For office work, location verification is required
        if (!checkInLocation) {
          // Location is required but not available
          toast.error(t("location_required"))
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
              ? t("location_too_far", { distance: formatDistance(radiusValidation.distance || 0) })
              : t("location_too_far", { distance: formatDistance(radiusValidation.distance || 0) }),
            requiresApproval: false
          }

          if (radiusValidation.isWithinRadius) {
            toast.success(`${t("location_verified")} ${locationValidationResult.reason}`)
          } else {
            // Show warning but allow check-in
            toast.warning(locationValidationResult.reason)
          }
        } else {
          // Location obtained but no office coordinates set
          toast.success(t("location_obtained"))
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
      toast.error(t("already_checked_out_error"))
      return
    }

    // Validate working days
    if (attendanceRules?.workingDays) {
      const today = new Date()
      const dayOfWeek = today.getDay()
      const workingDays = attendanceRules.workingDays as number[]
      const isWeekend = !workingDays.includes(dayOfWeek)
      
      if (isWeekend && !attendanceRules.weekendWorking) {
        toast.error(`${t("non_working_day")} on ${getDayName(dayOfWeek)}.`)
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
            locationResult.error || t("failed_location")
          setLocationError(msg)
          toast.warning(t("status.location_unavailable"), { description: msg })
        }
      } catch (error) {
        const msg = t("failed_location")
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
              `${t("location_verified")} You are ${formatDistance(radiusValidation.distance || 0)} from the office.`
            )
          } else {
            toast.warning(
              t("location_too_far", { distance: formatDistance(radiusValidation.distance || 0) })
            )
          }
        } else {
          toast.success(t("location_obtained"))
        }
      } else {
        setLocationError(result.error || t("failed_location"))
        toast.error(result.error || t("failed_location"))
      }
    } catch (error) {
      const errorMessage = t("failed_location")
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
    setHistoryPage(1)
    toast.info(t("history.filtering"))
  }

  const handleQuickDateFilter = (period: string) => {
    const today = new Date()
    let fromDate: Date
    const periodLabels: Record<string, string> = {
      week: t("history.last_week"),
      month: t("history.last_month"),
      quarter: t("history.last_3_months"),
      year: t("history.last_year"),
    }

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
    toast.info(t("history.filtering_period", { period: periodLabels[period] ?? period }))
  }

  const getStatusBadgeForHistory = (status: string) => {
    switch (status) {
      case 'PRESENT':
        return <Badge className="bg-green-100 text-green-800">{t("status.present")}</Badge>
      case 'ABSENT':
        return <Badge className="bg-red-100 text-red-800">{t("status.absent")}</Badge>
      case 'LATE':
        return <Badge className="bg-yellow-100 text-yellow-800">{t("status.late")}</Badge>
      case 'HALF_DAY':
        return <Badge className="bg-orange-100 text-orange-800">{t("status.half_day")}</Badge>
      case 'SICK_LEAVE':
        return <Badge className="bg-blue-100 text-blue-800">{t("status.sick_leave")}</Badge>
      case 'VACATION':
        return <Badge className="bg-purple-100 text-purple-800">{t("status.vacation")}</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const getStatusBadge = () => {
    switch (currentStatus) {
      case "on_break":
        return <Badge className="bg-amber-100 text-amber-800">{t("status.on_break")}</Badge>
      case "checked_in":
        return <Badge className="bg-green-100 text-green-800">{t("status.checked_in")}</Badge>
      case "checked_out":
        return <Badge className="bg-gray-100 text-gray-800">{t("status.checked_out")}</Badge>
      case "not_checked_in":
      default:
        return <Badge className="bg-blue-100 text-blue-800">{t("status.not_checked_in")}</Badge>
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
    return <ListPageSkeleton statCount={4} rows={6} cols={5} />
  }

  if (todayError && !todayAttendance) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="text-red-500 text-lg">{t("history.failed_status")}</div>
          <p className="text-muted-foreground">{todayError.message || t("history.error_loading")}</p>
          <Button variant="outline" onClick={() => void refetchToday()}>
            {t("common.retry", { ns: "translation" })}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            {t("sidebar.my_attendance", { ns: "translation" })}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t("status_desc")}</p>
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
                  <h3 className="text-sm font-medium text-amber-800">{t("non_working_day")}</h3>
                  <p className="text-xs text-amber-600">
                    {t("non_working_day_desc")}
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
                {t("status_title")}
              </CardTitle>
              <CardDescription>
                {getCurrentDate()} • {getCurrentTime()}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{t("common.status", { ns: "translation" })}:</span>
                {getStatusBadge()}
              </div>
              
              {checkInTime && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{t("in_time")}:</span>
                  <span className="text-sm text-muted-foreground">
                    {new Date(checkInTime).toLocaleTimeString(undefined, {
                      hour: "numeric",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </span>
                </div>
              )}

              {checkOutTime && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{t("out_time")}:</span>
                  <span className="text-sm text-muted-foreground">
                    {new Date(checkOutTime).toLocaleTimeString(undefined, {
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
                      <p className="text-sm font-semibold text-amber-800">{t("late")}</p>
                      <p className="text-xs text-amber-700">
                        {lateMinutes && lateMinutes > 0
                          ? t("late_by", { count: lateMinutes })
                          : t("late")}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{t("common.total", { ns: "translation" })} {t("hours")}:</span>
                <span className="text-sm font-semibold text-emerald-600">{calculateTotalHours()}</span>
              </div>
            </CardContent>
          </Card>

          {/* Action Form */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg sm:text-xl">
                {currentStatus === "not_checked_in" ? t("check_in") : 
                 currentStatus === "checked_in" || currentStatus === "on_break" ? t("check_out") : 
                 t("attendance_complete")}
              </CardTitle>
              <CardDescription className="text-sm">
                {currentStatus === "not_checked_in" ? t("arrival_desc") :
                 currentStatus === "checked_in" || currentStatus === "on_break" ? t("departure_desc") :
                 t("completed_desc")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="location" className="text-sm font-medium">{t("location")}</Label>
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
                    {t("location_office")}
                  </Button>
                  <Button
                    type="button"
                    variant={location === "remote" ? "default" : "outline"}
                    onClick={() => {
                      if (attendanceRules && !attendanceRules.remoteWorkAllowed) {
                        toast.error(t("remote_not_allowed"))
                        return
                      }
                      setLocation("remote")
                    }}
                    disabled={currentStatus === "checked_out" || (attendanceRules && !attendanceRules.remoteWorkAllowed)}
                    className="flex-1"
                  >
                    {t("location_remote")} {attendanceRules && !attendanceRules.remoteWorkAllowed && `(${t("not_allowed")})`}
                  </Button>
                </div>
              </div>

              {/* Location Services */}
              {attendanceRules?.requireLocationCheckIn && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">{t("location_verification")}</Label>
                  <div className="space-y-2">
                    {location === "remote" ? (
                      <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                        <MapPin className="h-4 w-4 text-green-600" />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-green-800">{t("remote_work")}</p>
                          <p className="text-xs text-green-600">
                            {t("remote_verified")}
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
                                {isWithinRadius ? t("location_verified") : t("location_detected_outside")}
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
                                      {t("distance_from_office", { distance: formatDistance(radiusValidation.distance || 0) })}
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
                              {t("common.update", { ns: "translation" })}
                            </Button>
                          </div>
                        )
                      })()
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                          <MapPin className="h-4 w-4 text-amber-600" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-amber-800">{t("location_required")}</p>
                            <p className="text-xs text-amber-600">
                              {t("location_required_desc")}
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
                                {t("getting_location")}
                              </>
                            ) : (
                              <>
                                <MapPin className="mr-2 h-4 w-4" />
                                {t("get_my_location")}
                              </>
                            )}
                          </Button>
                          
                        </div>
                        
                        {locationError && (
                          <p className="text-sm text-red-600">{locationError}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {t("location_hint")}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="notes" className="text-sm font-medium">{t("common.notes", { ns: "translation" })} ({t("common.optional", { ns: "translation" })})</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t("notes_placeholder")}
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
                        {t("checking_in")}
                      </>
                    ) : attendanceRules?.requireLocationCheckIn && location === "office" && !userLocation ? (
                      <>
                        <MapPin className="mr-2 h-4 w-4" />
                        {t("get_location_first")}
                      </>
                    ) : (
                      <>
                        <LogIn className="mr-2 h-4 w-4" />
                        {t("check_in")}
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
                        {t("checking_out")}
                      </>
                    ) : (
                      <>
                        <LogOut className="mr-2 h-4 w-4" />
                        {t("check_out")}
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
                    {t("attendance_complete")}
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
              <CardTitle>{t("quick_actions")}</CardTitle>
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
                    toast.error(t("check_in_first_error"))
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
                  ? (endBreakMutation.isPending ? t("ending_break") : t("end_break"))
                  : (startBreakMutation.isPending ? t("starting_break") : t("start_break"))}
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start"
                onClick={() => {
                  setShowHistory(true)
                  toast.info(t("loading_history"))
                }}
              >
                <History className="mr-2 h-4 w-4" />
                {t("view_history")}
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={handleGetLocation}
                disabled={isGettingLocation}
              >
                <MapPin className="mr-2 h-4 w-4" />
                {isGettingLocation ? t("updating_location") : t("update_location")}
              </Button>
            </CardContent>
          </Card>

          {/* Today's Summary */}
          <Card>
            <CardHeader>
              <CardTitle>{t("today_summary")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t("common.status", { ns: "translation" })}</span>
                {getStatusBadge()}
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t("check_in")}</span>
                <span className="text-sm font-medium">
                  {checkInTime 
                    ? new Date(checkInTime).toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                        hour12: true,
                      })
                    : t("not_checked_in")
                  }
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t("check_out")}</span>
                <span className="text-sm font-medium">
                  {checkOutTime 
                    ? new Date(checkOutTime).toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                        hour12: true,
                      })
                    : (currentStatus === "checked_in" || currentStatus === "on_break") ? t("still_working") : t("not_checked_out")
                  }
                </span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{t("total_hours")}</span>
                <span className="text-sm font-semibold text-emerald-600">{calculateTotalHours()}</span>
              </div>
            </CardContent>
          </Card>

          {/* Attendance Rules */}
          <Card>
            <CardHeader>
              <CardTitle>{t("attendance_rules")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              {rulesLoading ? (
                <div className="text-center py-4">
                  <RefreshCw className="h-4 w-4 animate-spin mx-auto mb-2" />
                  <p>{t("loading_rules")}</p>
                </div>
              ) : rulesError ? (
                <div className="text-center py-4">
                  <p className="text-red-500 text-sm">{t("failed_load_rules")}</p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => void refetchRules()}
                    className="mt-2"
                  >
                    {t("common.retry", { ns: "translation" })}
                  </Button>
                </div>
              ) : attendanceRules ? (
                <>
                  <div className="flex items-center justify-between">
                    <span>{t("working_hours")}:</span>
                    <span>{attendanceRules.standardCheckInTime} - {attendanceRules.standardCheckOutTime}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t("late_threshold")}:</span>
                    <span>{attendanceRules.lateThreshold} {t("common.minutes", { ns: "translation" })}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t("half_day_threshold")}:</span>
                    <span>{attendanceRules.halfDayThreshold} {t("common.hours", { ns: "translation" })}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t("break_duration")}:</span>
                    <span>{attendanceRules.breakDurationMinutes} {t("common.minutes", { ns: "translation" })}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t("grace_period")}:</span>
                    <span>{attendanceRules.gracePeriodMinutes} {t("common.minutes", { ns: "translation" })}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t("overtime_rate")}:</span>
                    <span>{attendanceRules.overtimeMultiplier}x</span>
                  </div>
                  {attendanceRules.weekendWorking && (
                    <div className="flex items-center justify-between text-green-600">
                      <span>{t("weekend_working")}:</span>
                      <span>{t("common.allowed", { ns: "translation" })}</span>
                    </div>
                  )}
                  {attendanceRules.holidayWorking && (
                    <div className="flex items-center justify-between text-green-600">
                      <span>{t("holiday_working")}:</span>
                      <span>{t("common.allowed", { ns: "translation" })}</span>
                    </div>
                  )}
                  {attendanceRules.flexibleTimings && (
                    <div className="flex items-center justify-between text-green-600">
                      <span>{t("flexible_timings")}:</span>
                      <span>{t("common.allowed", { ns: "translation" })}</span>
                    </div>
                  )}
                  {attendanceRules.remoteWorkAllowed && (
                    <div className="flex items-center justify-between text-green-600">
                      <span>{t("remote_work")}:</span>
                      <span>{t("common.allowed", { ns: "translation" })}</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-4">
                  <p>{t("no_rules")}</p>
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
              {t("history.title")}
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 overflow-hidden flex flex-col space-y-4">
            {/* Date Filters */}
            <div className="flex flex-col sm:flex-row gap-4 p-4 bg-gray-50 rounded-lg">
              <div className="flex-1 space-y-2">
                <Label htmlFor="dateFrom">{t("history.from_date")}</Label>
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
                <Label htmlFor="dateTo">{t("history.to_date")}</Label>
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
                <Label>{t("history.quick_filters")}</Label>
                <Select onValueChange={handleQuickDateFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("history.select_period")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="week">{t("history.last_week")}</SelectItem>
                    <SelectItem value="month">{t("history.last_month")}</SelectItem>
                    <SelectItem value="quarter">{t("history.last_3_months")}</SelectItem>
                    <SelectItem value="year">{t("history.last_year")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* History Content */}
            <div className="flex-1 overflow-auto">
              {historyLoading && accumulatedHistory.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin mr-2" />
                  <span>{t("history.loading_history")}</span>
                </div>
              ) : historyError && accumulatedHistory.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <div className="text-red-500 text-lg mb-2">{t("history.failed_load")}</div>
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
                              <span className="font-medium">{t("history.check_in_label")}</span>{' '}
                              {record.checkIn 
                                ? new Date(record.checkIn).toLocaleTimeString('en-US', {
                                    hour: 'numeric',
                                    minute: '2-digit',
                                    hour12: true,
                                  })
                                : t("not_recorded")
                              }
                            </div>
                            <div>
                              <span className="font-medium">{t("history.check_out_label")}</span>{' '}
                              {record.checkOut 
                                ? new Date(record.checkOut).toLocaleTimeString('en-US', {
                                    hour: 'numeric',
                                    minute: '2-digit',
                                    hour12: true,
                                  })
                                : t("not_recorded")
                              }
                            </div>
                            <div>
                              <span className="font-medium">{t("history.total_hours_label")}</span>{' '}
                              {record.checkIn && record.checkOut 
                                ? calculateTotalHoursWithTimes(record.checkIn, record.checkOut)
                                : t("history.na")
                              }
                            </div>
                            <div>
                              <span className="font-medium">{t("history.location_label")}</span>{' '}
                              {record.checkInLocation || t("history.not_specified")}
                            </div>
                          </div>
                          
                          {record.notes && (
                            <div className="mt-2 text-sm">
                              <span className="font-medium">{t("history.notes_label")}</span>{' '}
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
                          toast.info(t("history.load_more"))
                        }}
                        disabled={historyLoading}
                      >
                        {historyLoading ? (
                          <>
                            <RefreshCw className="h-4 w-4 animate-spin mr-2" />
                            {t("history.loading")}
                          </>
                        ) : (
                          t("history.load_more_btn")
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <div className="text-lg font-medium mb-2">{t("history.no_records")}</div>
                    <p className="text-muted-foreground">
                      {t("history.no_records_range")}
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
