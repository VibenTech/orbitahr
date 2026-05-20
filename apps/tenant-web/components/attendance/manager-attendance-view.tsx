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
  UserCheck,
  UserX
} from "lucide-react"
import { useAttendanceRecords, useAttendanceStats } from "@/lib/hooks/use-attendance"
import { useUser } from "@/lib/stores/auth-store"
import { useTeamMembers } from "@/lib/hooks/use-employees"
import { toast } from "sonner"

interface ManagerAttendanceViewProps {
  className?: string
}

export function ManagerAttendanceView({ className }: ManagerAttendanceViewProps) {
  const user = useUser()
  const [activeTab, setActiveTab] = useState("overview")
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [dateRange, setDateRange] = useState("week")

  const getDateRangeParams = (range: string) => {
    const today = new Date()
    const todayStr = today.toISOString().split('T')[0]
    switch (range) {
      case 'today': return { dateFrom: todayStr, dateTo: todayStr }
      case 'week': return { dateFrom: new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], dateTo: todayStr }
      case 'month': return { dateFrom: new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0], dateTo: todayStr }
      case 'quarter': return { dateFrom: new Date(today.getFullYear(), Math.floor(today.getMonth() / 3) * 3, 1).toISOString().split('T')[0], dateTo: todayStr }
      default: return {}
    }
  }

  // React Query hooks
  const {
    data: attendanceRecords,
    isLoading: recordsLoading,
    error: recordsError,
    refetch: refetchRecords
  } = useAttendanceRecords({
    page: 1,
    limit: 50,
    status: statusFilter !== "all" ? statusFilter : undefined,
    ...getDateRangeParams(dateRange)
  })
  
  const { 
    data: attendanceStats, 
    isLoading: statsLoading,
    error: statsError 
  } = useAttendanceStats()

  // Fetch team members assigned to this manager
  const { data: teamMembers = [] } = useTeamMembers(user?.id || "")
  const teamMemberIds = new Set(teamMembers.map((m: any) => m.id))

  // Filter to only team members, then apply search
  const teamRecords = attendanceRecords?.filter((record: any) => {
    const isTeamMember = teamMemberIds.size === 0 || teamMemberIds.has(record.userId)
    const matchesSearch = !searchTerm ||
      record.user?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.user?.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.user?.email?.toLowerCase().includes(searchTerm.toLowerCase())
    return isTeamMember && matchesSearch
  }) || []

  // Compute analytics from team records
  const analyticsStats = {
    total: teamRecords.length,
    present: teamRecords.filter((r: any) => r.status === 'PRESENT').length,
    late: teamRecords.filter((r: any) => r.status === 'LATE').length,
    absent: teamRecords.filter((r: any) => r.status === 'ABSENT').length,
    attendanceRate: teamRecords.length > 0
      ? Math.round(((teamRecords.filter((r: any) => r.status === 'PRESENT').length + teamRecords.filter((r: any) => r.status === 'LATE').length) / teamRecords.length) * 100)
      : 0,
  }

  const memberAttendance = (() => {
    const map = new Map<string, { name: string; present: number; total: number }>()
    teamRecords.forEach((r: any) => {
      const id = r.userId
      if (!map.has(id)) map.set(id, { name: `${r.user?.firstName || ''} ${r.user?.lastName || ''}`.trim(), present: 0, total: 0 })
      const e = map.get(id)!
      e.total++
      if (r.status === 'PRESENT') e.present++
    })
    return Array.from(map.values()).map(e => ({ ...e, rate: e.total > 0 ? Math.round((e.present / e.total) * 100) : 0 })).sort((a, b) => b.rate - a.rate)
  })()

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
    if (teamRecords.length === 0) {
      toast.error("No team records to export")
      return
    }
    const headers = ["Employee", "Email", "Date", "Check In", "Check Out", "Status"]
    const rows = teamRecords.map((record: any) => [
      `${record.user?.firstName || ""} ${record.user?.lastName || ""}`.trim(),
      record.user?.email || "",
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
    link.download = `team-attendance-${new Date().toISOString().split("T")[0]}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success("Team attendance records exported")
  }

  const handleRefresh = () => {
    refetchRecords()
    toast.success("Team records refreshed")
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Team Attendance Management</h1>
            <p className="text-sm sm:text-base text-muted-foreground">Monitor and manage your team's attendance</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleRefresh} disabled={recordsLoading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${recordsLoading ? 'animate-spin' : ''}`} />
              Refresh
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
          <TabsList className="grid grid-cols-4 min-w-[360px] w-full">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="team">Team Records</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="approvals">Approvals</TabsTrigger>
          </TabsList>
        </div>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {statsLoading ? (
              <div className="col-span-full text-center py-8">
                <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                <p className="text-muted-foreground">Loading team statistics...</p>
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
                    <CardTitle className="text-sm font-medium">Team Members</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceStats.totalEmployees || 0}</div>
                    <p className="text-xs text-muted-foreground">In your department</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Present Today</CardTitle>
                    <CheckCircle className="h-4 w-4 text-green-600" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{attendanceStats.today?.present || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {attendanceStats.today?.total ? 
                        `${Math.round((attendanceStats.today.present / attendanceStats.today.total) * 100)}% team attendance` : 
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
                    <div className="text-2xl font-bold">{attendanceStats.today?.late || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {attendanceStats.today?.total ? 
                        `${Math.round((attendanceStats.today.late / attendanceStats.today.total) * 100)}% late rate` : 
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
                    <div className="text-2xl font-bold">{attendanceStats.today?.absent || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {attendanceStats.today?.total ? 
                        `${Math.round((attendanceStats.today.absent / attendanceStats.today.total) * 100)}% absence rate` : 
                        'No data'
                      }
                    </p>
                  </CardContent>
                </Card>
              </>
            ) : (
              <div className="col-span-full text-center py-8">
                <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">No team statistics available</p>
              </div>
            )}
          </div>

          {/* Team Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Team Activity</CardTitle>
              <CardDescription>Latest attendance records from your team</CardDescription>
            </CardHeader>
            <CardContent>
              {recordsLoading ? (
                <div className="text-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                  <p className="text-muted-foreground">Loading team records...</p>
                </div>
              ) : recordsError ? (
                <div className="text-center py-8">
                  <p className="text-red-500">Failed to load team records</p>
                  <Button variant="outline" size="sm" onClick={() => window.location.reload()} className="mt-2">
                    Retry
                  </Button>
                </div>
              ) : teamRecords && teamRecords.length > 0 ? (
                <div className="space-y-4">
                  {teamRecords.slice(0, 10).map((record: any) => (
                    <div key={record.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-2">
                          {getStatusIcon(record.status)}
                          <div>
                            <div className="text-sm font-medium">
                              {record.user?.firstName} {record.user?.lastName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {record.user?.email}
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
                            {record.checkIn && new Date(record.checkIn).toLocaleTimeString()}
                            {record.checkOut && ` - ${new Date(record.checkOut).toLocaleTimeString()}`}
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
                  <p className="text-muted-foreground">No team attendance records found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Team Records Tab */}
        <TabsContent value="team" className="space-y-6">
          {/* Filters */}
          <Card>
            <CardHeader>
              <CardTitle>Team Filters</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Search Team Members</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search team members..."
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

          {/* Team Records Table */}
          <Card>
            <CardHeader>
              <CardTitle>Team Attendance Records</CardTitle>
              <CardDescription>
                Showing {teamRecords.length} team records
              </CardDescription>
            </CardHeader>
            <CardContent>
              {recordsLoading ? (
                <div className="text-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                  <p className="text-muted-foreground">Loading team records...</p>
                </div>
              ) : recordsError ? (
                <div className="text-center py-8">
                  <p className="text-red-500">Failed to load team records</p>
                  <Button variant="outline" size="sm" onClick={() => window.location.reload()} className="mt-2">
                    Retry
                  </Button>
                </div>
              ) : teamRecords && teamRecords.length > 0 ? (
                <div className="space-y-4">
                  {teamRecords.map((record: any) => (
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
                            {record.checkIn && new Date(record.checkIn).toLocaleTimeString()}
                            {record.checkOut && ` - ${new Date(record.checkOut).toLocaleTimeString()}`}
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
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No team attendance records found</p>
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
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
                    <div className="text-2xl font-bold">{analyticsStats.attendanceRate}%</div>
                    <p className="text-xs text-muted-foreground">Attendance Rate</p>
                  </CardContent>
                </Card>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Individual Performance</CardTitle>
                  <CardDescription>Team member attendance rates for selected period</CardDescription>
                </CardHeader>
                <CardContent>
                  {memberAttendance.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">No team records in selected range</p>
                  ) : (
                    <div className="space-y-3">
                      {memberAttendance.map((emp, i) => (
                        <div key={i} className="space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium">{emp.name || 'Unknown'}</span>
                            <span className="text-muted-foreground">{emp.rate}% ({emp.total} records)</span>
                          </div>
                          <div className="w-full bg-muted rounded-full h-2">
                            <div
                              className={`h-2 rounded-full ${emp.rate >= 75 ? 'bg-green-600' : 'bg-red-500'}`}
                              style={{ width: `${emp.rate}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* Approvals Tab */}
        <TabsContent value="approvals" className="space-y-6">
          {recordsLoading ? (
            <div className="text-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
              <p className="text-muted-foreground">Loading records...</p>
            </div>
          ) : (() => {
            const absentRecords = teamRecords.filter((r: any) => r.status === "ABSENT")
            const lateRecords = teamRecords.filter((r: any) => r.status === "LATE")
            return (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="pt-4">
                      <div className="text-2xl font-bold text-red-600">{absentRecords.length}</div>
                      <p className="text-xs text-muted-foreground">Absences in selected range</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4">
                      <div className="text-2xl font-bold text-yellow-600">{lateRecords.length}</div>
                      <p className="text-xs text-muted-foreground">Late arrivals in selected range</p>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <XCircle className="h-4 w-4 text-red-600" />
                      Absences
                    </CardTitle>
                    <CardDescription>Team members who were absent in the selected period</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {absentRecords.length === 0 ? (
                      <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                        <UserCheck className="h-4 w-4 text-green-600" />
                        <p className="text-sm text-green-700 dark:text-green-400">No absences in selected range</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {absentRecords.map((record: any) => (
                          <div key={record.id} className="flex items-center justify-between p-3 border rounded-lg">
                            <div>
                              <div className="text-sm font-medium">
                                {record.user?.firstName} {record.user?.lastName}
                              </div>
                              <div className="text-xs text-muted-foreground">{record.user?.email}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm">{new Date(record.date).toLocaleDateString()}</div>
                              <Badge className="bg-red-100 text-red-800 text-xs">Absent</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-yellow-600" />
                      Late Arrivals
                    </CardTitle>
                    <CardDescription>Team members who arrived late in the selected period</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {lateRecords.length === 0 ? (
                      <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                        <UserCheck className="h-4 w-4 text-green-600" />
                        <p className="text-sm text-green-700 dark:text-green-400">No late arrivals in selected range</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {lateRecords.map((record: any) => (
                          <div key={record.id} className="flex items-center justify-between p-3 border rounded-lg">
                            <div>
                              <div className="text-sm font-medium">
                                {record.user?.firstName} {record.user?.lastName}
                              </div>
                              <div className="text-xs text-muted-foreground">{record.user?.email}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm">{new Date(record.date).toLocaleDateString()}</div>
                              <div className="text-xs text-muted-foreground">
                                In:{" "}
                                {record.checkIn
                                  ? new Date(record.checkIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                                  : "—"}
                              </div>
                              <Badge className="bg-yellow-100 text-yellow-800 text-xs">Late</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )
          })()}
        </TabsContent>
      </Tabs>
    </div>
  )
}
