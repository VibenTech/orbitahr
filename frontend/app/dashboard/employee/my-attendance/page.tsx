"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Calendar,
  Clock,
  TrendingUp,
  Download,
  Filter,
  CheckCircle,
  XCircle,
  AlertCircle,
  LogIn,
  LogOut,
  RefreshCw,
  CalendarDays,
  Timer,
  Target,
  BarChart3,
} from "lucide-react"
import { useUser } from "@/lib/stores/auth-store"
import { toast } from "sonner"
import { apiClient } from "@/lib/api"

interface AttendanceRecord {
  id: string
  date: string
  checkIn?: string
  checkOut?: string
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'SICK_LEAVE' | 'VACATION'
  notes?: string
  totalHours?: number
  overtime?: number
}

interface AttendanceStats {
  totalDays: number
  presentDays: number
  absentDays: number
  lateDays: number
  totalHours: number
  averageHours: number
  attendanceRate: number
  currentStreak: number
  longestStreak: number
}

export default function MyAttendancePage() {
  const user = useUser()
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([])
  const [stats, setStats] = useState<AttendanceStats>({
    totalDays: 0,
    presentDays: 0,
    absentDays: 0,
    lateDays: 0,
    totalHours: 0,
    averageHours: 0,
    attendanceRate: 0,
    currentStreak: 0,
    longestStreak: 0
  })
  const [loading, setLoading] = useState(true)
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7))
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString())
  const [isCheckingIn, setIsCheckingIn] = useState(false)
  const [isCheckingOut, setIsCheckingOut] = useState(false)
  const [checkInNotes, setCheckInNotes] = useState("")
  const [checkOutNotes, setCheckOutNotes] = useState("")

  // Mock data - in real app, this would come from API calls
  useEffect(() => {
    loadAttendanceData()
  }, [selectedMonth, selectedYear])

  const loadAttendanceData = async () => {
    setLoading(true)
    try {
      // Mock data for demonstration
      const mockRecords: AttendanceRecord[] = [
        {
          id: "1",
          date: "2024-01-15",
          checkIn: "09:00:00",
          checkOut: "18:00:00",
          status: "PRESENT",
          totalHours: 8,
          overtime: 0
        },
        {
          id: "2",
          date: "2024-01-14",
          checkIn: "09:15:00",
          checkOut: "17:45:00",
          status: "LATE",
          totalHours: 7.5,
          overtime: 0
        },
        {
          id: "3",
          date: "2024-01-13",
          checkIn: "08:45:00",
          checkOut: "18:30:00",
          status: "PRESENT",
          totalHours: 8.75,
          overtime: 0.75
        },
        {
          id: "4",
          date: "2024-01-12",
          checkIn: "09:00:00",
          checkOut: "18:00:00",
          status: "PRESENT",
          totalHours: 8,
          overtime: 0
        },
        {
          id: "5",
          date: "2024-01-11",
          checkIn: "09:00:00",
          checkOut: "18:00:00",
          status: "PRESENT",
          totalHours: 8,
          overtime: 0
        },
        {
          id: "6",
          date: "2024-01-10",
          checkIn: "09:00:00",
          checkOut: "18:00:00",
          status: "PRESENT",
          totalHours: 8,
          overtime: 0
        },
        {
          id: "7",
          date: "2024-01-09",
          checkIn: "09:00:00",
          checkOut: "18:00:00",
          status: "PRESENT",
          totalHours: 8,
          overtime: 0
        },
        {
          id: "8",
          date: "2024-01-08",
          checkIn: "09:00:00",
          checkOut: "18:00:00",
          status: "PRESENT",
          totalHours: 8,
          overtime: 0
        },
        {
          id: "9",
          date: "2024-01-07",
          checkIn: "09:00:00",
          checkOut: "18:00:00",
          status: "PRESENT",
          totalHours: 8,
          overtime: 0
        },
        {
          id: "10",
          date: "2024-01-06",
          checkIn: "09:00:00",
          checkOut: "18:00:00",
          status: "PRESENT",
          totalHours: 8,
          overtime: 0
        }
      ]

      const mockStats: AttendanceStats = {
        totalDays: 20,
        presentDays: 18,
        absentDays: 1,
        lateDays: 1,
        totalHours: 144,
        averageHours: 8,
        attendanceRate: 90,
        currentStreak: 5,
        longestStreak: 12
      }

      setAttendanceRecords(mockRecords)
      setStats(mockStats)
    } catch (error) {
      console.error('Error loading attendance data:', error)
      toast.error('Failed to load attendance data')
    } finally {
      setLoading(false)
    }
  }

  const handleCheckIn = async () => {
    setIsCheckingIn(true)
    try {
      // Mock API call
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      const now = new Date()
      const newRecord: AttendanceRecord = {
        id: Date.now().toString(),
        date: now.toISOString().split('T')[0],
        checkIn: now.toTimeString().split(' ')[0],
        status: 'PRESENT',
        notes: checkInNotes,
        totalHours: 0
      }
      
      setAttendanceRecords(prev => [newRecord, ...prev])
      setCheckInNotes("")
      toast.success('Checked in successfully!')
    } catch (error) {
      console.error('Error checking in:', error)
      toast.error('Failed to check in')
    } finally {
      setIsCheckingIn(false)
    }
  }

  const handleCheckOut = async () => {
    setIsCheckingOut(true)
    try {
      // Mock API call
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      const now = new Date()
      const today = now.toISOString().split('T')[0]
      const checkOutTime = now.toTimeString().split(' ')[0]
      
      // Update today's record
      setAttendanceRecords(prev => prev.map(record => 
        record.date === today 
          ? { 
              ...record, 
              checkOut: checkOutTime,
              totalHours: record.checkIn ? calculateHours(record.checkIn, checkOutTime) : 0
            }
          : record
      ))
      
      setCheckOutNotes("")
      toast.success('Checked out successfully!')
    } catch (error) {
      console.error('Error checking out:', error)
      toast.error('Failed to check out')
    } finally {
      setIsCheckingOut(false)
    }
  }

  const calculateHours = (checkIn: string, checkOut: string) => {
    const [inHour, inMin] = checkIn.split(':').map(Number)
    const [outHour, outMin] = checkOut.split(':').map(Number)
    const inMinutes = inHour * 60 + inMin
    const outMinutes = outHour * 60 + outMin
    return Math.round((outMinutes - inMinutes) / 60 * 100) / 100
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      PRESENT: { variant: "default" as const, className: "bg-green-100 text-green-800", label: "Present" },
      ABSENT: { variant: "destructive" as const, className: "bg-red-100 text-red-800", label: "Absent" },
      LATE: { variant: "secondary" as const, className: "bg-yellow-100 text-yellow-800", label: "Late" },
      HALF_DAY: { variant: "outline" as const, className: "bg-blue-100 text-blue-800", label: "Half Day" },
      SICK_LEAVE: { variant: "outline" as const, className: "bg-orange-100 text-orange-800", label: "Sick Leave" },
      VACATION: { variant: "outline" as const, className: "bg-purple-100 text-purple-800", label: "Vacation" }
    }
    
    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PRESENT
    return <Badge className={config.className}>{config.label}</Badge>
  }

  const formatTime = (time: string) => {
    return new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    })
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const getCurrentStatus = () => {
    const today = new Date().toISOString().split('T')[0]
    const todayRecord = attendanceRecords.find(record => record.date === today)
    
    if (!todayRecord) return { status: 'not_checked_in', message: 'Not checked in today' }
    if (todayRecord.checkIn && !todayRecord.checkOut) return { status: 'checked_in', message: 'Checked in' }
    if (todayRecord.checkIn && todayRecord.checkOut) return { status: 'checked_out', message: 'Checked out' }
    return { status: 'not_checked_in', message: 'Not checked in today' }
  }

  const currentStatus = getCurrentStatus()

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading attendance data...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">My Attendance</h1>
          <p className="text-muted-foreground mt-1">
            Track your daily attendance and view your attendance history
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-4">
          <div className="text-right">
            <p className="text-sm font-medium text-foreground">
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </p>
            <p className="text-xs text-muted-foreground">
              {new Date().toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true
              })}
            </p>
          </div>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Quick Check In/Out */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            Quick Actions
          </CardTitle>
          <CardDescription>
            Check in/out for today
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Label htmlFor="checkInNotes">Check-in Notes (Optional)</Label>
              <Textarea
                id="checkInNotes"
                value={checkInNotes}
                onChange={(e) => setCheckInNotes(e.target.value)}
                placeholder="Add any notes for check-in..."
                rows={2}
                className="mt-1"
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="checkOutNotes">Check-out Notes (Optional)</Label>
              <Textarea
                id="checkOutNotes"
                value={checkOutNotes}
                onChange={(e) => setCheckOutNotes(e.target.value)}
                placeholder="Add any notes for check-out..."
                rows={2}
                className="mt-1"
              />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 mt-4">
            <Button
              onClick={handleCheckIn}
              disabled={isCheckingIn || currentStatus.status === 'checked_in' || currentStatus.status === 'checked_out'}
              className="flex-1"
            >
              <LogIn className="h-4 w-4 mr-2" />
              {isCheckingIn ? 'Checking In...' : 'Check In'}
            </Button>
            <Button
              onClick={handleCheckOut}
              disabled={isCheckingOut || currentStatus.status !== 'checked_in'}
              variant="outline"
              className="flex-1"
            >
              <LogOut className="h-4 w-4 mr-2" />
              {isCheckingOut ? 'Checking Out...' : 'Check Out'}
            </Button>
          </div>
          <div className="mt-3 p-3 bg-muted rounded-lg">
            <p className="text-sm font-medium">Current Status: {currentStatus.message}</p>
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.attendanceRate}%</div>
            <p className="text-xs text-muted-foreground">
              {stats.presentDays} of {stats.totalDays} days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalHours}</div>
            <p className="text-xs text-muted-foreground">
              {stats.averageHours} avg per day
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Current Streak</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.currentStreak}</div>
            <p className="text-xs text-muted-foreground">
              Best: {stats.longestStreak} days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Late Days</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.lateDays}</div>
            <p className="text-xs text-muted-foreground">
              This month
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-primary" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Label htmlFor="month">Month</Label>
              <Input
                id="month"
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="year">Year</Label>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(year => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Attendance Records */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            Attendance Records
          </CardTitle>
          <CardDescription>
            Your attendance history for the selected period
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Check In</TableHead>
                  <TableHead>Check Out</TableHead>
                  <TableHead>Total Hours</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendanceRecords.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">
                      {formatDate(record.date)}
                    </TableCell>
                    <TableCell>
                      {record.checkIn ? formatTime(record.checkIn) : '-'}
                    </TableCell>
                    <TableCell>
                      {record.checkOut ? formatTime(record.checkOut) : '-'}
                    </TableCell>
                    <TableCell>
                      {record.totalHours ? `${record.totalHours}h` : '-'}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(record.status)}
                    </TableCell>
                    <TableCell>
                      {record.notes ? (
                        <span className="text-sm text-muted-foreground truncate max-w-[200px] block">
                          {record.notes}
                        </span>
                      ) : '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Mobile View - Cards */}
      <div className="block sm:hidden">
        <div className="space-y-4">
          {attendanceRecords.map((record) => (
            <Card key={record.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold">{formatDate(record.date)}</h3>
                  {getStatusBadge(record.status)}
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Check In</p>
                    <p className="font-medium">
                      {record.checkIn ? formatTime(record.checkIn) : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Check Out</p>
                    <p className="font-medium">
                      {record.checkOut ? formatTime(record.checkOut) : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Total Hours</p>
                    <p className="font-medium">
                      {record.totalHours ? `${record.totalHours}h` : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Overtime</p>
                    <p className="font-medium">
                      {record.overtime ? `${record.overtime}h` : '0h'}
                    </p>
                  </div>
                </div>
                {record.notes && (
                  <div className="mt-3 pt-3 border-t">
                    <p className="text-sm text-muted-foreground">Notes</p>
                    <p className="text-sm">{record.notes}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
