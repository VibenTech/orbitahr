"use client"

import { useQuery, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { useTranslation } from 'react-i18next';
import { apiClient } from "@/lib/api"
import { toast } from "sonner"

/** Keeps balances, stats, requests, calendar, and holidays in sync when navigating leave UI */
const LEAVE_QUERY_STALE_MS = 2 * 60 * 1000 // 2 minutes

// Query Keys
export const leaveKeys = {
  all: ['leave'] as const,
  requests: () => [...leaveKeys.all, 'requests'] as const,
  requestsList: (filters: any) => [...leaveKeys.requests(), { filters }] as const,
  userRequests: (userId: string) => [...leaveKeys.all, 'userRequests', userId] as const,
  userRequestsList: (userId: string, filters: any) => [...leaveKeys.userRequests(userId), { filters }] as const,
  stats: () => [...leaveKeys.all, 'stats'] as const,
  holidays: () => [...leaveKeys.all, 'holidays'] as const,
  holidaysList: (filters: any) => [...leaveKeys.holidays(), { filters }] as const,
  leaveTypes: () => [...leaveKeys.all, 'leaveTypes'] as const,
  leaveBalances: (userId: string) => [...leaveKeys.all, 'leaveBalances', userId] as const,
  teamRequests: (managerId: string) => [...leaveKeys.all, 'teamRequests', managerId] as const,
  teamRequestsList: (managerId: string, filters: any) => [...leaveKeys.teamRequests(managerId), { filters }] as const,
}

/** Narrow invalidation for mutations: lists/stats/analytics instead of wiping `leaveKeys.all`. */
function invalidateLeaveAffectedQueries(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: leaveKeys.requests() })
  queryClient.invalidateQueries({ queryKey: leaveKeys.stats() })
  queryClient.invalidateQueries({ queryKey: ['leave', 'userRequests'], exact: false })
  queryClient.invalidateQueries({ queryKey: ['leave', 'teamRequests'], exact: false })
  queryClient.invalidateQueries({ queryKey: ['leave', 'leaveBalances'], exact: false })
  queryClient.invalidateQueries({ queryKey: [...leaveKeys.all, 'calendar'], exact: false })
  queryClient.invalidateQueries({ queryKey: [...leaveKeys.all, 'analytics'], exact: false })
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
  managerId?: string
} = {}) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveKeys.requestsList(query),
    queryFn: async () => {
      const response = await apiClient.getLeaveRequests(query)
      if (!response.success) {
        throw new Error(response.message || t("leave.errors.fetch_requests_failed", "Failed to fetch leave requests"))
      }
      return response.data || []
    },
    staleTime: LEAVE_QUERY_STALE_MS,
    refetchOnWindowFocus: true,
  })
}

// User's Leave Requests
export function useUserLeaveRequests(userId: string, query: {
  page?: number
  limit?: number
  status?: string
  leaveType?: string
  dateFrom?: string
  dateTo?: string
} = {}) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveKeys.userRequestsList(userId, query),
    queryFn: async () => {
      const response = await apiClient.getUserLeaveRequests(userId, query)
      if (!response.success) {
        throw new Error(response.message || t("leave.errors.fetch_user_requests_failed", "Failed to fetch user leave requests"))
      }
      return response.data || []
    },
    enabled: !!userId,
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}

// Team Leave Requests (for managers)
export function useTeamLeaveRequests(managerId: string, query: {
  page?: number
  limit?: number
  status?: string
  leaveType?: string
  dateFrom?: string
  dateTo?: string
} = {}) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveKeys.teamRequestsList(managerId, query),
    queryFn: async () => {
      const response = await apiClient.getTeamLeaveRequests(managerId, query)
      if (!response.success) {
        throw new Error(response.message || t("leave.errors.fetch_team_requests_failed", "Failed to fetch team leave requests"))
      }
      return response.data || []
    },
    enabled: !!managerId,
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}

