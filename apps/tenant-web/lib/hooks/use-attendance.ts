"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

// Query Keys
export const attendanceKeys = {
  all: ['attendance'] as const,
  records: () => [...attendanceKeys.all, 'records'] as const,
  recordsList: (filters: any) => [...attendanceKeys.records(), { filters }] as const,
  userRecords: (userId: string) => [...attendanceKeys.all, 'user', userId] as const,
  today: () => [...attendanceKeys.all, 'today'] as const,
  stats: () => [...attendanceKeys.all, 'stats'] as const,
  leaveRequests: () => [...attendanceKeys.all, 'leaveRequests'] as const,
  leaveRequestsList: (filters: any) => [...attendanceKeys.leaveRequests(), { filters }] as const,
  userLeaveRequests: (userId: string) => [...attendanceKeys.all, 'userLeaveRequests', userId] as const,
  attendanceRules: () => [...attendanceKeys.all, 'rules'] as const,
}

// Attendance Records Query
export function useAttendanceRecords(query: {
  page?: number
  limit?: number
  userId?: string
  dateFrom?: string
  dateTo?: string
  status?: string
  type?: string
} = {}) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: attendanceKeys.recordsList(query),
    queryFn: async () => {
      const response = await apiClient.getAttendanceRecords(query)
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_records", "Failed to fetch attendance records"))
      }
      const data = response.data as any
      return data?.attendances ?? data ?? []
    },
    staleTime: 1 * 60 * 1000, // 1 minute
    refetchOnWindowFocus: true,
  })
}

// User's Attendance Records
export function useUserAttendanceRecords(userId: string, query: {
  page?: number
  limit?: number
  dateFrom?: string
  dateTo?: string
} = {}) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: attendanceKeys.userRecords(userId),
    queryFn: async () => {
      const response = await apiClient.getUserAttendanceRecords(userId, query)
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_records", "Failed to fetch user attendance records"))
      }
      return response.data || []
    },
    enabled: !!userId,
    staleTime: 1 * 60 * 1000, // 1 minute
  })
}

  // Today's Attendance with rules validation
  export function useTodayAttendance() {
    const { t } = useTranslation()
    return useQuery({
      queryKey: attendanceKeys.today(),
      queryFn: async () => {
        const response = await apiClient.getTodayAttendance()
        if (!response.success) {
          throw new Error(response.message || t("attendance.failed_records", "Failed to fetch today's attendance"))
        }
        return response.data
      },
      staleTime: 30 * 1000, // 30 seconds
      refetchInterval: 60 * 1000, // Refetch every minute
    })
  }

// Attendance Statistics
export function useAttendanceStats(
  query: {
    userId?: string
    dateFrom?: string
    dateTo?: string
    period?: 'week' | 'month' | 'year'
  } = {},
  options?: { enabled?: boolean },
) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: attendanceKeys.stats(),
    queryFn: async () => {
      const response = await apiClient.getAttendanceStats(query)
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_stats", "Failed to fetch attendance stats"))
      }
      return response.data
    },
    enabled: options?.enabled !== false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Check In Mutation
export function useCheckIn() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (data: { 
      location?: string
      notes?: string
      latitude?: number
      longitude?: number
      locationValidation?: {
        isValid: boolean
        isWithinRadius: boolean
        distance: number
        reason: string
        requiresApproval: boolean
      }
    }) => {
      const response = await apiClient.checkIn(data)
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_check_in", "Failed to check in"))
      }
      return response.data
    },
    onSuccess: (data: any) => {
      // Invalidate all attendance queries
      queryClient.invalidateQueries({ queryKey: attendanceKeys.all })
      const lateMinutes = data?.attendance?.lateMinutes
      const isLate = Boolean(data?.attendance?.isLate)

      if (isLate) {
        const message = typeof lateMinutes === 'number' && lateMinutes > 0
          ? t("attendance.late_by_exact", { defaultValue: `Checked in late by {{count}} minute(s).`, count: lateMinutes })
          : t("attendance.late_checked_in", "Checked in late.")
        toast.warning(message)
      } else {
        toast.success(t("attendance.toast.check_in_success", "Checked in successfully!"))
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || t("attendance.failed_check_in", "Failed to check in"))
    },
  })
}

