"use client"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { 
  Clock, 
  MapPin, 
  Coffee, 
  LogOut, 
  LogIn, 
  ArrowLeft, 
  RefreshCw, 
  CheckCircle,
  Calendar,
  Zap,
  Globe,
  Monitor,
  ShieldAlert,
  ArrowUpRight,
  Info
} from "lucide-react"
import { useTodayAttendance, useCheckIn, useCheckOut, useAttendanceRules, useStartBreak, useEndBreak } from "@/lib/hooks/use-attendance"
import { toast } from "sonner"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { useTranslation } from "react-i18next"

/**
 * Calculates the distance between two geographical coordinates using the Haversine formula.
 */
function getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3 // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180
  const φ2 = (lat2 * Math.PI) / 180
  const Δφ = ((lat2 - lat1) * Math.PI) / 180
  const Δλ = ((lon2 - lon1) * Math.PI) / 180

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return R * c // Distance in meters
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)}m`
  return `${(meters / 1000).toFixed(2)}km`
}

export default function CheckInPage() {
  const { t } = useTranslation()
  const [currentTime, setCurrentTime] = useState(new Date())
  const [location, setLocation] = useState<"office" | "remote">("office")
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [isGettingLocation, setIsGettingLocation] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)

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

  // Working day validation
  const todayDayId = new Date().getDay() // 0=Sun, 1=Mon, ..., 6=Sat
  const isWorkingDay = attendanceRules?.workingDays?.includes(todayDayId) ?? true
  const canCheckInToday = isWorkingDay || attendanceRules?.weekendWorking

  // Get current status from today's attendance
  const currentStatus = todayAttendance?.status || "not_checked_in"
  const attendance = todayAttendance?.attendance

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Auto-get location if rule requires it
  useEffect(() => {
    if (attendanceRules?.requireLocationCheckIn && location === "office" && !userLocation && !isGettingLocation) {
      handleGetLocation()
    }
  }, [attendanceRules, location])

  const handleGetLocation = () => {
    setIsGettingLocation(true)
    setLocationError(null)

    if (!navigator.geolocation) {
      const msg = "Geolocation is not supported by your browser"
      setLocationError(msg)
      toast.error(msg)
      setIsGettingLocation(false)
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
        setIsGettingLocation(false)
        toast.success(t('attendance.location_obtained'))
      },
      (error) => {
        let msg = t('attendance.failed_location')
        switch (error.code) {
          case error.PERMISSION_DENIED:
            msg = "Location permission denied"
            break
          case error.POSITION_UNAVAILABLE:
            msg = "Location information is unavailable"
            break
          case error.TIMEOUT:
            msg = "Location request timed out"
            break
        }
        setLocationError(msg)
        toast.error(msg)
        setIsGettingLocation(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const validateLocation = () => {
    if (location === "remote") {
      if (!attendanceRules?.remoteWorkAllowed) {
        return { 
          isValid: false, 
          reason: t('attendance.remote_not_allowed') 
        }
      }
      return { isValid: true, reason: t('attendance.remote_verified') }
    }

    if (!attendanceRules?.requireLocationCheckIn) return { isValid: true, reason: "" }

    if (!userLocation) {
      return { 
        isValid: false, 
        reason: t('attendance.location_required') 
      }
    }

    if (!attendanceRules.officeLatitude || !attendanceRules.officeLongitude) {
      return { isValid: true, reason: t('attendance.no_coordinates_note') }
    }

    const distance = getDistance(
      userLocation.lat,
      userLocation.lng,
      attendanceRules.officeLatitude,
      attendanceRules.officeLongitude
    )

    const allowedRadius = attendanceRules.allowedCheckInRadius || 100
    if (distance > allowedRadius) {
      return {
        isValid: false,
        distance,
        reason: t('attendance.location_too_far', { distance: formatDistance(distance) }) || `You are ${formatDistance(distance)} from the office. Max allowed: ${formatDistance(allowedRadius)}.`
      }
    }

    return { 
      isValid: true, 
      distance, 
      reason: t('attendance.location_verified') 
    }
  }

  const handleCheckIn = async () => {
    if (currentStatus === "checked_out") {
      toast.error(t('attendance.already_checked_out'))
      return
    }

    const locationValidationResult = validateLocation()
    if (!locationValidationResult.isValid) {
      toast.error(locationValidationResult.reason)
      return
    }

    try {
      await checkInMutation.mutateAsync({
        location,
        latitude: userLocation?.lat,
        longitude: userLocation?.lng,
      })
      // Success handled in hook
    } catch (err) {}
  }

  const handleCheckOut = async () => {
    if (currentStatus === "checked_out") {
       toast.error(t('attendance.already_checked_out_error'))
       return
    }
    
    try {
      await checkOutMutation.mutateAsync({
        location,
        latitude: userLocation?.lat,
        longitude: userLocation?.lng,
      })
    } catch (err) {}
  }

  const handleStartBreak = async () => {
    try {
      await startBreakMutation.mutateAsync()
    } catch (err) {}
  }

  const handleEndBreak = async () => {
    try {
      await endBreakMutation.mutateAsync()
    } catch (err) {}
  }

  return (
    <div className="container max-w-4xl py-10 space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <Link 
            href="/dashboard" 
            className="flex items-center text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t('common.back_to_dashboard')}
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">{t('attendance.clock_in_out')}</h1>
        </div>
        <div className="flex items-center gap-2">
           <Badge variant="outline" className="px-3 py-1 text-xs font-bold uppercase tracking-wider bg-muted/50">
             {format(currentTime, "EEEE, MMMM do")}
           </Badge>
           <Button variant="ghost" size="icon" onClick={() => refetchToday()} disabled={isLoading}>
             <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
           </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Main Status & Action Card */}
        <div className="lg:col-span-7 space-y-6">
          <Card className="overflow-hidden border-primary/10 shadow-xl">
            <CardHeader className="bg-primary/5 border-b border-primary/10">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{t('attendance.status')}</CardTitle>
                  <CardDescription>{t('attendance.status_desc')}</CardDescription>
                </div>
                <Badge 
                  className={cn(
                    "px-4 py-1.5 text-xs font-black uppercase tracking-widest shadow-sm transition-all duration-300",
                    currentStatus === "checked_in" && "bg-green-500 hover:bg-green-600 text-white scale-110",
                    currentStatus === "on_break" && "bg-yellow-500 hover:bg-yellow-600 text-white scale-110",
                    currentStatus === "checked_out" && "bg-blue-500 hover:bg-blue-600 text-white",
                    currentStatus === "not_checked_in" && "bg-slate-400 text-white"
                  )}
                >
                  {currentStatus === "checked_in" && t('status.checked_in')}
                  {currentStatus === "on_break" && t('status.on_break')}
                  {currentStatus === "checked_out" && t('status.checked_out')}
                  {currentStatus === "not_checked_in" && t('status.not_checked_in')}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-8">
              <div className="flex flex-col items-center justify-center space-y-8">
                {/* Visual Clock */}
                <div className="relative group">
                  <div className="absolute -inset-4 bg-primary/10 rounded-full blur-2xl group-hover:bg-primary/20 transition-all duration-500 opacity-50" />
                  <div className="relative flex flex-col items-center bg-card border-4 border-primary/20 rounded-full h-56 w-56 justify-center shadow-inner">
                    <span className="text-5xl font-black tracking-tighter text-foreground tabular-nums">
                      {format(currentTime, "HH:mm")}
                    </span>
                    <span className="text-sm font-bold text-muted-foreground uppercase tracking-widest mt-1">
                      {format(currentTime, "ss")}s
                    </span>
                  </div>
                </div>

                {/* Location Selection (only if not checked in) */}
                {currentStatus === "not_checked_in" && (
                  <Tabs value={location} onValueChange={(v) => setLocation(v as any)} className="w-full max-w-sm">
                    <TabsList className="grid w-full grid-cols-2 p-1 bg-muted/50 rounded-xl h-12">
                      <TabsTrigger value="office" className="rounded-lg font-bold text-xs uppercase tracking-tight data-[state=active]:shadow-md">
                        <MapPin className="mr-2 h-3.5 w-3.5" />
                        {t('attendance.office')}
                      </TabsTrigger>
                      <TabsTrigger value="remote" className="rounded-lg font-bold text-xs uppercase tracking-tight data-[state=active]:shadow-md">
                        <Monitor className="mr-2 h-3.5 w-3.5" />
                        {t('attendance.remote')}
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                )}

                {/* Location Verification Status (if office and rule enabled) */}
                {currentStatus === "not_checked_in" && location === "office" && attendanceRules?.requireLocationCheckIn && (
                  <div className="w-full max-w-sm">
                    {isGettingLocation ? (
                      <div className="flex items-center justify-center p-3 rounded-xl bg-muted/30 border border-dashed text-xs text-muted-foreground animate-pulse">
                        <RefreshCw className="mr-2 h-3.5 w-3.5 animate-spin" />
                        {t('attendance.getting_location')}
                      </div>
                    ) : userLocation ? (
                      <div className="flex items-center justify-between p-3 rounded-xl bg-green-500/10 border border-green-500/20 text-xs text-green-700 dark:text-green-400 font-medium">
                        <div className="flex items-center">
                          <CheckCircle className="mr-2 h-4 w-4" />
                          {t('attendance.location_verified')}
                        </div>
                        <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px] uppercase font-bold" onClick={handleGetLocation}>
                          {t('attendance.update_location')}
                        </Button>
                      </div>
                    ) : (
                      <Button 
                        variant="outline" 
                        className="w-full h-10 border-dashed hover:border-primary/50 text-xs font-bold uppercase tracking-tight"
                        onClick={handleGetLocation}
                      >
                        <MapPin className="mr-2 h-3.5 w-3.5" />
                        {t('attendance.get_office_location')}
                      </Button>
                    )}
                  </div>
                )}

                {/* Main Action Button */}
                <div className="w-full max-w-sm space-y-4">
                  {currentStatus === "not_checked_in" ? (
                    <div className="space-y-2">
                      <Button
                        size="lg"
                        className="w-full h-16 text-lg font-black uppercase tracking-widest shadow-lg shadow-primary/30 group relative overflow-hidden"
                        disabled={
                          checkInMutation.isPending || 
                          !canCheckInToday ||
                          (attendanceRules?.requireLocationCheckIn && location === "office" && !userLocation)
                        }
                        onClick={handleCheckIn}
                      >
                        <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                        {checkInMutation.isPending ? (
                          <>
                            <RefreshCw className="mr-2 h-6 w-6 animate-spin" />
                            {t('attendance.checking_in')}
                          </>
                        ) : !canCheckInToday ? (
                          <>
                            <Calendar className="mr-2 h-6 w-6" />
                            {t('attendance.non_working_day')}
                          </>
                        ) : (
                          <>
                            <LogIn className="mr-2 h-6 w-6 group-hover:scale-110 transition-transform" />
                            {t('attendance.clock_in')}
                          </>
                        )}
                      </Button>
                      {!canCheckInToday && (
                        <p className="text-[10px] text-center text-muted-foreground italic px-4 leading-relaxed">
                          {t('attendance.non_working_day_desc')}
                        </p>
                      )}
                    </div>
                  ) : currentStatus === "checked_in" || currentStatus === "on_break" ? (
                    <div className="grid grid-cols-2 gap-4">
                      {currentStatus === "on_break" ? (
                        <Button 
                          variant="default"
                          size="lg"
                          className="h-16 font-bold uppercase tracking-tight shadow-md"
                          onClick={handleEndBreak}
                          disabled={endBreakMutation.isPending}
                        >
                          {endBreakMutation.isPending ? (
                            <RefreshCw className="h-5 w-5 animate-spin" />
                          ) : (
                            <>
                              <Zap className="mr-2 h-5 w-5 text-yellow-300" />
                              {t('attendance.end_break')}
                            </>
                          )}
                        </Button>
                      ) : (
                        <Button 
                          variant="outline"
                          size="lg"
                          className="h-16 font-bold uppercase tracking-tight hover:bg-yellow-500/10 hover:border-yellow-500/50"
                          onClick={handleStartBreak}
                          disabled={startBreakMutation.isPending}
                        >
                          {startBreakMutation.isPending ? (
                            <RefreshCw className="h-5 w-5 animate-spin" />
                          ) : (
                            <>
                              <Coffee className="mr-2 h-5 w-5 text-yellow-600" />
                              {t('attendance.start_break')}
                            </>
                          )}
                        </Button>
                      )}

                      <Button 
                        variant="destructive"
                        size="lg"
                        className="h-16 font-bold uppercase tracking-tight shadow-lg shadow-destructive/20"
                        onClick={handleCheckOut}
                        disabled={checkOutMutation.isPending}
                      >
                        {checkOutMutation.isPending ? (
                          <RefreshCw className="h-5 w-5 animate-spin" />
                        ) : (
                          <>
                            <LogOut className="mr-2 h-5 w-5" />
                            {t('attendance.clock_out')}
                          </>
                        )}
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex flex-col items-center p-6 rounded-2xl bg-green-500/10 border border-green-500/20 text-center">
                        <CheckCircle className="h-12 w-12 text-green-500 mb-2" />
                        <h3 className="text-lg font-black uppercase text-green-700 dark:text-green-400">{t('attendance.status_complete')}</h3>
                        <p className="text-xs text-muted-foreground mt-1">
                          {t('attendance.status_complete_desc')}
                        </p>
                      </div>
                      <Button asChild variant="outline" className="w-full font-bold uppercase tracking-tight">
                        <Link href="/attendance">
                          {t('attendance.view_history')}
                        </Link>
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar Info Panels */}
        <div className="lg:col-span-5 space-y-6">
          {/* Today's Log Card */}
          <Card className="border-primary/5 shadow-lg">
            <CardHeader className="bg-muted/10 border-b">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                {t('attendance.today_log')}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-border">
                <div className="flex items-center justify-between p-4 bg-muted/5">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <LogIn className="h-4 w-4 text-primary" />
                    </div>
                    <span className="text-sm font-bold uppercase tracking-tight opacity-70">{t('attendance.in')}</span>
                  </div>
                  <span className="font-bold tabular-nums">
                    {attendance?.checkIn ? format(new Date(attendance.checkIn), "hh:mm a") : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-destructive/10 flex items-center justify-center">
                      <LogOut className="h-4 w-4 text-destructive" />
                    </div>
                    <span className="text-sm font-bold uppercase tracking-tight opacity-70">{t('attendance.out')}</span>
                  </div>
                  <span className="font-bold tabular-nums">
                    {attendance?.checkOut ? format(new Date(attendance.checkOut), "hh:mm a") : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between p-4 bg-primary/5">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center">
                      <Clock className="h-4 w-4 text-primary" />
                    </div>
                    <span className="text-sm font-bold uppercase tracking-tight">{t('attendance.total')}</span>
                  </div>
                  <span className="text-lg font-black text-primary tabular-nums">
                    {todayAttendance?.totalHours?.toFixed(2) || "0.00"} {t('attendance.hours')}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Active Rules Card */}
          <Card className="border-primary/5 shadow-md">
            <CardHeader className="bg-muted/10 border-b">
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-orange-500" />
                {t('attendance.rules_title')}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              {rulesLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ) : attendanceRules ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground font-medium uppercase">{t('settings.attendance.working_hours')}:</span>
                    <span className="font-bold">{attendanceRules.workingHoursStart} – {attendanceRules.workingHoursEnd}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground font-medium uppercase">{t('settings.attendance.late_threshold')}:</span>
                    <span className="font-bold">{attendanceRules.lateThresholdMinutes} {t('team.minutes')}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground font-medium uppercase">{t('settings.attendance.break_duration')}:</span>
                    <span className="font-bold">{attendanceRules.breakDurationMinutes} {t('team.minutes')}</span>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground font-medium uppercase">{t('settings.attendance.flexible_timings')}:</span>
                    <Badge variant={attendanceRules.flexibleTimings ? "default" : "outline"} className="text-[9px] font-black uppercase h-4">
                      {attendanceRules.flexibleTimings ? t('settings.attendance.allowed') : t('common.no')}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground font-medium uppercase">{t('settings.attendance.remote_work')}:</span>
                    <Badge variant={attendanceRules.remoteWorkAllowed ? "default" : "outline"} className="text-[9px] font-black uppercase h-4">
                      {attendanceRules.remoteWorkAllowed ? t('settings.attendance.allowed') : t('common.no')}
                    </Badge>
                  </div>
                  
                  <div className="pt-2">
                     <div className="flex items-center gap-2 p-2 rounded-lg bg-blue-500/5 border border-blue-500/10">
                        <Info className="h-3 w-3 text-blue-500" />
                        <p className="text-[10px] text-blue-700 dark:text-blue-400 font-medium">
                          {t('attendance.overtime_help', { hours: attendanceRules.overtimeThreshold || 8 })}
                        </p>
                     </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-xs text-muted-foreground italic">{t('attendance.no_rules_note')}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