// Leave Statistics
export function useLeaveStats(query: {
  userId?: string
  dateFrom?: string
  dateTo?: string
  period?: 'week' | 'month' | 'year'
} = {}) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveKeys.stats(),
    queryFn: async () => {
      const response = await apiClient.getLeaveStats(query)
      if (!response.success) {
        throw new Error(response.message || t("leave.errors.fetch_stats_failed", "Failed to fetch leave stats"))
      }
      return response.data
    },
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}

// Public Holidays
export function usePublicHolidays(query: {
  year?: number
  month?: number
  isActive?: boolean
} = {}) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveKeys.holidaysList(query),
    queryFn: async () => {
      const response = await apiClient.getHolidays(query)
      if (!response.success) {
        throw new Error(response.message || t("leave.errors.fetch_holidays_failed", "Failed to fetch public holidays"))
      }
      return response.data || []
    },
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}

// Leave Types
export function useLeaveTypes() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveKeys.leaveTypes(),
    queryFn: async () => {
      const response = await apiClient.getLeaveTypes()
      if (!response.success) {
        throw new Error(response.message || t("leave.errors.fetch_types_failed", "Failed to fetch leave types"))
      }
      return response.data || []
    },
    staleTime: 30 * 60 * 1000, // 30 minutes (rarely change)
  })
}

// Leave Balances
export function useLeaveBalances(userId: string) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveKeys.leaveBalances(userId),
    queryFn: async () => {
      const response = await apiClient.getLeaveBalances(userId)
      if (!response.success) {
        throw new Error(response.message || t("leave.errors.fetch_balances_failed", "Failed to fetch leave balances"))
      }
      return response.data
    },
    enabled: !!userId,
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}

// Create Leave Request
export function useCreateLeaveRequest() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (data: {
      leaveType: string
      startDate: string
      endDate: string
      reason: string
      isHalfDay?: boolean
      halfDayType?: 'first_half' | 'second_half'
      unit?: 'DAY' | 'HOUR'
      dayPortion?: number
      hours?: number
      attachmentUrl?: string
      attachmentName?: string
      notes?: string
      emergencyContact?: string
    }) => {
      const response = await apiClient.createLeaveRequest(data)
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.error_create", "Failed to create leave request"))
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success(t("leave.toast.success_create", "Leave request created successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.error_create", "Failed to create leave request"))
    },
  })
}

// Update Leave Request
export function useUpdateLeaveRequest() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, updates }: { 
      id: string
      updates: {
        status?: string
        reason?: string
        notes?: string
        approvedBy?: string
        approvedAt?: string
        rejectedReason?: string
      }
    }) => {
      const response = await apiClient.updateLeaveRequest(id, updates)
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.error_update", "Failed to update leave request"))
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success(t("leave.toast.success_update", "Leave request updated successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.error_update", "Failed to update leave request"))
    },
  })
}

// Delete Leave Request
export function useDeleteLeaveRequest() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteLeaveRequest(id)
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.error_delete", "Failed to delete leave request"))
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success(t("leave.toast.success_delete", "Leave request deleted successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.error_delete", "Failed to delete leave request"))
    },
  })
}

// Approve Leave Request
export function useApproveLeaveRequest() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, comments }: { 
      id: string
      comments?: string
    }) => {
      const response = await apiClient.approveLeaveRequest(id, { comments })
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.error_approve", "Failed to approve leave request"))
      }
      return response.data
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.error_approve", "Failed to approve leave request"))
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success(t("leave.toast.success_approve", "Leave request approved successfully!"))
    },
  })
}

// Reject Leave Request
export function useRejectLeaveRequest() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, rejectionReason }: { 
      id: string
      rejectionReason: string
    }) => {
      const response = await apiClient.rejectLeaveRequest(id, { rejectionReason })
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.error_reject", "Failed to reject leave request"))
      }
      return response.data
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.error_reject", "Failed to reject leave request"))
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success(t("leave.toast.success_reject", "Leave request rejected successfully!"))
    },
  })
}