// Check Out Mutation
export function useCheckOut() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (data: { 
      location?: string
      notes?: string
      latitude?: number
      longitude?: number
    }) => {
      const response = await apiClient.checkOut(data)
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_check_out", "Failed to check out"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all attendance queries
      queryClient.invalidateQueries({ queryKey: attendanceKeys.all })
      toast.success(t("attendance.toast.check_out_success", "Checked out successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("attendance.failed_check_out", "Failed to check out"))
    },
  })
}

export function useStartBreak() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.startBreak()
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_start_break", "Failed to start break"))
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.all })
      toast.success(t("attendance.toast.break_started", "Break started successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("attendance.failed_start_break", "Failed to start break"))
    },
  })
}

export function useEndBreak() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.endBreak()
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_end_break", "Failed to end break"))
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.all })
      toast.success(t("attendance.toast.break_ended", "Break ended successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("attendance.failed_end_break", "Failed to end break"))
    },
  })
}

// Update Attendance Record
export function useUpdateAttendanceRecord() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async ({ id, updates }: { 
      id: string
      updates: {
        checkIn?: string
        checkOut?: string
        checkInTime?: string
        checkOutTime?: string
        status?: string
        notes?: string
        location?: string
      }
    }) => {
      const response = await apiClient.updateAttendanceRecord(id, updates)
      if (!response.success) {
        throw new Error(response.message || t("attendance.edit.toast_failed", "Failed to update attendance record"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all attendance queries
      queryClient.invalidateQueries({ queryKey: attendanceKeys.all })
      toast.success(t("attendance.edit.toast_updated", "Attendance record updated successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("attendance.edit.toast_failed", "Failed to update attendance record"))
    },
  })
}

export function useCreateAttendanceRecord() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (data: {
      userId: string;
      date: string;
      checkIn?: string;
      checkOut?: string;
      status?: string;
    }) => {
      const response = await apiClient.createAttendanceRecord(data)
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_create", "Failed to create attendance record"))
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: attendanceKeys.all })
      toast.success(t("attendance.toast.create_success", "Attendance record created successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("attendance.failed_create", "Failed to create attendance record"))
    },
  })
}

// Delete Attendance Record
export function useDeleteAttendanceRecord() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteAttendanceRecord(id)
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_delete", "Failed to delete attendance record"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all attendance queries
      queryClient.invalidateQueries({ queryKey: attendanceKeys.all })
      toast.success(t("attendance.toast.delete_success", "Attendance record deleted successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("attendance.failed_delete", "Failed to delete attendance record"))
    },
  })
}

// Leave Requests Query
export function useLeaveRequests(query: {
  page?: number
  limit?: number
  userId?: string
  status?: string
  leaveType?: string
  dateFrom?: string
  dateTo?: string
} = {}) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: attendanceKeys.leaveRequestsList(query),
    queryFn: async () => {
      const response = await apiClient.getLeaveRequests(query)
      if (!response.success) {
        throw new Error(response.message || t("leave.failed_fetch", "Failed to fetch leave requests"))
      }
      return response.data || []
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchOnWindowFocus: true,
  })
}

// User's Leave Requests
export function useUserLeaveRequests(userId: string, query: {
  page?: number
  limit?: number
  status?: string
  leaveType?: string
} = {}) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: attendanceKeys.userLeaveRequests(userId),
    queryFn: async () => {
      const response = await apiClient.getUserLeaveRequests(userId, query)
      if (!response.success) {
        throw new Error(response.message || t("leave.failed_fetch", "Failed to fetch user leave requests"))
      }
      return response.data || []
    },
    enabled: !!userId,
    staleTime: 2 * 60 * 1000, // 2 minutes
  })
}

// Create Leave Request
export function useCreateLeaveRequest() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (data: {
      leaveType: string
      startDate: string
      endDate: string
      reason: string
      isHalfDay?: boolean
      notes?: string
    }) => {
      const response = await apiClient.createLeaveRequest(data)
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.create_failed", "Failed to create leave request"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all leave request queries
      queryClient.invalidateQueries({ queryKey: attendanceKeys.leaveRequests() })
      toast.success(t("leave.toast.create_success", "Leave request created successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.create_failed", "Failed to create leave request"))
    },
  })
}

