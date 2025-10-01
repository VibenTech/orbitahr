"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"

// Query Keys
export const payrollKeys = {
  all: ['payroll'] as const,
  payrolls: () => [...payrollKeys.all, 'payrolls'] as const,
  payrollsList: (filters: any) => [...payrollKeys.payrolls(), { filters }] as const,
  payroll: (id: string) => [...payrollKeys.all, 'payroll', id] as const,
  stats: () => [...payrollKeys.all, 'stats'] as const,
  userPayrolls: (userId: string) => [...payrollKeys.all, 'userPayrolls', userId] as const,
  userPayrollsList: (userId: string, filters: any) => [...payrollKeys.userPayrolls(userId), { filters }] as const,
}

// Payroll Queries
export function usePayrolls(query: {
  userId?: string
  month?: number
  year?: number
  status?: string
  departmentId?: string
  managerId?: string
  page?: number
  limit?: number
} = {}) {
  return useQuery({
    queryKey: payrollKeys.payrollsList(query),
    queryFn: async () => {
      const response = await apiClient.getPayrolls(query)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch payrolls')
      }
      // Handle both array response and paginated response
      if (Array.isArray(response.data)) {
        return { items: response.data, pagination: {} }
      }
      return response.data || { items: [], pagination: {} }
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchOnWindowFocus: true,
  })
}

// User's Payrolls
export function useUserPayrolls(userId: string, query: {
  month?: number
  year?: number
  status?: string
  page?: number
  limit?: number
} = {}) {
  return useQuery({
    queryKey: payrollKeys.userPayrollsList(userId, query),
    queryFn: async () => {
      const response = await apiClient.getPayrolls({ ...query, userId })
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch user payrolls')
      }
      // Handle both array response and paginated response
      if (Array.isArray(response.data)) {
        return { items: response.data, pagination: {} }
      }
      return response.data || { items: [], pagination: {} }
    },
    enabled: !!userId,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  })
}

// Single Payroll
export function usePayroll(id: string) {
  return useQuery({
    queryKey: payrollKeys.payroll(id),
    queryFn: async () => {
      const response = await apiClient.getPayrollById(id)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch payroll')
      }
      return response.data
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Payroll Statistics
export function usePayrollStats(year?: number) {
  return useQuery({
    queryKey: [...payrollKeys.stats(), { year }],
    queryFn: async () => {
      const response = await apiClient.getPayrollStats(year)
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch payroll statistics')
      }
      return response.data
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Create Payroll
export function useCreatePayroll() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (payrollData: {
      userId: string
      month: number
      year: number
      baseSalary: number
      allowances?: number
      deductions?: number
      overtime?: number
      bonus?: number
    }) => {
      const response = await apiClient.createPayroll(payrollData)
      if (!response.success) {
        throw new Error(response.message || 'Failed to create payroll')
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all payroll queries to trigger auto-refresh
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      toast.success('Payroll created successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create payroll')
    },
  })
}

// Update Payroll
export function useUpdatePayroll() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async ({ id, updates }: { 
      id: string
      updates: {
        baseSalary?: number
        allowances?: number
        deductions?: number
        overtime?: number
        bonus?: number
        status?: 'PENDING' | 'PROCESSED' | 'PAID'
      }
    }) => {
      const response = await apiClient.updatePayroll(id, updates)
      if (!response.success) {
        throw new Error(response.message || 'Failed to update payroll')
      }
      return response.data
    },
    onSuccess: (data, variables) => {
      // Invalidate all payroll queries
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      // Update the specific payroll in cache
      queryClient.setQueryData(payrollKeys.payroll(variables.id), data)
      toast.success('Payroll updated successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update payroll')
    },
  })
}

// Delete Payroll
export function useDeletePayroll() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deletePayroll(id)
      if (!response.success) {
        throw new Error(response.message || 'Failed to delete payroll')
      }
      return response.data
    },
    onSuccess: (data, id) => {
      // Invalidate all payroll queries
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      // Remove the specific payroll from cache
      queryClient.removeQueries({ queryKey: payrollKeys.payroll(id) })
      toast.success('Payroll deleted successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to delete payroll')
    },
  })
}

// Bulk Process Payrolls
export function useBulkProcessPayrolls() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (payrollIds: string[]) => {
      const response = await apiClient.bulkProcessPayrolls(payrollIds)
      if (!response.success) {
        throw new Error(response.message || 'Failed to bulk process payrolls')
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all payroll queries to trigger auto-refresh
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      toast.success('Payrolls processed successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to bulk process payrolls')
    },
  })
}

// Bulk Pay Payrolls
export function useBulkPayPayrolls() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (payrollIds: string[]) => {
      const response = await apiClient.bulkPayPayrolls(payrollIds)
      if (!response.success) {
        throw new Error(response.message || 'Failed to bulk pay payrolls')
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all payroll queries to trigger auto-refresh
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      toast.success('Payrolls marked as paid successfully!')
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to bulk pay payrolls')
    },
  })
}

export function useSendPayrollEmail() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async (payrollId: string) => {
      const response = await apiClient.sendPayrollEmail(payrollId)
      if (!response.success) {
        throw new Error(response.message || 'Failed to send payroll email')
      }
      return response.data
    },
    onSuccess: (data) => {
      toast.success(`Payroll email sent to ${data.recipient}`)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to send payroll email')
    },
  })
}

export function useGeneratePayrolls() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.generatePayrolls()
      if (!response.success) {
        throw new Error(response.message || 'Failed to generate payrolls')
      }
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      toast.success(`Generated ${data.generated} payroll records for ${data.month}/${data.year}`)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to generate payrolls')
    },
  })
}

export function useProcessPayrolls() {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.processPayrolls()
      if (!response.success) {
        throw new Error(response.message || 'Failed to process payrolls')
      }
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      toast.success(`Processed ${data.processed} payrolls and sent ${data.emailsSent} emails`)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to process payrolls')
    },
  })
}
