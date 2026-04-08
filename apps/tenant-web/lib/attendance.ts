// Attendance management types and mock data
export interface AttendanceRecord {
  id: string
  employeeId: string
  date: string
  checkIn?: string
  checkOut?: string
  breakStart?: string
  breakEnd?: string
  totalHours?: number
  status: "present" | "absent" | "late" | "half-day" | "on-leave"
  notes?: string
  location?: string
  approvedBy?: string
}

export interface LeaveRequest {
  id: string
  employeeId: string
  type: "vacation" | "sick" | "personal" | "maternity" | "paternity" | "other"
  startDate: string
  endDate: string
  days: number
  reason: string
  status: "pending" | "approved" | "rejected"
  requestDate: string
  approvedBy?: string
  approvedDate?: string
  comments?: string
}

export interface AttendanceStats {
  totalDays: number
  presentDays: number
  absentDays: number
  lateDays: number
  averageHours: number
  attendanceRate: number
}

// Import mockEmployees directly
import { mockEmployees } from "./employees"

// Mock attendance data
export const mockAttendanceRecords: AttendanceRecord[] = [
  {
    id: "att1",
    employeeId: "1",
    date: "2024-01-15",
    checkIn: "09:00",
    checkOut: "17:30",
    breakStart: "12:00",
    breakEnd: "13:00",
    totalHours: 7.5,
    status: "present",
    location: "Office",
  },
  {
    id: "att2",
    employeeId: "1",
    date: "2024-01-16",
    checkIn: "09:15",
    checkOut: "17:45",
    breakStart: "12:30",
    breakEnd: "13:30",
    totalHours: 7.5,
    status: "late",
    location: "Office",
    notes: "Traffic delay",
  },
  {
    id: "att3",
    employeeId: "2",
    date: "2024-01-15",
    checkIn: "08:45",
    checkOut: "17:15",
    breakStart: "12:00",
    breakEnd: "13:00",
    totalHours: 7.5,
    status: "present",
    location: "Remote",
  },
  {
    id: "att4",
    employeeId: "2",
    date: "2024-01-16",
    status: "on-leave",
    notes: "Approved vacation",
  },
  {
    id: "att5",
    employeeId: "3",
    date: "2024-01-15",
    checkIn: "09:00",
    checkOut: "17:00",
    breakStart: "12:00",
    breakEnd: "13:00",
    totalHours: 7,
    status: "present",
    location: "Office",
  },
  {
    id: "att6",
    employeeId: "4",
    date: "2024-01-15",
    checkIn: "09:30",
    checkOut: "18:00",
    breakStart: "12:30",
    breakEnd: "13:30",
    totalHours: 7.5,
    status: "late",
    location: "Office",
  },
]

export const mockLeaveRequests: LeaveRequest[] = [
  {
    id: "leave1",
    employeeId: "2",
    type: "vacation",
    startDate: "2024-01-16",
    endDate: "2024-01-18",
    days: 3,
    reason: "Family vacation",
    status: "approved",
    requestDate: "2024-01-10",
    approvedBy: "3",
    approvedDate: "2024-01-11",
  },
  {
    id: "leave2",
    employeeId: "4",
    type: "sick",
    startDate: "2024-01-20",
    endDate: "2024-01-20",
    days: 1,
    reason: "Medical appointment",
    status: "pending",
    requestDate: "2024-01-18",
  },
  {
    id: "leave3",
    employeeId: "1",
    type: "personal",
    startDate: "2024-01-25",
    endDate: "2024-01-26",
    days: 2,
    reason: "Personal matters",
    status: "approved",
    requestDate: "2024-01-15",
    approvedBy: "3",
    approvedDate: "2024-01-16",
  },
]

export function getAttendanceByEmployee(employeeId: string): AttendanceRecord[] {
  return mockAttendanceRecords.filter((record) => record.employeeId === employeeId)
}

export function getAttendanceByDate(date: string): AttendanceRecord[] {
  return mockAttendanceRecords.filter((record) => record.date === date)
}

export function calculateAttendanceStats(employeeId: string, startDate: string, endDate: string): AttendanceStats {
  const records = mockAttendanceRecords.filter(
    (record) => record.employeeId === employeeId && record.date >= startDate && record.date <= endDate,
  )

  const totalDays = records.length
  const presentDays = records.filter((r) => r.status === "present" || r.status === "late").length
  const absentDays = records.filter((r) => r.status === "absent").length
  const lateDays = records.filter((r) => r.status === "late").length
  const totalHours = records.reduce((sum, r) => sum + (r.totalHours || 0), 0)
  const averageHours = totalDays > 0 ? totalHours / totalDays : 0
  const attendanceRate = totalDays > 0 ? (presentDays / totalDays) * 100 : 0

  return {
    totalDays,
    presentDays,
    absentDays,
    lateDays,
    averageHours,
    attendanceRate,
  }
}

export function getLeaveRequestsByEmployee(employeeId: string): LeaveRequest[] {
  return mockLeaveRequests.filter((request) => request.employeeId === employeeId)
}

export function getPendingLeaveRequests(): LeaveRequest[] {
  return mockLeaveRequests.filter((request) => request.status === "pending")
}

export function formatTime(time: string): string {
  return new Date(`2024-01-01T${time}:00`).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
}

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })
}

export function getStatusColor(status: string): string {
  const colors = {
    present: "bg-green-100 text-green-800",
    absent: "bg-red-100 text-red-800",
    late: "bg-yellow-100 text-yellow-800",
    "half-day": "bg-blue-100 text-blue-800",
    "on-leave": "bg-purple-100 text-purple-800",
  }
  return colors[status as keyof typeof colors] || colors.present
}

export { mockEmployees }
