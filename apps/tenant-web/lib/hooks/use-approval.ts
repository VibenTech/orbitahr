"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  return useQuery({
    queryKey: approvalKeys.pending(),
    queryFn: async () => {
      const response = await apiClient.getPendingApprovals()
      if (!response.success) {
        throw new Error(response.message || t("approval.errors.fetch_pending_failed", "Failed to fetch pending approvals"))
      }
      return response.data || []
    },
    staleTime: 30 * 1000, // 30 seconds
    refetchOnWindowFocus: true,
  })
}

// Get approval statistics
export function useApprovalStats() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: approvalKeys.stats(),
    queryFn: async () => {
      const response = await apiClient.getApprovalStats()
      if (!response.success) {
        throw new Error(response.message || t("approval.errors.fetch_stats_failed", "Failed to fetch approval statistics"))
      }
      return response.data
    },
    staleTime: 1 * 60 * 1000, // 1 minute
  })
}

// Get attendances by approval status
export function useAttendancesByStatus(status: 'PENDING' | 'APPROVED' | 'REJECTED') {
  const { t } = useTranslation();
  return useQuery({
    queryKey: approvalKeys.byStatus(status),
    queryFn: async () => {
      const response = await apiClient.getAttendancesByStatus(status)
      if (!response.success) {
        throw new Error(response.message || t("approval.errors.fetch_by_status_failed", "Failed to fetch attendances by status"))
      }
      return response.data || []
    },
    staleTime: 30 * 1000, // 30 seconds
    refetchOnWindowFocus: true,
  })
}

// Approve single attendance
export function useApproveAttendance() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ attendanceId, notes }: { attendanceId: string; notes?: string }) => {
      const response = await apiClient.approveAttendance(attendanceId, notes)
      if (!response.success) {
        throw new Error(response.message || t("approval.toast.error_approve", "Failed to approve attendance"))
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all })
      toast.success(t("approval.toast.success_approve", "Attendance approved successfully"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("approval.toast.error_approve", "Failed to approve attendance"))
    }
  })
}

// Reject single attendance
export function useRejectAttendance() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ attendanceId, notes }: { attendanceId: string; notes?: string }) => {
      const response = await apiClient.rejectAttendance(attendanceId, notes)
      if (!response.success) {
        throw new Error(response.message || t("approval.toast.error_reject", "Failed to reject attendance"))
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all })
      toast.success(t("approval.toast.success_reject", "Attendance rejected successfully"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("approval.toast.error_reject", "Failed to reject attendance"))
    }
  })
}

// Bulk approve attendances
export function useBulkApprove() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ attendanceIds, notes }: { attendanceIds: string[]; notes?: string }) => {
      const response = await apiClient.bulkApprove(attendanceIds, notes)
      if (!response.success) {
        throw new Error(response.message || t("approval.toast.error_bulk_approve", "Failed to bulk approve attendances"))
      }
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all })
      toast.success(t("approval.toast.success_bulk_approve", { count: data.count || 0, defaultValue: "{{count}} attendances approved successfully" }))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("approval.toast.error_bulk_approve", "Failed to bulk approve attendances"))
    }
  })
}

// Bulk reject attendances
export function useBulkReject() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ attendanceIds, notes }: { attendanceIds: string[]; notes?: string }) => {
      const response = await apiClient.bulkReject(attendanceIds, notes)
      if (!response.success) {
        throw new Error(response.message || t("approval.toast.error_bulk_reject", "Failed to bulk reject attendances"))
      }
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: approvalKeys.all })
      toast.success(t("approval.toast.success_bulk_reject", { count: data.count || 0, defaultValue: "{{count}} attendances rejected successfully" }))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("approval.toast.error_bulk_reject", "Failed to bulk reject attendances"))
    }
  })
}
