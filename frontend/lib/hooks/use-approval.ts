"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"

// Query Keys
export const approvalKeys = {
  all: ['approval'] as const,
  pending: () => [...approvalKeys.all, 'pending'] as const,
  stats: () => [...approvalKeys.all, 'stats'] as const,
  byStatus: (status: string) => [...approvalKeys.all, 'status', status] as const,
}

// Get pending approvals
export function usePendingApprovals() {
  return useQuery({
    queryKey: approvalKeys.pending(),
    queryFn: async () => {
      const response = await apiClient.getPendingApprovals()
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch pending approvals')
      }
      return response.data || []
    },
    staleTime: 30 * 1000, // 30 seconds
    refetchOnWindowFocus: true,
  })
}

// Get approval statistics
export function useApprovalStats() {
  return useQuery({
    queryKey: approvalKeys.stats(),
    queryFn: async () => {
      const response = await apiClient.getApprovalStats()
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch approval statistics')
      }
      return response.data
    },
    staleTime: 1 * 60 * 1000, // 1 minute
  })
}

// Get attendances by approval status
export function useAttendancesByStatus(status: 'PENDING' | 'APPROVED' | 'REJECTED') {
  return useQuery({
    queryKey: approvalKeys.byStatus(status),
    queryFn: async () => {
      const response = await apiClient.getAttendancesByStatus(status)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch attendances by status')
      }
      return response.data || []
    },
    staleTime: 30 * 1000, // 30 seconds
    refetchOnWindowFocus: true,
  })
}

// Approve single attendance
export function useApproveAttendance() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ attendanceId, notes }: { attendanceId: string; notes?: string }) => {
      const response = await apiClient.approveAttendance(attendanceId, notes)
      if (!response.success) {
        throw new Error(response.message || 'Failed to approve attendance')
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all })
      toast.success('Attendance approved successfully')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to approve attendance')
    }
  })
}

// Reject single attendance
export function useRejectAttendance() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ attendanceId, notes }: { attendanceId: string; notes?: string }) => {
      const response = await apiClient.rejectAttendance(attendanceId, notes)
      if (!response.success) {
        throw new Error(response.message || 'Failed to reject attendance')
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all })
      toast.success('Attendance rejected successfully')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to reject attendance')
    }
  })
}

// Bulk approve attendances
export function useBulkApprove() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ attendanceIds, notes }: { attendanceIds: string[]; notes?: string }) => {
      const response = await apiClient.bulkApprove(attendanceIds, notes)
      if (!response.success) {
        throw new Error(response.message || 'Failed to bulk approve attendances')
      }
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all })
      toast.success(`${data.count || 0} attendances approved successfully`)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to bulk approve attendances')
    }
  })
}

// Bulk reject attendances
export function useBulkReject() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ attendanceIds, notes }: { attendanceIds: string[]; notes?: string }) => {
      const response = await apiClient.bulkReject(attendanceIds, notes)
      if (!response.success) {
        throw new Error(response.message || 'Failed to bulk reject attendances')
      }
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all })
      toast.success(`${data.count || 0} attendances rejected successfully`)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to bulk reject attendances')
    }
  })
}

