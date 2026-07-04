"use client"

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  Clock, 
  Users, 
  Calendar, 
  BarChart3, 
  Search, 
  Filter, 
  Download, 
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Trash2,
  Settings,
  UserCheck,
  UserX,
  TrendingUp,
  TrendingDown
} from "lucide-react"
import { useAttendanceRecords, useAttendanceStats, useDeleteAttendanceRecord } from "@/lib/hooks/use-attendance"
import { AttendanceApprovalsPanel } from "@/components/attendance/attendance-approvals-panel"
import { AttendanceQuickLinks } from "@/components/attendance/attendance-quick-links"
import { AttendanceRecordActions } from "@/components/attendance/attendance-record-actions"
import { useHasPermission } from "@/components/auth/permission-guard"
import { formatLocalYMD } from "@/lib/attendance-ui"
import { toast } from "sonner"
import Link from "next/link"

interface AdminAttendanceViewProps {
  className?: string
}

export function AdminAttendanceView({ className }: AdminAttendanceViewProps) {
  const { t } = useTranslation("attendance")
  const hasPermission = useHasPermission()
  const [activeTab, setActiveTab] = useState("overview")
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [departmentFilter, setDepartmentFilter] = useState("all")
  const [dateRange, setDateRange] = useState("week")

  const deleteRecord = useDeleteAttendanceRecord()

  const getDateRangeParams = (range: string) => {
    const today = new Date()
    const todayStr = formatLocalYMD(today)
    switch (range) {
      case "today":
        return { dateFrom: todayStr, dateTo: todayStr }
      case "week": {
        const start = new Date(today)
        start.setDate(start.getDate() - 7)
        return { dateFrom: formatLocalYMD(start), dateTo: todayStr }
      }
      case "month":
        return { dateFrom: formatLocalYMD(new Date(today.getFullYear(), today.getMonth(), 1)), dateTo: todayStr }
      case "quarter":
        return {
          dateFrom: formatLocalYMD(new Date(today.getFullYear(), Math.floor(today.getMonth() / 3) * 3, 1)),
          dateTo: todayStr,
        }
      default:
        return {}
    }
  }

  // React Query hooks
  const {
    data: attendanceRecords,
    isLoading: recordsLoading,
    error: recordsError,
    refetch: refetchRecords,
  } = useAttendanceRecords({
    page: 1,
    limit: 100,
    status: statusFilter !== "all" ? statusFilter : undefined,
    ...getDateRangeParams(dateRange)
  })
  
  const { 
    data: attendanceStats, 
    isLoading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useAttendanceStats()

  // Extract unique department names from loaded records (dynamic)
  const uniqueDepartments = Array.from(
    new Set(attendanceRecords?.map((r: any) => r.user?.department?.name).filter(Boolean) || [])
  ).sort() as string[]

  const filteredRecords = attendanceRecords?.filter((record: any) => {
    const matchesSearch = !searchTerm ||
      record.user?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.user?.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.user?.email?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesDept = departmentFilter === "all" ||
      record.user?.department?.name === departmentFilter
    return matchesSearch && matchesDept
  }) || []

  // Computed analytics from all loaded records
  const allRecords = attendanceRecords || []
  const analyticsStats = {
    total: allRecords.length,
    present: allRecords.filter((r: any) => r.status === 'PRESENT').length,
    late: allRecords.filter((r: any) => r.status === 'LATE').length,
    absent: allRecords.filter((r: any) => r.status === 'ABSENT').length,
    halfDay: allRecords.filter((r: any) => r.status === 'HALF_DAY').length,
    attendanceRate: allRecords.length > 0
      ? Math.round(((allRecords.filter((r: any) => r.status === 'PRESENT').length + allRecords.filter((r: any) => r.status === 'LATE').length) / allRecords.length) * 100)
      : 0,
  }

  const deptBreakdown = (() => {
    const map = new Map<string, { present: number; late: number; absent: number; total: number }>()
    allRecords.forEach((r: any) => {
      const dept = r.user?.department?.name || t("no_department")
      if (!map.has(dept)) map.set(dept, { present: 0, late: 0, absent: 0, total: 0 })
      const e = map.get(dept)!
      e.total++
      if (r.status === 'PRESENT') e.present++
      else if (r.status === 'LATE') e.late++
      else if (r.status === 'ABSENT') e.absent++
    })
    return Array.from(map.entries()).map(([name, s]) => ({
      name, ...s,
      rate: s.total > 0 ? Math.round(((s.present + s.late) / s.total) * 100) : 0,
    })).sort((a, b) => b.total - a.total)
  })()

  const employeeAttendance = (() => {
    const map = new Map<string, { name: string; present: number; total: number }>()
    allRecords.forEach((r: any) => {
      const id = r.userId
      if (!map.has(id)) map.set(id, { name: `${r.user?.firstName || ''} ${r.user?.lastName || ''}`.trim(), present: 0, total: 0 })
      const e = map.get(id)!
      e.total++
      if (r.status === 'PRESENT') e.present++
    })
    return Array.from(map.values()).map(e => ({ ...e, rate: e.total > 0 ? Math.round((e.present / e.total) * 100) : 0 }))
  })()
  const topPerformers = [...employeeAttendance].sort((a, b) => b.rate - a.rate).slice(0, 5)
  const attendanceIssues = employeeAttendance.filter(e => e.total >= 3 && e.rate < 75).sort((a, b) => a.rate - b.rate).slice(0, 5)

  const formatTime = (value?: string | null) => {
    if (!value) return t("not_recorded")
    return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PRESENT":
        return <Badge className="bg-green-100 text-green-800">{t("status.present")}</Badge>
      case "LATE":
        return <Badge className="bg-yellow-100 text-yellow-800">{t("status.late")}</Badge>
      case "ABSENT":
        return <Badge className="bg-red-100 text-red-800">{t("status.absent")}</Badge>
      case "HALF_DAY":
        return <Badge className="bg-blue-100 text-blue-800">{t("status.half_day")}</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "PRESENT":
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case "LATE":
        return <AlertTriangle className="h-4 w-4 text-yellow-600" />
      case "ABSENT":
        return <XCircle className="h-4 w-4 text-red-600" />
      case "HALF_DAY":
        return <Clock className="h-4 w-4 text-blue-600" />
      default:
        return <Clock className="h-4 w-4 text-gray-600" />
    }
  }

  const escapeCsvValue = (value: unknown) => {
    const text = value === null || value === undefined ? "" : String(value)
    return `"${text.replace(/"/g, '""')}"`
  }

  const handleExport = () => {
    if (filteredRecords.length === 0) {
      toast.error(t("export_error"))
      return
    }
    const headers = [t("csv_employee"), t("csv_email"), t("csv_department"), t("csv_date"), t("csv_check_in"), t("csv_check_out"), t("csv_status")]
    const rows = filteredRecords.map((record: any) => [
      `${record.user?.firstName || ""} ${record.user?.lastName || ""}`.trim(),
      record.user?.email || "",
      record.user?.department?.name || t("no_department"),
      record.date ? new Date(record.date).toLocaleDateString() : "",
      record.checkIn ? new Date(record.checkIn).toLocaleTimeString() : "",
      record.checkOut ? new Date(record.checkOut).toLocaleTimeString() : "",
      record.status || "",
    ])
    const csv = [headers, ...rows].map((row) => row.map(escapeCsvValue).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `attendance-${formatLocalYMD()}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success(t("export_success"))
  }

  const handleDeleteRecord = (recordId: string) => {
    if (!confirm(t("delete_confirm"))) return
    deleteRecord.mutate(recordId)
  }

  const handleRefresh = () => {
    void Promise.all([refetchRecords(), refetchStats()])
  }

  const handleRetryStats = () => {
    void refetchStats()
  }

  const handleRetryRecords = () => {
    void refetchRecords()
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            {t("admin_management")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t("admin_subtitle")}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <AttendanceQuickLinks />
          <div className="flex gap-2">
              <Button variant="outline" onClick={handleRefresh} disabled={recordsLoading || statsLoading}>
                <RefreshCw className={`h-4 w-4 mr-2 ${recordsLoading || statsLoading ? "animate-spin" : ""}`} />
                {t("refresh")}
              </Button>
              <Button variant="outline" asChild>
                <Link href="/settings?section=attendance-rules">
                  <Settings className="h-4 w-4 mr-2" />
                  {t("sidebar.settings", { ns: "translation" })}
                </Link>
              </Button>
              {hasPermission("attendance:view_all") && (
                <Button onClick={handleExport}>
                  <Download className="h-4 w-4 mr-2" />
                  {t("org_chart.export", { ns: "translation" })}
                </Button>
              )}
            </div>
          </div>
        </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="overflow-x-auto pb-1">
          <TabsList className="grid grid-cols-5 min-w-[480px] w-full">
            <TabsTrigger value="overview">{t("tabs.overview")}</TabsTrigger>
            <TabsTrigger value="records">{t("tabs.records")}</TabsTrigger>
            <TabsTrigger value="analytics">{t("tabs.analytics")}</TabsTrigger>
            <TabsTrigger value="approvals">{t("tabs.approvals")}</TabsTrigger>
            <TabsTrigger value="reports">{t("tabs.reports")}</TabsTrigger>
          </TabsList>
        </div>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {statsLoading ? (
              <div className="col-span-full text-center py-8">
                <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                <p className="text-muted-foreground">{t("loading_statistics")}</p>
              </div>
            ) : statsError ? (
              <div className="col-span-full text-center py-8">
                <p className="text-red-500">{t("failed_stats")}</p>
                <Button variant="outline" size="sm" onClick={handleRetryStats} className="mt-2">
                  {t("common.retry", { ns: "translation" })}
                </Button>
              </div>
            ) : attendanceStats ? (
              <>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">{t("stats.total_employees")}</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceStats.totalEmployees || 0}</div>
                    <p className="text-xs text-muted-foreground">{t("stats.active_employees")}</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">{t("stats.present_today")}</CardTitle>
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceStats.presentToday || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {attendanceStats.totalEmployees ?
                        t("stats.attendance_rate", { rate: Math.round((attendanceStats.presentToday / attendanceStats.totalEmployees) * 100) }) :
                        t("stats.no_data")
                      }
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">{t("stats.late_today")}</CardTitle>
                    <AlertTriangle className="h-4 w-4 text-yellow-600" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceStats.lateToday || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {attendanceStats.totalEmployees ?
                        t("stats.late_rate", { rate: Math.round((attendanceStats.lateToday / attendanceStats.totalEmployees) * 100) }) :
                        t("stats.no_data")
                      }
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">{t("stats.absent_today")}</CardTitle>
                    <XCircle className="h-4 w-4 text-red-600" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceStats.absentToday || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {attendanceStats.totalEmployees ?
                        t("stats.absence_rate", { rate: Math.round((attendanceStats.absentToday / attendanceStats.totalEmployees) * 100) }) :
                        t("stats.no_data")
                      }
                    </p>
                  </CardContent>
                </Card>
              </>
            ) : (
              <div className="col-span-full text-center py-8">
                <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">{t("no_statistics")}</p>
              </div>
            )}
          </div>

          {/* Today's Check-In Status */}
          {(() => {
            const todayStr = formatLocalYMD(new Date())
            const todayRecords = (attendanceRecords || []).filter((r: any) => {
              if (r?.date == null) return false
              const d = r.date instanceof Date ? r.date : new Date(r.date)
              return !Number.isNaN(d.getTime()) && formatLocalYMD(d) === todayStr
            })
            return (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserCheck className="h-5 w-5 text-green-600" />
                    {t("today_checkin_title")}
                  </CardTitle>
                  <CardDescription>{t("today_checkin_desc", { date: new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) })}</CardDescription>
                </CardHeader>
                <CardContent>
                  {recordsLoading ? (
                    <div className="text-center py-8">
                      <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                      <p className="text-muted-foreground">{t("common.loading", { ns: "translation" })}</p>
                    </div>
                  ) : todayRecords.length > 0 ? (
                    <div className="space-y-3">
                      {todayRecords.map((record: any) => (
                        <div key={record.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center gap-3">
                            {getStatusIcon(record.status)}
                            <div>
                              <div className="text-sm font-medium">
                                {record.user?.firstName} {record.user?.lastName}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {record.user?.department?.name || t("no_department")}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right text-xs text-muted-foreground">
                              <div>{t("in")}: {formatTime(record.checkIn)}</div>
                              {record.checkOut && <div>{t("out")}: {formatTime(record.checkOut)}</div>}
                            </div>
                            {getStatusBadge(record.status)}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <UserX className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
                      <p className="text-muted-foreground text-sm">{t("no_checkins_today")}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })()}

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>{t("recent_activity")}</CardTitle>
              <CardDescription>{t("recent_activity_all")}</CardDescription>
            </CardHeader>
            <CardContent>
              {recordsLoading ? (
                <div className="text-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                  <p className="text-muted-foreground">{t("loading_records")}</p>
                </div>
              ) : recordsError ? (
                <div className="text-center py-8">
                  <p className="text-red-500">{t("failed_records")}</p>
                  <Button variant="outline" size="sm" onClick={handleRetryRecords} className="mt-2">
                    {t("common.retry", { ns: "translation" })}
                  </Button>
                </div>
              ) : filteredRecords && filteredRecords.length > 0 ? (
                <div className="space-y-4">
                  {filteredRecords.slice(0, 10).map((record: any) => (
                    <div key={record.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-2">
                          {getStatusIcon(record.status)}
                          <div>
                            <div className="text-sm font-medium">
                              {record.user?.firstName} {record.user?.lastName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {record.user?.email} • {record.user?.department?.name || t("no_department")}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <div className="text-sm font-medium">
                            {new Date(record.date).toLocaleDateString()}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {t("in")}: {formatTime(record.checkIn)} | {t("out")}: {formatTime(record.checkOut)}
                          </div>
                        </div>
                        {getStatusBadge(record.status)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">{t("no_records")}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Records Tab */}
        <TabsContent value="records" className="space-y-6">
          {/* Filters */}
          <Card>
            <CardHeader>
              <CardTitle>{t("filters_advanced")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("filters.search")}</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={t("filters.search_placeholder")}
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("filters.status")}</label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("filters.all_statuses")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("filters.all_statuses")}</SelectItem>
                      <SelectItem value="PRESENT">{t("status.present")}</SelectItem>
                      <SelectItem value="LATE">{t("status.late")}</SelectItem>
                      <SelectItem value="ABSENT">{t("status.absent")}</SelectItem>
                      <SelectItem value="HALF_DAY">{t("status.half_day")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("filters.department")}</label>
                  <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("filters.all_departments")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("filters.all_departments")}</SelectItem>
                      {uniqueDepartments.map((dept) => (
                        <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t("filters.date_range")}</label>
                  <Select value={dateRange} onValueChange={setDateRange}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("select_range")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="today">{t("filters.today")}</SelectItem>
                      <SelectItem value="week">{t("filters.week")}</SelectItem>
                      <SelectItem value="month">{t("filters.month")}</SelectItem>
                      <SelectItem value="quarter">{t("filters.quarter")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Records Table */}
          <Card>
            <CardHeader>
              <CardTitle>{t("tabs.records")}</CardTitle>
              <CardDescription>
                {t("showing_records", { count: filteredRecords.length })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {recordsLoading ? (
                <div className="text-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                  <p className="text-muted-foreground">{t("loading_records")}</p>
                </div>
              ) : recordsError ? (
                <div className="text-center py-8">
                  <p className="text-red-500">{t("failed_records")}</p>
                  <Button variant="outline" size="sm" onClick={handleRetryRecords} className="mt-2">
                    {t("common.retry", { ns: "translation" })}
                  </Button>
                </div>
              ) : filteredRecords && filteredRecords.length > 0 ? (
                <div className="space-y-4">
                  {filteredRecords.map((record: any) => (
                    <div key={record.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50">
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-2">
                          {getStatusIcon(record.status)}
                          <div>
                            <div className="text-sm font-medium">
                              {record.user?.firstName} {record.user?.lastName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {record.user?.email} • {record.user?.department?.name || t("no_department")}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <div className="text-sm font-medium">
                            {new Date(record.date).toLocaleDateString()}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {t("in")}: {formatTime(record.checkIn)} | {t("out")}: {formatTime(record.checkOut)}
                          </div>
                        </div>
                        {getStatusBadge(record.status)}
                        <div className="flex space-x-1 items-center">
                          <AttendanceRecordActions record={record} canEdit={hasPermission("attendance:edit")} />
                          {hasPermission("attendance:delete") && (
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteRecord(record.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">{t("no_records")}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics" className="space-y-6">
          {recordsLoading ? (
            <div className="text-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
              <p className="text-muted-foreground">{t("loading_analytics")}</p>
            </div>
          ) : (
            <>
              {/* Status Breakdown */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold">{analyticsStats.total}</div>
                    <p className="text-xs text-muted-foreground">{t("stats.total_records")}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold text-green-600">{analyticsStats.present}</div>
                    <p className="text-xs text-muted-foreground">{t("stats.present")}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold text-yellow-600">{analyticsStats.late}</div>
                    <p className="text-xs text-muted-foreground">{t("stats.late")}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold text-red-600">{analyticsStats.absent}</div>
                    <p className="text-xs text-muted-foreground">{t("stats.absent")}</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold">{analyticsStats.attendanceRate}%</div>
                    <p className="text-xs text-muted-foreground">{t("stats.attendance_rate", { rate: analyticsStats.attendanceRate })}</p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Department Breakdown */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t("analytics_view.dept_performance")}</CardTitle>
                    <CardDescription>{t("analytics_view.dept_performance_desc")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {deptBreakdown.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">{t("analytics_view.no_records_range")}</p>
                    ) : (
                      <div className="space-y-3">
                        {deptBreakdown.map((dept) => (
                          <div key={dept.name} className="space-y-1">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium truncate">{dept.name}</span>
                              <span className="text-muted-foreground ml-2">{dept.rate}% ({t("records_count_label", { count: dept.total })})</span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-2">
                              <div className="bg-green-600 h-2 rounded-full" style={{ width: `${dept.rate}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Top Performers */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-green-600" />
                      {t("analytics_view.top_performers")}
                    </CardTitle>
                    <CardDescription>{t("analytics_view.top_performers_desc")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {topPerformers.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">{t("analytics_view.no_data_range")}</p>
                    ) : (
                      <div className="space-y-2">
                        {topPerformers.map((emp, i) => (
                          <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-green-50 dark:bg-green-950/20">
                            <span className="text-sm font-medium">{emp.name || t("unknown")}</span>
                            <span className="text-sm font-bold text-green-600">{emp.rate}%</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Attendance Issues */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingDown className="h-4 w-4 text-red-600" />
                      {t("analytics_view.attendance_issues")}
                    </CardTitle>
                    <CardDescription>{t("analytics_view.attendance_issues_desc")}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {attendanceIssues.length === 0 ? (
                      <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                        <UserCheck className="h-4 w-4 text-green-600" />
                        <p className="text-sm text-green-700 dark:text-green-400">{t("analytics_view.no_issues")}</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {attendanceIssues.map((emp, i) => (
                          <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-red-50 dark:bg-red-950/20">
                            <span className="text-sm font-medium">{emp.name || t("unknown")}</span>
                            <span className="text-sm font-bold text-red-600">{emp.rate}%</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>

        {/* Approvals Tab */}
        <TabsContent value="approvals" className="space-y-6">
          <AttendanceApprovalsPanel />
        </TabsContent>

        {/* Reports Tab */}
        <TabsContent value="reports" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("generate_reports")}</CardTitle>
              <CardDescription>{t("generate_reports_desc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/50 rounded-lg">
                <div className="text-center">
                  <div className="text-2xl font-bold">{filteredRecords.length}</div>
                  <p className="text-xs text-muted-foreground">{t("records_selected")}</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {filteredRecords.filter((r: any) => r.status === 'PRESENT').length}
                  </div>
                  <p className="text-xs text-muted-foreground">{t("stats.present")}</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {filteredRecords.filter((r: any) => r.status === 'LATE').length}
                  </div>
                  <p className="text-xs text-muted-foreground">{t("stats.late")}</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">
                    {filteredRecords.filter((r: any) => r.status === 'ABSENT').length}
                  </div>
                  <p className="text-xs text-muted-foreground">{t("stats.absent")}</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                {t("reports_hint")}
              </p>
              {hasPermission("attendance:view_all") && (
                <Button onClick={handleExport} disabled={filteredRecords.length === 0}>
                  <Download className="h-4 w-4 mr-2" />
                  {t("export_csv", { count: filteredRecords.length })}
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
