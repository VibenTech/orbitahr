"use client"

import { useQuery, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query"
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
  return useQuery({
    queryKey: leaveKeys.requestsList(query),
    queryFn: async () => {
      const response = await apiClient.getLeaveRequests(query)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch leave requests')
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
  return useQuery({
    queryKey: leaveKeys.userRequestsList(userId, query),
    queryFn: async () => {
      const response = await apiClient.getUserLeaveRequests(userId, query)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch user leave requests')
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
  return useQuery({
    queryKey: leaveKeys.teamRequestsList(managerId, query),
    queryFn: async () => {
      const response = await apiClient.getTeamLeaveRequests(managerId, query)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch team leave requests')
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
  return useQuery({
    queryKey: leaveKeys.stats(),
    queryFn: async () => {
      const response = await apiClient.getLeaveStats(query)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch leave stats')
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
  return useQuery({
    queryKey: leaveKeys.holidaysList(query),
    queryFn: async () => {
      const response = await apiClient.getHolidays(query)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch public holidays')
      }
      return response.data || []
    },
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}

// Leave Types
export function useLeaveTypes() {
  return useQuery({
    queryKey: leaveKeys.leaveTypes(),
    queryFn: async () => {
      const response = await apiClient.getLeaveTypes()
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch leave types')
      }
      return response.data || []
    },
    staleTime: 30 * 60 * 1000, // 30 minutes (rarely change)
  })
}

// Leave Balances
export function useLeaveBalances(userId: string) {
  return useQuery({
    queryKey: leaveKeys.leaveBalances(userId),
    queryFn: async () => {
      const response = await apiClient.getLeaveBalances(userId)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch leave balances')
      }
      return response.data
    },
    enabled: !!userId,
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}

// Create Leave Request
export function useCreateLeaveRequest() {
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
        throw new Error(response.message || 'Failed to create leave request')
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success('Leave request created successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create leave request')
    },
  })
}

// Update Leave Request
export function useUpdateLeaveRequest() {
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
        throw new Error(response.message || 'Failed to update leave request')
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success('Leave request updated successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update leave request')
    },
  })
}

// Delete Leave Request
export function useDeleteLeaveRequest() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deleteLeaveRequest(id)
      if (!response.success) {
        throw new Error(response.message || 'Failed to delete leave request')
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success('Leave request deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete leave request')
    },
  })
}

// Approve Leave Request
export function useApproveLeaveRequest() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, comments }: { 
      id: string
      comments?: string
    }) => {
      const response = await apiClient.approveLeaveRequest(id, { comments })
      if (!response.success) {
        throw new Error(response.message || 'Failed to approve leave request')
      }
      return response.data
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to approve leave request')
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success('Leave request approved successfully!')
    },
  })
}

// Reject Leave Request
export function useRejectLeaveRequest() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, rejectionReason }: { 
      id: string
      rejectionReason: string
    }) => {
      const response = await apiClient.rejectLeaveRequest(id, { rejectionReason })
      if (!response.success) {
        throw new Error(response.message || 'Failed to reject leave request')
      }
      return response.data
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to reject leave request')
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success('Leave request rejected successfully!')
    },
  })
}

// Bulk Approve Leave Requests
export function useBulkApproveLeaveRequests() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ ids, approvedBy, notes }: { 
      ids: string[]
      approvedBy: string
      notes?: string
    }) => {
      const response = await apiClient.bulkApproveLeaveRequests(ids, { approvedBy, notes })
      if (!response.success) {
        throw new Error(response.message || 'Failed to bulk approve leave requests')
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success('Leave requests approved successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to bulk approve leave requests')
    },
  })
}

// Bulk Reject Leave Requests
export function useBulkRejectLeaveRequests() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ ids, reason, rejectedBy }: { 
      ids: string[]
      reason: string
      rejectedBy: string
    }) => {
      const response = await apiClient.bulkRejectLeaveRequests(ids, { reason, rejectedBy })
      if (!response.success) {
        throw new Error(response.message || 'Failed to bulk reject leave requests')
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success('Leave requests rejected successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to bulk reject leave requests')
    },
  })
}

// Cancel Leave Request
export function useCancelLeaveRequest() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, reason }: { 
      id: string
      reason?: string
    }) => {
      const response = await apiClient.cancelLeaveRequest(id, reason)
      if (!response.success) {
        throw new Error(response.message || 'Failed to cancel leave request')
      }
      return response.data
    },
    onSuccess: () => {
      invalidateLeaveAffectedQueries(queryClient)
      toast.success('Leave request cancelled successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to cancel leave request')
    },
  })
}


// ── Manager approval delegation ──────────────────────────────────────────────
export const leaveDelegationKey = [...leaveKeys.all, 'delegations'] as const

export function useLeaveDelegations(enabled = true) {
  return useQuery({
    queryKey: leaveDelegationKey,
    queryFn: async () => {
      const res = await apiClient.getLeaveDelegations()
      if (!res.success) throw new Error(res.message || 'Failed to fetch delegations')
      return res.data || []
    },
    enabled,
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}

export function useCreateLeaveDelegation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: { delegateId: string; startDate?: string; endDate?: string }) => {
      const res = await apiClient.createLeaveDelegation(data)
      if (!res.success) throw new Error(res.message || 'Failed to add delegate')
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leaveDelegationKey })
      toast.success('Delegate added')
    },
    onError: (error: Error) => toast.error(error.message || 'Failed to add delegate'),
  })
}

export function useDeleteLeaveDelegation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.deleteLeaveDelegation(id)
      if (!res.success) throw new Error(res.message || 'Failed to remove delegate')
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: leaveDelegationKey })
      toast.success('Delegate removed')
    },
    onError: (error: Error) => toast.error(error.message || 'Failed to remove delegate'),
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
  return useQuery({
    queryKey: [...leaveKeys.all, 'calendar', query],
    queryFn: async () => {
      const response = await apiClient.getLeaveCalendarEvents(query)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch leave calendar events')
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
  return useQuery({
    queryKey: [...leaveKeys.all, 'analytics', query],
    queryFn: async () => {
      const response = await apiClient.getLeaveAnalytics(query)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch leave analytics')
      }
      return response.data
    },
    staleTime: LEAVE_QUERY_STALE_MS,
  })
}
