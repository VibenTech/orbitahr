"use client"

import { Badge } from "@/components/ui/badge"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useEmployeeDashboard, useMyTasks, useUpcomingHolidays } from "@/lib/hooks/use-dashboard"
import { useCheckIn, useCheckOut, useTodayAttendance } from "@/lib/hooks/use-attendance"
import { getRoleBadgeColor, getRoleDisplayName } from "@/lib/role-utils"
import { useUser } from "@/lib/stores/auth-store"
import { AlertCircle, Calendar, CheckCircle, Clock, FolderKanban, LogIn, LogOut, PartyPopper, RefreshCw, Target, TrendingUp } from "lucide-react"
import Link from "next/link"

export function EmployeeDashboard() {
  const user = useUser()
  const { data: dashboardData, isLoading: loading, error, refetch } = useEmployeeDashboard()
  const { data: myTasks = [], isLoading: tasksLoading } = useMyTasks()
  const { data: upcomingHolidays = [], isLoading: holidaysLoading } = useUpcomingHolidays(5)
  const { data: todayAttendance } = useTodayAttendance()
  const checkInMutation = useCheckIn()
  const checkOutMutation = useCheckOut()

  if (!user) return null

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-3">
            <BrandSpinner />
          </div>
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <AlertCircle className="h-8 w-8 text-destructive mx-auto" />
          <p className="text-destructive">{error.message || 'Failed to load dashboard data'}</p>
          <Button onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
        </div>
      </div>
    )
  }

  const stats = dashboardData?.stats || {}

  const getTaskStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED': return <Badge className="bg-green-100 text-green-800">Completed</Badge>
      case 'IN_PROGRESS': return <Badge className="bg-blue-100 text-blue-800">In Progress</Badge>
      case 'TODO': return <Badge className="bg-yellow-100 text-yellow-800">To Do</Badge>
      case 'REVIEW': return <Badge className="bg-purple-100 text-purple-800">In Review</Badge>
      case 'CANCELLED': return <Badge variant="secondary">Cancelled</Badge>
      default: return <Badge variant="secondary">{status}</Badge>
    }
  }

  const getTaskPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'HIGH':
      case 'URGENT': return <Badge variant="destructive">{priority.charAt(0) + priority.slice(1).toLowerCase()}</Badge>
      case 'MEDIUM': return <Badge className="bg-yellow-100 text-yellow-800">Medium</Badge>
      case 'LOW': return <Badge variant="secondary">Low</Badge>
      default: return <Badge variant="outline">{priority}</Badge>
    }
  }

  const getHolidayCountdown = (startDate: string) => {
    const start = new Date(startDate)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    start.setHours(0, 0, 0, 0)
    const diff = Math.round((start.getTime() - today.getTime()) / 86_400_000)
    if (diff === 0) return 'Today'
    if (diff === 1) return 'Tomorrow'
    if (diff > 1) return `In ${diff} days`
    return null
  }

  const formatHolidayMeta = (startDate: string, endDate?: string) => {
    const start = new Date(startDate)
    const dateStr = start.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
    if (endDate) {
      const end = new Date(endDate)
      end.setHours(0, 0, 0, 0)
      start.setHours(0, 0, 0, 0)
      const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
      if (days > 1) {
        const endStr = end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        return `${dateStr} – ${endStr} · ${days} days`
      }
    }
    return dateStr
  }

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })

  const getAttendanceStatusBadge = (status: string) => {
    switch (status) {
      case 'checked_in':  return <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">Checked In</Badge>
      case 'on_break':    return <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">On Break</Badge>
      case 'checked_out': return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">Checked Out</Badge>
      default:            return <Badge variant="secondary">Not Checked In</Badge>
    }
  }

  const currentStatus = todayAttendance?.status ?? 'not_checked_in'
  const attendance = todayAttendance?.attendance

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">My Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Welcome back, {user.firstName}! Here's your personal overview.
          </p>
        </div>
        <Badge variant="secondary" className={getRoleBadgeColor(user.role)}>
          {getRoleDisplayName(user.role)}
        </Badge>
      </div>

      {/* Today's Attendance */}
      <Card>
        <CardContent className="pt-5 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Clock className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Today's Attendance</p>
                <div className="flex flex-wrap items-center gap-2">
                  {getAttendanceStatusBadge(currentStatus)}
                  {attendance?.checkIn && (
                    <span className="text-sm text-muted-foreground">
                      In: <span className="font-medium text-foreground">{formatTime(attendance.checkIn)}</span>
                    </span>
                  )}
                  {attendance?.checkOut && (
                    <span className="text-sm text-muted-foreground">
                      Out: <span className="font-medium text-foreground">{formatTime(attendance.checkOut)}</span>
                    </span>
                  )}
                  {attendance?.totalHours && currentStatus === 'checked_out' && (
                    <span className="text-sm text-muted-foreground">
                      Total: <span className="font-medium text-foreground">{attendance.totalHours}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {currentStatus === 'not_checked_in' && (
                <Button
                  onClick={() => checkInMutation.mutate({})}
                  disabled={checkInMutation.isPending}
                  className="gap-2"
                >
                  <LogIn className="h-4 w-4" />
                  {checkInMutation.isPending ? 'Checking in…' : 'Check In'}
                </Button>
              )}
              {(currentStatus === 'checked_in' || currentStatus === 'on_break') && (
                <Button
                  variant="destructive"
                  onClick={() => checkOutMutation.mutate({})}
                  disabled={checkOutMutation.isPending}
                  className="gap-2"
                >
                  <LogOut className="h-4 w-4" />
                  {checkOutMutation.isPending ? 'Checking out…' : 'Check Out'}
                </Button>
              )}
              <Button variant="ghost" size="sm" asChild>
                <Link href="/attendance/check-in">
                  {currentStatus === 'checked_out' ? 'View Details' : 'Full View'}
                </Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Personal Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Hours This Week</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.hoursThisWeek ?? 0}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">Tracked this week</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.attendanceRate ?? 0}%</div>
            <p className="text-xs sm:text-sm text-muted-foreground">This month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.activeProjects ?? 0}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              <span className="text-blue-600">{stats.upcomingDeadlines ?? 0}</span> due this week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Leave Balance</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.leaveBalance ?? 0}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">days remaining</p>
          </CardContent>
        </Card>
      </div>

      {/* Tasks & Upcoming Holidays */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* My Tasks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              My Tasks
            </CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/projects">View all</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {tasksLoading ? (
              <div className="flex items-center justify-center py-8">
                <BrandSpinner />
              </div>
            ) : myTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No tasks assigned to you</p>
            ) : (
              <div className="space-y-4">
                {myTasks.slice(0, 5).map((task: any) => (
                  <div key={task.id} className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{task.title}</p>
                      <p className="text-sm text-muted-foreground truncate">{task.project?.name}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {getTaskStatusBadge(task.status)}
                      {getTaskPriorityBadge(task.priority)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Holidays */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PartyPopper className="h-5 w-5 text-primary" />
              Upcoming Holidays
            </CardTitle>
          </CardHeader>
          <CardContent>
            {holidaysLoading ? (
              <div className="flex items-center justify-center py-8">
                <BrandSpinner />
              </div>
            ) : upcomingHolidays.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No upcoming holidays</p>
            ) : (
              <div className="space-y-3">
                {upcomingHolidays.map((holiday: any) => {
                  const countdown = getHolidayCountdown(holiday.startDate)
                  const isToday = countdown === 'Today'
                  return (
                    <div key={holiday.id} className="flex items-center justify-between gap-3">
                      {/* Date chip */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex flex-col items-center justify-center w-11 h-11 rounded-lg bg-primary/10 text-primary shrink-0">
                          <span className="text-[10px] font-semibold uppercase leading-none tracking-wide">
                            {new Date(holiday.startDate).toLocaleString('en-US', { month: 'short' })}
                          </span>
                          <span className="text-lg font-bold leading-tight">
                            {new Date(holiday.startDate).getDate()}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm leading-snug truncate">{holiday.name}</p>
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            {formatHolidayMeta(holiday.startDate, holiday.endDate)}
                          </p>
                          {holiday.description && (
                            <p className="text-xs text-muted-foreground/70 truncate">{holiday.description}</p>
                          )}
                        </div>
                      </div>
                      {/* Countdown badge */}
                      {countdown && (
                        <Badge
                          variant={isToday ? 'default' : 'outline'}
                          className="shrink-0 text-xs"
                        >
                          {countdown}
                        </Badge>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Performance Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Performance Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">{stats.completedTasks ?? 0}</div>
              <p className="text-sm text-muted-foreground">Tasks Completed</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all"
                  style={{ width: `${Math.min(((stats.completedTasks ?? 0) / Math.max((stats.completedTasks ?? 0) + (stats.pendingTasks ?? 0), 1)) * 100, 100)}%` }}
                />
              </div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{stats.pendingTasks ?? 0}</div>
              <p className="text-sm text-muted-foreground">Pending Tasks</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div
                  className="bg-orange-600 h-2 rounded-full transition-all"
                  style={{ width: `${Math.min(((stats.pendingTasks ?? 0) / Math.max((stats.completedTasks ?? 0) + (stats.pendingTasks ?? 0), 1)) * 100, 100)}%` }}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
