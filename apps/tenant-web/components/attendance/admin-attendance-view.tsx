"use client"

import { useState } from "react"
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
  Eye,
  Edit,
  Trash2,
  Settings,
  Shield,
  UserCheck,
  UserX,
  TrendingUp,
  TrendingDown
} from "lucide-react"
import { useAttendanceRecords, useAttendanceStats, useDeleteAttendanceRecord } from "@/lib/hooks/use-attendance"
import { toast } from "sonner"
import Link from "next/link"

interface AdminAttendanceViewProps {
  className?: string
}

/** YYYY-MM-DD in local timezone (avoid UTC skew from toISOString). */
function formatLocalYMD(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function AdminAttendanceView({ className }: AdminAttendanceViewProps) {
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
    error: recordsError
  } = useAttendanceRecords({
    page: 1,
    limit: 100,
    status: statusFilter !== "all" ? statusFilter : undefined,
    ...getDateRangeParams(dateRange)
  })
  
  const { 
    data: attendanceStats, 
    isLoading: statsLoading,
    error: statsError 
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
      const dept = r.user?.department?.name || 'No Department'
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
    if (!value) return "Not recorded"
    return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PRESENT":
        return <Badge className="bg-green-100 text-green-800">Present</Badge>
      case "LATE":
        return <Badge className="bg-yellow-100 text-yellow-800">Late</Badge>
      case "ABSENT":
        return <Badge className="bg-red-100 text-red-800">Absent</Badge>
      case "HALF_DAY":
        return <Badge className="bg-blue-100 text-blue-800">Half Day</Badge>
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
      toast.error("No attendance records to export")
      return
    }
    const headers = ["Employee", "Email", "Department", "Date", "Check In", "Check Out", "Status"]
    const rows = filteredRecords.map((record: any) => [
      `${record.user?.firstName || ""} ${record.user?.lastName || ""}`.trim(),
      record.user?.email || "",
      record.user?.department?.name || "No Department",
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
    link.download = `attendance-${new Date().toISOString().split("T")[0]}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success("Attendance records exported")
  }

  const handleDeleteRecord = (recordId: string) => {
    if (!confirm("Delete this attendance record? This cannot be undone.")) return
    deleteRecord.mutate(recordId)
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Admin Attendance Management</h1>
            <p className="text-sm sm:text-base text-muted-foreground">Comprehensive attendance management and analytics</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href="/attendance-rules">
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Link>
            </Button>
            <Button onClick={handleExport}>
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="overflow-x-auto pb-1">
          <TabsList className="grid grid-cols-5 min-w-[480px] w-full">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="records">All Records</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="approvals">Approvals</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>
        </div>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {statsLoading ? (
              <div className="col-span-full text-center py-8">
                <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                <p className="text-muted-foreground">Loading statistics...</p>
              </div>
            ) : statsError ? (
              <div className="col-span-full text-center py-8">
                <p className="text-red-500">Failed to load statistics</p>
                <Button variant="outline" size="sm" onClick={() => window.location.reload()} className="mt-2">
                  Retry
                </Button>
              </div>
            ) : attendanceStats ? (
              <>
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceStats.totalEmployees || 0}</div>
                    <p className="text-xs text-muted-foreground">Active employees</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Present Today</CardTitle>
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceStats.presentToday || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {attendanceStats.totalEmployees ?
                        `${Math.round((attendanceStats.presentToday / attendanceStats.totalEmployees) * 100)}% attendance rate` :
                        'No data'
                      }
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Late Today</CardTitle>
                    <AlertTriangle className="h-4 w-4 text-yellow-600" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceStats.lateToday || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {attendanceStats.totalEmployees ?
                        `${Math.round((attendanceStats.lateToday / attendanceStats.totalEmployees) * 100)}% late rate` :
                        'No data'
                      }
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Absent Today</CardTitle>
                    <XCircle className="h-4 w-4 text-red-600" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceStats.absentToday || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {attendanceStats.totalEmployees ?
                        `${Math.round((attendanceStats.absentToday / attendanceStats.totalEmployees) * 100)}% absence rate` :
                        'No data'
                      }
                    </p>
                  </CardContent>
                </Card>
              </>
            ) : (
              <div className="col-span-full text-center py-8">
                <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">No statistics available</p>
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
                    Today&apos;s Check-In Status
                  </CardTitle>
                  <CardDescription>Employee attendance for {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</CardDescription>
                </CardHeader>
                <CardContent>
                  {recordsLoading ? (
                    <div className="text-center py-8">
                      <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                      <p className="text-muted-foreground">Loading...</p>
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
                                {record.user?.department?.name || 'No Department'}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right text-xs text-muted-foreground">
                              <div>In: {formatTime(record.checkIn)}</div>
                              {record.checkOut && <div>Out: {formatTime(record.checkOut)}</div>}
                            </div>
                            {getStatusBadge(record.status)}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <UserX className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-50" />
                      <p className="text-muted-foreground text-sm">No check-ins recorded for today yet</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })()}

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest attendance records across all employees (past 7 days)</CardDescription>
            </CardHeader>
            <CardContent>
              {recordsLoading ? (
                <div className="text-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                  <p className="text-muted-foreground">Loading records...</p>
                </div>
              ) : recordsError ? (
                <div className="text-center py-8">
                  <p className="text-red-500">Failed to load records</p>
                  <Button variant="outline" size="sm" onClick={() => window.location.reload()} className="mt-2">
                    Retry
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
                              {record.user?.email} • {record.user?.department?.name || 'No Department'}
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
                            In: {formatTime(record.checkIn)} | Out: {formatTime(record.checkOut)}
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
                  <p className="text-muted-foreground">No attendance records found</p>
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
              <CardTitle>Advanced Filters</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Search</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search employees..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Status</label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="All statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="PRESENT">Present</SelectItem>
                      <SelectItem value="LATE">Late</SelectItem>
                      <SelectItem value="ABSENT">Absent</SelectItem>
                      <SelectItem value="HALF_DAY">Half Day</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Department</label>
                  <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="All departments" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments</SelectItem>
                      {uniqueDepartments.map((dept) => (
                        <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Date Range</label>
                  <Select value={dateRange} onValueChange={setDateRange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select range" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="today">Today</SelectItem>
                      <SelectItem value="week">This Week</SelectItem>
                      <SelectItem value="month">This Month</SelectItem>
                      <SelectItem value="quarter">This Quarter</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Records Table */}
          <Card>
            <CardHeader>
              <CardTitle>All Attendance Records</CardTitle>
              <CardDescription>
                Showing {filteredRecords.length} records
              </CardDescription>
            </CardHeader>
            <CardContent>
              {recordsLoading ? (
                <div className="text-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                  <p className="text-muted-foreground">Loading records...</p>
                </div>
              ) : recordsError ? (
                <div className="text-center py-8">
                  <p className="text-red-500">Failed to load records</p>
                  <Button variant="outline" size="sm" onClick={() => window.location.reload()} className="mt-2">
                    Retry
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
                              {record.user?.email} • {record.user?.department?.name || 'No Department'}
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
                            In: {formatTime(record.checkIn)} | Out: {formatTime(record.checkOut)}
                          </div>
                        </div>
                        {getStatusBadge(record.status)}
                        <div className="flex space-x-1">
                          <Button variant="ghost" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteRecord(record.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No attendance records found</p>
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
              <p className="text-muted-foreground">Loading analytics...</p>
            </div>
          ) : (
            <>
              {/* Status Breakdown */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold">{analyticsStats.total}</div>
                    <p className="text-xs text-muted-foreground">Total Records</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold text-green-600">{analyticsStats.present}</div>
                    <p className="text-xs text-muted-foreground">Present</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold text-yellow-600">{analyticsStats.late}</div>
                    <p className="text-xs text-muted-foreground">Late</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold text-red-600">{analyticsStats.absent}</div>
                    <p className="text-xs text-muted-foreground">Absent</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="text-2xl font-bold">{analyticsStats.attendanceRate}%</div>
                    <p className="text-xs text-muted-foreground">Attendance Rate</p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Department Breakdown */}
                <Card>
                  <CardHeader>
                    <CardTitle>Department Performance</CardTitle>
                    <CardDescription>Attendance rate by department</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {deptBreakdown.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">No records in selected range</p>
                    ) : (
                      <div className="space-y-3">
                        {deptBreakdown.map((dept) => (
                          <div key={dept.name} className="space-y-1">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium truncate">{dept.name}</span>
                              <span className="text-muted-foreground ml-2">{dept.rate}% ({dept.total} records)</span>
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
                      Top Performers
                    </CardTitle>
                    <CardDescription>Best attendance rates (min 3 records)</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {topPerformers.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">No data in selected range</p>
                    ) : (
                      <div className="space-y-2">
                        {topPerformers.map((emp, i) => (
                          <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-green-50 dark:bg-green-950/20">
                            <span className="text-sm font-medium">{emp.name || 'Unknown'}</span>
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
                      Attendance Issues
                    </CardTitle>
                    <CardDescription>Employees below 75% rate (min 3 records)</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {attendanceIssues.length === 0 ? (
                      <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                        <UserCheck className="h-4 w-4 text-green-600" />
                        <p className="text-sm text-green-700 dark:text-green-400">No attendance issues found</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {attendanceIssues.map((emp, i) => (
                          <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-red-50 dark:bg-red-950/20">
                            <span className="text-sm font-medium">{emp.name || 'Unknown'}</span>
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
          <Card>
            <CardHeader>
              <CardTitle>Pending Approvals</CardTitle>
              <CardDescription>Attendance records requiring approval</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">Approval system will be implemented soon</p>
                <p className="text-sm text-muted-foreground mt-2">
                  You'll be able to approve/reject attendance records that require admin approval
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Reports Tab */}
        <TabsContent value="reports" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Generate Reports</CardTitle>
              <CardDescription>Export attendance data for the selected date range and filters</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/50 rounded-lg">
                <div className="text-center">
                  <div className="text-2xl font-bold">{filteredRecords.length}</div>
                  <p className="text-xs text-muted-foreground">Records selected</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {filteredRecords.filter((r: any) => r.status === 'PRESENT').length}
                  </div>
                  <p className="text-xs text-muted-foreground">Present</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {filteredRecords.filter((r: any) => r.status === 'LATE').length}
                  </div>
                  <p className="text-xs text-muted-foreground">Late</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">
                    {filteredRecords.filter((r: any) => r.status === 'ABSENT').length}
                  </div>
                  <p className="text-xs text-muted-foreground">Absent</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                The exported file will include all records matching your current filters (date range, status, department, and search).
              </p>
              <Button onClick={handleExport} disabled={filteredRecords.length === 0}>
                <Download className="h-4 w-4 mr-2" />
                Export {filteredRecords.length} Records as CSV
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