// Bulk Approve Leave Requests
export function useBulkApproveLeaveRequests() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ ids, approvedBy, notes }: { 
      ids: string[]
      approvedBy: string
      notes?: string
    }) => {
      const response = await apiClient.bulkApproveLeaveRequests(ids, { approvedBy, notes })
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.error_bulk_approve", "Failed to bulk approve leave requests"))
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success(t("leave.toast.success_bulk_approve", "Leave requests approved successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.error_bulk_approve", "Failed to bulk approve leave requests"))
    },
  })
}

// Bulk Reject Leave Requests
export function useBulkRejectLeaveRequests() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ ids, reason, rejectedBy }: { 
      ids: string[]
      reason: string
      rejectedBy: string
    }) => {
      const response = await apiClient.bulkRejectLeaveRequests(ids, { reason, rejectedBy })
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.error_bulk_reject", "Failed to bulk reject leave requests"))
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success(t("leave.toast.success_bulk_reject", "Leave requests rejected successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.error_bulk_reject", "Failed to bulk reject leave requests"))
    },
  })
}

// Cancel Leave Request
export function useCancelLeaveRequest() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, reason }: { 
      id: string
      reason?: string
    }) => {
      const response = await apiClient.cancelLeaveRequest(id, reason)
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.error_cancel", "Failed to cancel leave request"))
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success(t("leave.toast.success_cancel", "Leave request cancelled successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.error_cancel", "Failed to cancel leave request"))
    },
  })
}


// ── Manager approval delegation ──────────────────────────────────────────────
export const leaveDelegationKey = [...leaveKeys.all, 'delegations'] as const

export function useLeaveDelegations(enabled = true) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveDelegationKey,
    queryFn: async () => {
      const res = await apiClient.getLeaveDelegations()
      if (!res.success) throw new Error(res.message || t("leave.errors.fetch_delegations_failed", "Failed to fetch delegations"))
      return res.data || []
    },
    enabled,
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}

export function useCreateLeaveDelegation() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: { delegateId: string; startDate?: string; endDate?: string }) => {
      const res = await apiClient.createLeaveDelegation(data)
      if (!res.success) throw new Error(res.message || t("leave.toast.error_add_delegate", "Failed to add delegate"))
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leaveDelegationKey })
      toast.success(t("leave.toast.success_add_delegate", "Delegate added"))
    },
    onError: (error: Error) => toast.error(error.message || t("leave.toast.error_add_delegate", "Failed to add delegate")),
  })
}

export function useDeleteLeaveDelegation() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.deleteLeaveDelegation(id)
      if (!res.success) throw new Error(res.message || t("leave.toast.error_remove_delegate", "Failed to remove delegate"))
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leaveDelegationKey })
      toast.success(t("leave.toast.success_remove_delegate", "Delegate removed"))
    },
    onError: (error: Error) => toast.error(error.message || t("leave.toast.error_remove_delegate", "Failed to remove delegate")),
  })
}

// Utility function to invalidate all leave data
export function useInvalidateLeave() {
  const queryClient = useQueryClient()
  
  return () => {
    queryClient.invalidateQueries({ queryKey: leaveKeys.all })
  }
}

// Leave Calendar Events
export function useLeaveCalendarEvents(query: {
  userId?: string
  dateFrom?: string
  dateTo?: string
  includeHolidays?: boolean
} = {}) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: [...leaveKeys.all, 'calendar', query],
    queryFn: async () => {
      const response = await apiClient.getLeaveCalendarEvents(query)
      if (!response.success) {
        throw new Error(response.message || t("leave.errors.fetch_calendar_failed", "Failed to fetch leave calendar events"))
      }
      return response.data || []
    },
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}

// Leave Request Analytics
export function useLeaveAnalytics(query: {
  userId?: string
  dateFrom?: string
  dateTo?: string
  groupBy?: 'month' | 'quarter' | 'year'
} = {}) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: [...leaveKeys.all, 'analytics', query],
    queryFn: async () => {
      const response = await apiClient.getLeaveAnalytics(query)
      if (!response.success) {
        throw new Error(response.message || t("leave.errors.fetch_analytics_failed", "Failed to fetch leave analytics"))
      }
      return response.data
    },
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}
