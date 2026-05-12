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
  Trash2
} from "lucide-react"
import { useAttendanceRecords, useAttendanceStats } from "@/lib/hooks/use-attendance"
import { toast } from "sonner"

interface HRAttendanceViewProps {
  className?: string
}

export function HRAttendanceView({ className }: HRAttendanceViewProps) {
  const [activeTab, setActiveTab] = useState("overview")
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [departmentFilter, setDepartmentFilter] = useState("all")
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
    error: statsError,
    refetch: refetchStats
  } = useAttendanceStats()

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

  const filteredRecords = attendanceRecords?.filter((record: any) => {
    const matchesSearch = record.user?.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.user?.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.user?.email?.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  }) || []

  const formatTime = (value?: string | null) => {
    if (!value) return "Not recorded"
    return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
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

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvValue).join(","))
      .join("\n")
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

  const handleRefresh = async () => {
    await Promise.all([refetchRecords(), refetchStats()])
    toast.success("Records refreshed")
  }

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">HR Attendance Management</h1>
            <p className="text-sm sm:text-base text-muted-foreground">Manage and monitor employee attendance</p>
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
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="records">All Records</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>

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
                    <div className="text-2xl font-bold">{attendanceStats.today?.present || 0}</div>
                    <p className="text-xs text-muted-foreground">
                      {attendanceStats.today?.total ? 
                        `${Math.round((attendanceStats.today.present / attendanceStats.today.total) * 100)}% attendance rate` : 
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
                <p className="text-muted-foreground">No statistics available</p>
              </div>
            )}
          </div>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest attendance records</CardDescription>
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
              <CardTitle>Filters</CardTitle>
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
                      <SelectItem value="it">IT</SelectItem>
                      <SelectItem value="hr">HR</SelectItem>
                      <SelectItem value="finance">Finance</SelectItem>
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
              <CardTitle>Attendance Records</CardTitle>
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Attendance Trends</CardTitle>
                <CardDescription>Weekly attendance patterns</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">Analytics charts will be implemented soon</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Department Performance</CardTitle>
                <CardDescription>Attendance by department</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">Department analytics will be implemented soon</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Reports Tab */}
        <TabsContent value="reports" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Generate Reports</CardTitle>
              <CardDescription>Create attendance reports for different periods</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">Report generation will be implemented soon</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
