import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next';
import { leaveTypeApi, CreateLeaveTypeData, UpdateLeaveTypeData, LeaveTypeFilters } from '../leave-types'
import { useToast } from '@/hooks/use-toast'

// Query keys
export const leaveTypeKeys = {
  all: ['leaveTypes'] as const,
  lists: () => [...leaveTypeKeys.all, 'list'] as const,
  list: (filters: LeaveTypeFilters) => [...leaveTypeKeys.lists(), filters] as const,
  details: () => [...leaveTypeKeys.all, 'detail'] as const,
  detail: (id: string) => [...leaveTypeKeys.details(), id] as const,
  usageStats: () => [...leaveTypeKeys.all, 'usageStats'] as const,
}

// Get all leave types
export function useLeaveTypes(filters: LeaveTypeFilters = {}) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveTypeKeys.list(filters),
    queryFn: async () => {
      const response = await leaveTypeApi.getLeaveTypes(filters)
      if (!response.success) {
        throw new Error(response.message || t("leave_types.errors.fetch_failed", "Failed to fetch leave types"))
      }
      return response.data
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Get leave type by ID
export function useLeaveType(id: string) {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveTypeKeys.detail(id),
    queryFn: async () => {
      const response = await leaveTypeApi.getLeaveTypeById(id)
      if (!response.success) {
        throw new Error(response.message || t("leave_types.errors.fetch_detail_failed", "Failed to fetch leave type"))
      }
      return response.data
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Get leave type usage statistics
export function useLeaveTypeUsageStats() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: leaveTypeKeys.usageStats(),
    queryFn: async () => {
      const response = await leaveTypeApi.getLeaveTypeUsageStats()
      if (!response.success) {
        throw new Error(response.message || t("leave_types.errors.fetch_stats_failed", "Failed to fetch leave type usage stats"))
      }
      return response.data
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}

// Create leave type
export function useCreateLeaveType() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  const { toast } = useToast()
  
  return useMutation({
    mutationFn: async (data: CreateLeaveTypeData) => {
      const response = await leaveTypeApi.createLeaveType(data)
      if (!response.success) {
        throw new Error(response.message || t("leave_types.toast.error_create", "Failed to create leave type"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all leave type queries
      queryClient.invalidateQueries({ queryKey: leaveTypeKeys.all })
      toast({
        title: t("common.success", "Success"),
        description: t("leave_types.toast.success_create", "Leave type created successfully!"),
      })
    },
    onError: (error: Error) => {
      toast({
        title: t("common.error", "Error"),
        description: error.message || t("leave_types.toast.error_create", "Failed to create leave type"),
        variant: "destructive",
      })
    },
  })
}

// Update leave type
export function useUpdateLeaveType() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  const { toast } = useToast()
  
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateLeaveTypeData }) => {
      const response = await leaveTypeApi.updateLeaveType(id, data)
      if (!response.success) {
        throw new Error(response.message || t("leave_types.toast.error_update", "Failed to update leave type"))
      }
      return response.data
    },
    onSuccess: (data, variables) => {
      // Invalidate all leave type queries
      queryClient.invalidateQueries({ queryKey: leaveTypeKeys.all })
      // Update the specific leave type in cache
      queryClient.setQueryData(leaveTypeKeys.detail(variables.id), data)
      toast({
        title: t("common.success", "Success"),
        description: t("leave_types.toast.success_update", "Leave type updated successfully!"),
      })
    },
    onError: (error: Error) => {
      toast({
        title: t("common.error", "Error"),
        description: error.message || t("leave_types.toast.error_update", "Failed to update leave type"),
        variant: "destructive",
      })
    },
  })
}

// Delete leave type
export function useDeleteLeaveType() {
  const { t } = useTranslation();
  const queryClient = useQueryClient()
  const { toast } = useToast()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await leaveTypeApi.deleteLeaveType(id)
      if (!response.success) {
        throw new Error(response.message || t("leave_types.toast.error_delete", "Failed to delete leave type"))
      }
      return response.data
    },
    onSuccess: (_, id) => {
      // Invalidate all leave type queries
      queryClient.invalidateQueries({ queryKey: leaveTypeKeys.all })
      // Remove the specific leave type from cache
      queryClient.removeQueries({ queryKey: leaveTypeKeys.detail(id) })
      toast({
        title: t("common.success", "Success"),
        description: t("leave_types.toast.success_delete", "Leave type deleted successfully!"),
      })
    },
    onError: (error: Error) => {
      toast({
        title: t("common.error", "Error"),
        description: error.message || t("leave_types.toast.error_delete", "Failed to delete leave type"),
        variant: "destructive",
      })
    },
  })
}