// Update Leave Request
export function useUpdateLeaveRequest() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async ({ id, updates }: { 
      id: string
      updates: {
        status?: string
        reason?: string
        notes?: string
        approvedBy?: string
        approvedAt?: string
      }
    }) => {
      const response = await apiClient.updateLeaveRequest(id, updates)
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.update_failed", "Failed to update leave request"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all leave request queries
      queryClient.invalidateQueries({ queryKey: attendanceKeys.leaveRequests() })
      toast.success(t("leave.toast.update_success", "Leave request updated successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.update_failed", "Failed to update leave request"))
    },
  })
}

// Delete Leave Request
export function useDeleteLeaveRequest() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteLeaveRequest(id)
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.delete_failed", "Failed to delete leave request"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all leave request queries
      queryClient.invalidateQueries({ queryKey: attendanceKeys.leaveRequests() })
      toast.success(t("leave.toast.delete_success", "Leave request deleted successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.delete_failed", "Failed to delete leave request"))
    },
  })
}

// Approve Leave Request
export function useApproveLeaveRequest() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes?: string }) => {
      const response = await apiClient.updateLeaveRequest(id, {
        status: 'APPROVED',
        notes,
        approvedAt: new Date().toISOString()
      })
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.approve_failed", "Failed to approve leave request"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all leave request queries
      queryClient.invalidateQueries({ queryKey: attendanceKeys.leaveRequests() })
      toast.success(t("leave.toast.approve_success", "Leave request approved successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.approve_failed", "Failed to approve leave request"))
    },
  })
}

// Reject Leave Request
export function useRejectLeaveRequest() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await apiClient.updateLeaveRequest(id, {
        status: 'REJECTED',
        notes: reason,
        approvedAt: new Date().toISOString()
      })
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.reject_failed", "Failed to reject leave request"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all leave request queries
      queryClient.invalidateQueries({ queryKey: attendanceKeys.leaveRequests() })
      toast.success(t("leave.toast.reject_success", "Leave request rejected successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.reject_failed", "Failed to reject leave request"))
    },
  })
}

// Attendance Rules Query (moved to end of file to avoid duplication)

// Utility function to invalidate all attendance data
export function useInvalidateAttendance() {
  const queryClient = useQueryClient()
  
  return () => {
    queryClient.invalidateQueries({ queryKey: attendanceKeys.all })
  }
}

// Attendance Summary for Dashboard with rules validation
export function useAttendanceSummary(query: {
  startDate?: string
  endDate?: string
} = {}) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: [...attendanceKeys.all, 'summary', query],
    queryFn: async () => {
      const response = await apiClient.getAttendanceSummary(query)
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_stats", "Failed to fetch attendance summary"))
      }
      return response.data
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  })
}

// Overtime Calculation
export function useOvertimeCalculation(query: {
  startDate?: string
  endDate?: string
  hourlyRate: number
}) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: [...attendanceKeys.all, 'overtime', query],
    queryFn: async () => {
      const response = await apiClient.getOvertimeCalculation(query)
      if (!response.success) {
        throw new Error(response.message || t("overtime.failed_fetch", "Failed to fetch overtime calculation"))
      }
      return response.data
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: !!query.hourlyRate && query.hourlyRate > 0
  })
}

// Attendance Rules
export function useAttendanceRules() {
  const { t } = useTranslation()
  return useQuery({
    queryKey: [...attendanceKeys.all, 'rules'],
    queryFn: async () => {
      const response = await apiClient.getAttendanceRules()
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_load_rules", "Failed to fetch attendance rules"))
      }
      return response.data
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

// Update Attendance Rules
export function useUpdateAttendanceRules() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (rules: any) => {
      const response = await apiClient.updateAttendanceRules(rules)
      if (!response.success) {
        throw new Error(response.message || t("attendance.toast.rules_update_failed", "Failed to update attendance rules"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all attendance queries
      queryClient.invalidateQueries({ queryKey: attendanceKeys.all })
      toast.success(t("attendance.toast.rules_updated", "Attendance rules updated successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("attendance.toast.rules_update_failed", "Failed to update attendance rules"))
    },
  })
}
