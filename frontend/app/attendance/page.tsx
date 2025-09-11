"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Calendar,
  Clock,
  Users,
  TrendingUp,
  Download,
  Filter,
  CheckCircle,
  XCircle,
  AlertCircle,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  LogIn,
  LogOut,
} from "lucide-react"
import Link from "next/link"
import { apiClient } from "@/lib/api"
import { useUser } from "@/lib/stores/auth-store"
import { toast } from "sonner"

interface AttendanceRecord {
  id: string
  userId: string
  date: string
  checkIn?: string
  checkOut?: string
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'SICK_LEAVE' | 'VACATION'
  notes?: string
  isManual: boolean
  user: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
    avatar?: string
    department?: {
      id: string
      name: string
    }
  }
}

interface Employee {
  id: string
  firstName: string
  lastName: string
  email: string
  role: string
  department?: {
    id: string
    name: string
  }
}

interface AttendanceStats {
  total: number
  present: number
  absent: number
  late: number
  halfDay: number
  sickLeave: number
  vacation: number
  attendanceRate: number
}

export default function AttendancePage() {
  const user = useUser()
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord | null>(null)
  const [stats, setStats] = useState<AttendanceStats>({
    total: 0,
    present: 0,
    absent: 0,
    late: 0,
    halfDay: 0,
    sickLeave: 0,
    vacation: 0,
    attendanceRate: 0
  })
  const [loading, setLoading] = useState(true)
  const [checkInLoading, setCheckInLoading] = useState(false)
  const [checkOutLoading, setCheckOutLoading] = useState(false)
  const [currentTime, setCurrentTime] = useState(new Date())
  
  // Filters
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  })
  const [selectedEmployee, setSelectedEmployee] = useState("all")
  const [selectedStatus, setSelectedStatus] = useState("all")
  const [selectedDepartment, setSelectedDepartment] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [newRecord, setNewRecord] = useState({
    userId: "",
    date: selectedDate,
    checkIn: "",
    checkOut: "",
    status: "PRESENT" as const,
    notes: "",
    isManual: true
  })

  // Ensure date is always current on mount
  useEffect(() => {
    const today = getCurrentDateString()
    if (selectedDate !== today) {
      setSelectedDate(today)
    }
  }, [])

  // Load data on component mount
  useEffect(() => {
    loadData()
  }, [selectedDate, selectedEmployee, selectedStatus, selectedDepartment, currentPage])

  // Update newRecord date when selectedDate changes
  useEffect(() => {
    setNewRecord(prev => ({
      ...prev,
      date: selectedDate
    }))
  }, [selectedDate])

  // Update time every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      await Promise.all([
        loadAttendanceRecords(),
        loadEmployees(),
        loadTodayAttendance(),
        loadStats()
      ])
    } catch (error) {
      console.error('Error loading data:', error)
      toast.error('Failed to load attendance data')
    } finally {
      setLoading(false)
    }
  }

  const loadAttendanceRecords = async () => {
    try {
      const query = {
        page: currentPage,
        limit: 10,
        ...(selectedEmployee !== "all" && { userId: selectedEmployee }),
        ...(selectedStatus !== "all" && { status: selectedStatus }),
        ...(selectedDepartment !== "all" && { departmentId: selectedDepartment }),
        dateFrom: selectedDate,
        dateTo: selectedDate
      }

      const response = await apiClient.getAttendance(query)
      
      if (response.success) {
        setAttendanceRecords((response.data as unknown as AttendanceRecord[]) || [])
        if (response.pagination) {
          setTotalPages(response.pagination.totalPages)
          setTotalCount(response.pagination.total)
        }
      } else {
        toast.error(response.message || 'Failed to load attendance records')
      }
    } catch (error) {
      console.error('Error loading attendance records:', error)
      toast.error('Failed to load attendance records')
    }
  }

  const loadEmployees = async () => {
    try {
      const response = await apiClient.getEmployees({ limit: 100 })
      if (response.success) {
        setEmployees((response.data as unknown as Employee[]) || [])
      }
    } catch (error) {
      console.error('Error loading employees:', error)
    }
  }

  const loadTodayAttendance = async () => {
    try {
      const response = await apiClient.getTodayAttendance()
      if (response.success) {
        setTodayAttendance(response.data as unknown as AttendanceRecord | null)
      }
    } catch (error) {
      console.error('Error loading today attendance:', error)
    }
  }

  const loadStats = async () => {
    try {
      const response = await apiClient.getAttendanceStats(selectedDate, selectedDate)
      if (response.success) {
        setStats(response.data as unknown as AttendanceStats)
      }
    } catch (error) {
      console.error('Error loading stats:', error)
    }
  }

  const handleCheckIn = async () => {
    try {
      setCheckInLoading(true)
      const response = await apiClient.checkIn()
      
      if (response.success) {
        toast.success(response.message || 'Checked in successfully!')
        await loadTodayAttendance()
        await loadAttendanceRecords()
        await loadStats()
      } else {
        toast.error(response.message || 'Failed to check in')
      }
    } catch (error) {
      console.error('Error checking in:', error)
      toast.error('Failed to check in')
    } finally {
      setCheckInLoading(false)
    }
  }

  const handleCheckOut = async () => {
    try {
      setCheckOutLoading(true)
      const response = await apiClient.checkOut()
      
      if (response.success) {
        toast.success(response.message || 'Checked out successfully!')
        await loadTodayAttendance()
        await loadAttendanceRecords()
        await loadStats()
      } else {
        toast.error(response.message || 'Failed to check out')
      }
    } catch (error) {
      console.error('Error checking out:', error)
      toast.error('Failed to check out')
    } finally {
      setCheckOutLoading(false)
    }
  }

  const handleAddRecord = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await apiClient.createAttendance(newRecord)
      
      if (response.success) {
        toast.success('Attendance record created successfully!')
        setShowAddModal(false)
        setNewRecord({
          userId: "",
          date: selectedDate,
          checkIn: "",
          checkOut: "",
          status: "PRESENT",
          notes: "",
          isManual: true
        })
        await loadAttendanceRecords()
        await loadStats()
      } else {
        toast.error(response.message || 'Failed to create attendance record')
      }
    } catch (error) {
      console.error('Error creating attendance record:', error)
      toast.error('Failed to create attendance record')
    }
  }

  const handleEditRecord = (record: AttendanceRecord) => {
    console.log('handleEditRecord:', { 
      record, 
      checkIn: record.checkIn, 
      checkOut: record.checkOut,
      formattedCheckIn: formatDateTimeForInput(record.checkIn),
      formattedCheckOut: formatDateTimeForInput(record.checkOut)
    })
    setEditingRecord(record)
    setShowEditModal(true)
  }

  const handleCloseEditModal = () => {
    setShowEditModal(false)
    setEditingRecord(null)
    setIsUpdating(false)
  }

  const formatDateTimeForInput = (dateString?: string) => {
    if (!dateString) return ''
    try {
      const date = new Date(dateString)
      // Use local timezone to avoid timezone conversion issues
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      const hours = String(date.getHours()).padStart(2, '0')
      const minutes = String(date.getMinutes()).padStart(2, '0')
      const formatted = `${year}-${month}-${day}T${hours}:${minutes}`
      console.log('formatDateTimeForInput:', { dateString, formatted, date })
      return formatted
    } catch (error) {
      console.error('Error formatting date:', error)
      return ''
    }
  }

  const getCurrentDateString = () => {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  const handleUpdateRecord = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingRecord) return

    setIsUpdating(true)

    try {
      // Validate that check out is after check in if both are provided
      if (editingRecord.checkIn && editingRecord.checkOut) {
        const checkInTime = new Date(editingRecord.checkIn)
        const checkOutTime = new Date(editingRecord.checkOut)
        
        if (checkOutTime <= checkInTime) {
          toast.error('Check out time must be after check in time')
          setIsUpdating(false)
          return
        }
      }

      const updates = {
        checkIn: editingRecord.checkIn || undefined,
        checkOut: editingRecord.checkOut || undefined,
        status: editingRecord.status,
        notes: editingRecord.notes || undefined
      }

      const response = await apiClient.updateAttendance(editingRecord.id, updates)
      
      if (response.success) {
        toast.success('Attendance record updated successfully!')
        handleCloseEditModal()
        await loadAttendanceRecords()
        await loadStats()
      } else {
        toast.error(response.message || 'Failed to update attendance record')
      }
    } catch (error) {
      console.error('Error updating attendance record:', error)
      toast.error('Failed to update attendance record. Please try again.')
    } finally {
      setIsUpdating(false)
    }
  }

  const handleDeleteRecord = async (recordId: string) => {
    if (confirm('Are you sure you want to delete this attendance record?')) {
      try {
        const response = await apiClient.deleteAttendance(recordId)
        
        if (response.success) {
          toast.success('Attendance record deleted successfully!')
          await loadAttendanceRecords()
          await loadStats()
        } else {
          toast.error(response.message || 'Failed to delete attendance record')
        }
      } catch (error) {
        console.error('Error deleting attendance record:', error)
        toast.error('Failed to delete attendance record')
      }
    }
  }

  const getStatusBadge = (status: string) => {
    const variants = {
      PRESENT: "bg-green-100 text-green-800 hover:bg-green-200",
      ABSENT: "bg-red-100 text-red-800 hover:bg-red-200",
      LATE: "bg-yellow-100 text-yellow-800 hover:bg-yellow-200",
      HALF_DAY: "bg-blue-100 text-blue-800 hover:bg-blue-200",
      SICK_LEAVE: "bg-orange-100 text-orange-800 hover:bg-orange-200",
      VACATION: "bg-purple-100 text-purple-800 hover:bg-purple-200"
    }
    return variants[status as keyof typeof variants] || variants.PRESENT
  }

  const formatTime = (dateString?: string) => {
    if (!dateString) return 'N/A'
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName[0]}${lastName[0]}`.toUpperCase()
  }

  const calculateWorkingHours = (checkIn?: string, checkOut?: string) => {
    if (!checkIn || !checkOut) return 'N/A'
    
    const start = new Date(checkIn)
    const end = new Date(checkOut)
    const diffMs = end.getTime() - start.getTime()
    const diffHours = Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10
    
    return `${diffHours}h`
  }

  const canManageAttendance = user?.role === 'ADMIN' || user?.role === 'HR'

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight break-words">Attendance Management</h1>
          <p className="text-muted-foreground text-sm sm:text-base break-words">Track and manage employee attendance</p>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 lg:gap-6">
          <div className="text-right">
            <p className="text-sm font-medium text-foreground break-words">
              {currentTime.toLocaleDateString("en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
            <p className="text-lg font-bold text-primary">
              {currentTime.toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={loadData} disabled={loading} size="sm" className="hidden sm:flex">
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="outline" onClick={loadData} disabled={loading} size="icon" className="sm:hidden">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
            {canManageAttendance && (
              <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    <span className="hidden sm:inline">Add Attendance</span>
                    <span className="sm:hidden">Add</span>
                  </Button>
                </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Add Attendance Record</DialogTitle>
                  <DialogDescription>Manually add an attendance record for an employee</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleAddRecord} className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="employee">Employee *</Label>
                      <Select
                        value={newRecord.userId}
                        onValueChange={(value) => setNewRecord((prev) => ({ ...prev, userId: value }))}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select employee" />
                        </SelectTrigger>
                        <SelectContent>
                          {employees.map((emp) => (
                            <SelectItem key={emp.id} value={emp.id}>
                              {emp.firstName} {emp.lastName} ({emp.role})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="date">Date *</Label>
                      <Input
                        id="date"
                        type="date"
                        value={newRecord.date}
                        onChange={(e) => setNewRecord((prev) => ({ ...prev, date: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="checkIn">Check In</Label>
                      <Input
                        id="checkIn"
                        type="datetime-local"
                        value={newRecord.checkIn}
                        onChange={(e) => setNewRecord((prev) => ({ ...prev, checkIn: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="checkOut">Check Out</Label>
                      <Input
                        id="checkOut"
                        type="datetime-local"
                        value={newRecord.checkOut}
                        onChange={(e) => setNewRecord((prev) => ({ ...prev, checkOut: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status">Status *</Label>
                    <Select
                      value={newRecord.status}
                      onValueChange={(value: any) => setNewRecord((prev) => ({ ...prev, status: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PRESENT">Present</SelectItem>
                        <SelectItem value="ABSENT">Absent</SelectItem>
                        <SelectItem value="LATE">Late</SelectItem>
                        <SelectItem value="HALF_DAY">Half Day</SelectItem>
                        <SelectItem value="SICK_LEAVE">Sick Leave</SelectItem>
                        <SelectItem value="VACATION">Vacation</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="notes">Notes</Label>
                    <Textarea
                      id="notes"
                      value={newRecord.notes}
                      onChange={(e) => setNewRecord((prev) => ({ ...prev, notes: e.target.value }))}
                      placeholder="Optional notes..."
                    />
                  </div>
                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={() => setShowAddModal(false)}>
                      Cancel
                    </Button>
                    <Button type="submit">Add Record</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
            )}
          </div>
        </div>
      </div>

      {/* Today's Check In/Out */}
      <Card className="hover:shadow-md transition-shadow duration-200">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Clock className="h-5 w-5 text-primary" />
            Today's Attendance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Current Status</p>
                <div className="mt-1">
                  {todayAttendance ? (
                    <Badge className={getStatusBadge(todayAttendance.status)}>
                      {todayAttendance.status}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground text-sm">Not checked in</span>
                  )}
                </div>
              </div>
              {todayAttendance && (
                <div className="text-sm text-muted-foreground space-y-1">
                  <p><span className="font-medium">Check In:</span> {formatTime(todayAttendance.checkIn)}</p>
                  {todayAttendance.checkOut && (
                    <p><span className="font-medium">Check Out:</span> {formatTime(todayAttendance.checkOut)}</p>
                  )}
                </div>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              {!todayAttendance?.checkIn && (
                <Button onClick={handleCheckIn} disabled={checkInLoading} className="w-full sm:w-auto">
                  <LogIn className="mr-2 h-4 w-4" />
                  {checkInLoading ? 'Checking In...' : 'Check In'}
                </Button>
              )}
              {todayAttendance?.checkIn && !todayAttendance?.checkOut && (
                <Button onClick={handleCheckOut} disabled={checkOutLoading} className="w-full sm:w-auto">
                  <LogOut className="mr-2 h-4 w-4" />
                  {checkOutLoading ? 'Checking Out...' : 'Check Out'}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 w-full">
        <Card className="hover:shadow-md transition-shadow duration-200 w-full">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-medium text-muted-foreground truncate">Total Records</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground mt-1 break-words">
              {formatDate(selectedDate)}
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow duration-200 w-full">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-medium text-muted-foreground truncate">Present</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0 ml-2" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold text-green-600">{stats.present}</div>
            <p className="text-xs text-muted-foreground mt-1 break-words">
              {stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0}% of total
            </p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow duration-200 w-full">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-medium text-muted-foreground truncate">Late</CardTitle>
            <AlertCircle className="h-4 w-4 text-yellow-600 flex-shrink-0 ml-2" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold text-yellow-600">{stats.late}</div>
            <p className="text-xs text-muted-foreground mt-1 break-words">Late arrivals</p>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow duration-200 w-full">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-sm font-medium text-muted-foreground truncate">Absent</CardTitle>
            <XCircle className="h-4 w-4 text-red-600 flex-shrink-0 ml-2" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="text-2xl font-bold text-red-600">{stats.absent}</div>
            <p className="text-xs text-muted-foreground mt-1 break-words">Absent employees</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="hover:shadow-md transition-shadow duration-200">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Filter className="h-5 w-5 text-primary" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date" className="text-sm font-medium text-gray-700">Date</Label>
              <Input
                id="date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Employee</Label>
              <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="All Employees" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Employees</SelectItem>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Status</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="PRESENT">Present</SelectItem>
                  <SelectItem value="ABSENT">Absent</SelectItem>
                  <SelectItem value="LATE">Late</SelectItem>
                  <SelectItem value="HALF_DAY">Half Day</SelectItem>
                  <SelectItem value="SICK_LEAVE">Sick Leave</SelectItem>
                  <SelectItem value="VACATION">Vacation</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Attendance Table */}
      <Card className="hover:shadow-md transition-shadow duration-200">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">Attendance Records</CardTitle>
          <CardDescription>
            {loading ? 'Loading...' : `${attendanceRecords.length} of ${totalCount} records`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin mr-2" />
              Loading attendance records...
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Check In</TableHead>
                      <TableHead>Check Out</TableHead>
                      <TableHead>Working Hours</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Notes</TableHead>
                      {canManageAttendance && <TableHead>Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendanceRecords.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={canManageAttendance ? 8 : 7} className="text-center py-8 text-muted-foreground">
                          No attendance records found
                        </TableCell>
                      </TableRow>
                    ) : (
                      attendanceRecords.map((record) => (
                        <TableRow key={record.id}>
                          <TableCell>
                            <div className="flex items-center space-x-3">
                              <Avatar className="h-8 w-8">
                                <AvatarImage src={record.user.avatar || "/placeholder.svg"} />
                                <AvatarFallback>
                                  {getInitials(record.user.firstName, record.user.lastName)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium">
                                  {record.user.firstName} {record.user.lastName}
                                </p>
                                <p className="text-sm text-muted-foreground">{record.user.email}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{formatDate(record.date)}</TableCell>
                          <TableCell>{formatTime(record.checkIn)}</TableCell>
                          <TableCell>{formatTime(record.checkOut)}</TableCell>
                          <TableCell>{calculateWorkingHours(record.checkIn, record.checkOut)}</TableCell>
                          <TableCell>
                            <Badge className={getStatusBadge(record.status)}>
                              {record.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm text-muted-foreground">
                              {record.notes || 'N/A'}
                            </span>
                          </TableCell>
                          {canManageAttendance && (
                            <TableCell>
                              <div className="flex space-x-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleEditRecord(record)}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleDeleteRecord(record.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card View */}
              <div className="lg:hidden space-y-4">
                {attendanceRecords.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No attendance records found
                  </div>
                ) : (
                  attendanceRecords.map((record) => (
                    <Card key={record.id} className="p-4 hover:shadow-md transition-shadow duration-200 card-content">
                      <div className="flex items-center space-x-3 mb-3 min-w-0">
                        <Avatar className="h-10 w-10 flex-shrink-0">
                          <AvatarImage src={record.user.avatar || "/placeholder.svg"} />
                          <AvatarFallback>
                            {getInitials(record.user.firstName, record.user.lastName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-base truncate">
                            {record.user.firstName} {record.user.lastName}
                          </p>
                          <p className="text-sm text-muted-foreground truncate">{record.user.email}</p>
                        </div>
                      </div>
                      
                      {/* Status Badge - positioned above date information */}
                      <div className="mb-3">
                        <Badge className={`${getStatusBadge(record.status)} badge`}>
                          {record.status}
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-3">
                        <div className="min-w-0">
                          <span className="text-muted-foreground">Date:</span>
                          <p className="font-medium break-words">{formatDate(record.date)}</p>
                        </div>
                        <div className="min-w-0">
                          <span className="text-muted-foreground">Working Hours:</span>
                          <p className="font-medium break-words">{calculateWorkingHours(record.checkIn, record.checkOut)}</p>
                        </div>
                        <div className="min-w-0">
                          <span className="text-muted-foreground">Check In:</span>
                          <p className="font-medium break-words">{formatTime(record.checkIn)}</p>
                        </div>
                        <div className="min-w-0">
                          <span className="text-muted-foreground">Check Out:</span>
                          <p className="font-medium break-words">{formatTime(record.checkOut)}</p>
                        </div>
                      </div>

                      {record.notes && (
                        <div className="mb-3 min-w-0">
                          <span className="text-muted-foreground text-sm">Notes:</span>
                          <p className="text-sm font-medium break-words">{record.notes}</p>
                        </div>
                      )}

                      {canManageAttendance && (
                        <div className="flex items-center justify-end pt-3 border-t">
                          <div className="flex flex-col sm:flex-row gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleEditRecord(record)}
                              className="w-full sm:w-auto"
                            >
                              <Edit className="h-4 w-4 mr-1" />
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteRecord(record.id)}
                              className="w-full sm:w-auto"
                            >
                              <Trash2 className="h-4 w-4 mr-1" />
                              Delete
                            </Button>
                          </div>
                        </div>
                      )}
                    </Card>
                  ))
                )}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between mt-4 gap-4">
                  <p className="text-sm text-muted-foreground text-center sm:text-left">
                    Page {currentPage} of {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                    >
                      <span className="hidden sm:inline">Previous</span>
                      <span className="sm:hidden">Prev</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                    >
                      <span className="hidden sm:inline">Next</span>
                      <span className="sm:hidden">Next</span>
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Edit Modal */}
      <Dialog open={showEditModal} onOpenChange={handleCloseEditModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Attendance Record</DialogTitle>
            <DialogDescription>Update attendance record details</DialogDescription>
          </DialogHeader>
          {editingRecord && (
            <form onSubmit={handleUpdateRecord} className="space-y-6">
              {/* Employee Information */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-medium text-sm text-gray-700 mb-3">Employee Information</h3>
                <div className="flex items-center space-x-3">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={editingRecord.user.avatar || "/placeholder.svg"} />
                    <AvatarFallback>
                      {editingRecord.user.firstName.charAt(0)}{editingRecord.user.lastName.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{editingRecord.user.firstName} {editingRecord.user.lastName}</p>
                    <p className="text-sm text-gray-600">{editingRecord.user.email}</p>
                    <p className="text-xs text-gray-500">{editingRecord.user.role}</p>
                  </div>
                </div>
              </div>

              {/* Date Information */}
              <div className="space-y-2">
                <Label htmlFor="editDate">Date</Label>
                <Input
                  id="editDate"
                  type="date"
                  value={editingRecord.date}
                  disabled
                  className="bg-gray-50"
                />
                <p className="text-xs text-gray-500">Date cannot be changed</p>
              </div>

              {/* Time Information */}
              <div className="grid md:grid-cols-2 gap-4">
                 <div className="space-y-2">
                   <Label htmlFor="editCheckIn">Check In Time</Label>
                   <Input
                     id="editCheckIn"
                     type="datetime-local"
                     value={formatDateTimeForInput(editingRecord.checkIn)}
                     onChange={(e) => setEditingRecord(prev => prev ? {
                       ...prev,
                       checkIn: e.target.value ? new Date(e.target.value).toISOString() : undefined
                     } : null)}
                     disabled={isUpdating}
                   />
                 </div>
                 <div className="space-y-2">
                   <Label htmlFor="editCheckOut">Check Out Time</Label>
                   <Input
                     id="editCheckOut"
                     type="datetime-local"
                     value={formatDateTimeForInput(editingRecord.checkOut)}
                     onChange={(e) => setEditingRecord(prev => prev ? {
                       ...prev,
                       checkOut: e.target.value ? new Date(e.target.value).toISOString() : undefined
                     } : null)}
                     disabled={isUpdating}
                   />
                 </div>
              </div>

              {/* Status and Notes */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="editStatus">Status</Label>
                   <Select
                     value={editingRecord.status}
                     onValueChange={(value: any) => setEditingRecord(prev => prev ? { ...prev, status: value } : null)}
                     disabled={isUpdating}
                   >
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PRESENT">Present</SelectItem>
                      <SelectItem value="ABSENT">Absent</SelectItem>
                      <SelectItem value="LATE">Late</SelectItem>
                      <SelectItem value="HALF_DAY">Half Day</SelectItem>
                      <SelectItem value="SICK_LEAVE">Sick Leave</SelectItem>
                      <SelectItem value="VACATION">Vacation</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="editNotes">Notes</Label>
                   <Textarea
                     id="editNotes"
                     value={editingRecord.notes || ''}
                     onChange={(e) => setEditingRecord(prev => prev ? { ...prev, notes: e.target.value } : null)}
                     placeholder="Optional notes..."
                     rows={3}
                     disabled={isUpdating}
                   />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={handleCloseEditModal}
                  disabled={isUpdating}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isUpdating}>
                  {isUpdating ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    'Update Record'
                  )}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}