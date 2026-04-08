"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"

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
    staleTime: 2 * 60 * 1000, // 2 minutes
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
    staleTime: 2 * 60 * 1000, // 2 minutes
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
    staleTime: 5 * 60 * 1000, // 5 minutes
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
    staleTime: 10 * 60 * 1000, // 10 minutes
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
    staleTime: 5 * 60 * 1000, // 5 minutes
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
      notes?: string
      emergencyContact?: string
    }) => {
      const response = await apiClient.createLeaveRequest(data)
      if (!response.success) {
        throw new Error(response.message || 'Failed to create leave request')
      }
      return response.data
    },
    onSuccess: (data, variables) => {
      // Invalidate all leave request queries
      queryClient.invalidateQueries({ queryKey: leaveKeys.requests() })
      queryClient.invalidateQueries({ queryKey: leaveKeys.stats() })
      queryClient.invalidateQueries({ queryKey: leaveKeys.leaveBalances('') })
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
      // Invalidate all leave request queries
      queryClient.invalidateQueries({ queryKey: leaveKeys.requests() })
      queryClient.invalidateQueries({ queryKey: leaveKeys.stats() })
      queryClient.invalidateQueries({ queryKey: leaveKeys.userRequests('') })
      queryClient.invalidateQueries({ queryKey: leaveKeys.teamRequests('') })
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
      // Invalidate all leave request queries
      queryClient.invalidateQueries({ queryKey: leaveKeys.requests() })
      queryClient.invalidateQueries({ queryKey: leaveKeys.stats() })
      queryClient.invalidateQueries({ queryKey: leaveKeys.userRequests('') })
      queryClient.invalidateQueries({ queryKey: leaveKeys.teamRequests('') })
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
    onMutate: async ({ id }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: leaveKeys.all })
      
      // Snapshot the previous value
      const previousData = queryClient.getQueriesData({ queryKey: leaveKeys.all })
      
      return { previousData }
    },
    onError: (error: Error, variables, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousData) {
        context.previousData.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data)
        })
      }
      toast.error(error.message || 'Failed to approve leave request')
    },
    onSuccess: () => {
      // Invalidate all leave request queries to trigger auto-refresh
      queryClient.invalidateQueries({ queryKey: leaveKeys.all })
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
    onMutate: async ({ id }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: leaveKeys.all })
      
      // Snapshot the previous value
      const previousData = queryClient.getQueriesData({ queryKey: leaveKeys.all })
      
      return { previousData }
    },
    onError: (error: Error, variables, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousData) {
        context.previousData.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data)
        })
      }
      toast.error(error.message || 'Failed to reject leave request')
    },
    onSuccess: () => {
      // Invalidate all leave request queries to trigger auto-refresh
      queryClient.invalidateQueries({ queryKey: leaveKeys.all })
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
      // Invalidate all leave request queries to trigger auto-refresh
      queryClient.invalidateQueries({ queryKey: leaveKeys.all })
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
      // Invalidate all leave request queries to trigger auto-refresh
      queryClient.invalidateQueries({ queryKey: leaveKeys.all })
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
      const response = await apiClient.updateLeaveRequest(id, {
        status: 'CANCELLED',
        notes: reason
      })
      if (!response.success) {
        throw new Error(response.message || 'Failed to cancel leave request')
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all leave request queries
      queryClient.invalidateQueries({ queryKey: leaveKeys.requests() })
      queryClient.invalidateQueries({ queryKey: leaveKeys.stats() })
      queryClient.invalidateQueries({ queryKey: leaveKeys.userRequests('') })
      queryClient.invalidateQueries({ queryKey: leaveKeys.teamRequests('') })
      toast.success('Leave request cancelled successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to cancel leave request')
    },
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
    staleTime: 5 * 60 * 1000, // 5 minutes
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
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

