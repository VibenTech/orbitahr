"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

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
  const { t } = useTranslation()
  return useQuery({
    queryKey: payrollKeys.payrollsList(query),
    queryFn: async () => {
      const response = await apiClient.getPayrolls(query)
      if (!response.success) {
        throw new Error(response.message || t("payroll.failed_fetch", "Failed to fetch payrolls"))
      }
      return {
        items: Array.isArray(response.data) ? response.data : (response.data?.items || []),
        pagination: response.pagination || {},
      }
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
  const { t } = useTranslation()
  return useQuery({
    queryKey: payrollKeys.userPayrollsList(userId, query),
    queryFn: async () => {
      const response = await apiClient.getPayrolls({ ...query, userId })
      if (!response.success) {
        throw new Error(response.message || t("payroll.failed_fetch_user", "Failed to fetch user payrolls"))
      }
      return {
        items: Array.isArray(response.data) ? response.data : (response.data?.items || []),
        pagination: response.pagination || {},
      }
    },
    enabled: !!userId,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: true,
  })
}

// Single Payroll
export function usePayroll(id: string) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: payrollKeys.payroll(id),
    queryFn: async () => {
      const response = await apiClient.getPayrollById(id)
      if (!response.success) {
        throw new Error(response.message || t("payroll.failed_fetch_single", "Failed to fetch payroll"))
      }
      return response.data
    },
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Payroll Statistics
export function usePayrollStats(year?: number) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: [...payrollKeys.stats(), { year }],
    queryFn: async () => {
      const response = await apiClient.getPayrollStats(year)
      if (!response.success) {
        throw new Error(response.message || t("payroll.failed_fetch_stats", "Failed to fetch payroll statistics"))
      }
      return response.data
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Create Payroll
export function useCreatePayroll() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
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
        throw new Error(response.message || t("payroll.toast.create_failed", "Failed to create payroll"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all payroll queries to trigger auto-refresh
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      toast.success(t("payroll.toast.create_success", "Payroll created successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("payroll.toast.create_failed", "Failed to create payroll"))
    },
  })
}

// Update Payroll
export function useUpdatePayroll() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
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
        throw new Error(response.message || t("payroll.toast.update_failed", "Failed to update payroll"))
      }
      return response.data
    },
    onSuccess: (data, variables) => {
      // Invalidate all payroll queries
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      // Update the specific payroll in cache
      queryClient.setQueryData(payrollKeys.payroll(variables.id), data)
      toast.success(t("payroll.toast.update_success", "Payroll updated successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("payroll.toast.update_failed", "Failed to update payroll"))
    },
  })
}

// Delete Payroll
export function useDeletePayroll() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.deletePayroll(id)
      if (!response.success) {
        throw new Error(response.message || t("payroll.toast.delete_failed", "Failed to delete payroll"))
      }
      return response.data
    },
    onSuccess: (data, id) => {
      // Invalidate all payroll queries
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      // Remove the specific payroll from cache
      queryClient.removeQueries({ queryKey: payrollKeys.payroll(id) })
      toast.success(t("payroll.toast.delete_success", "Payroll deleted successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("payroll.toast.delete_failed", "Failed to delete payroll"))
    },
  })
}

// Bulk Process Payrolls
export function useBulkProcessPayrolls() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (payrollIds: string[]) => {
      const response = await apiClient.bulkProcessPayrolls(payrollIds)
      if (!response.success) {
        throw new Error(response.message || t("payroll.toast.bulk_process_failed", "Failed to bulk process payrolls"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all payroll queries to trigger auto-refresh
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      toast.success(t("payroll.toast.bulk_process_success", "Payrolls processed successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("payroll.toast.bulk_process_failed", "Failed to bulk process payrolls"))
    },
  })
}

// Bulk Pay Payrolls
export function useBulkPayPayrolls() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (payrollIds: string[]) => {
      const response = await apiClient.bulkPayPayrolls(payrollIds)
      if (!response.success) {
        throw new Error(response.message || t("payroll.toast.bulk_pay_failed", "Failed to bulk pay payrolls"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all payroll queries to trigger auto-refresh
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      toast.success(t("payroll.toast.bulk_pay_success", "Payrolls marked as paid successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("payroll.toast.bulk_pay_failed", "Failed to bulk pay payrolls"))
    },
  })
}

export function useSendPayrollEmail() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (payrollId: string) => {
      const response = await apiClient.sendPayrollEmail(payrollId)
      if (!response.success) {
        throw new Error(response.message || t("payroll.toast.email_failed", "Failed to send payroll email"))
      }
      return response.data
    },
    onSuccess: (data) => {
      toast.success(t("payroll.toast.email_success", { defaultValue: "Payroll email sent to {{recipient}}", recipient: data.recipient }))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("payroll.toast.email_failed", "Failed to send payroll email"))
    },
  })
}

export function useGeneratePayrolls() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.generatePayrolls()
      if (!response.success) {
        throw new Error(response.message || t("payroll.toast.generate_failed", "Failed to generate payrolls"))
      }
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      toast.success(t("payroll.toast.generate_success", { defaultValue: "Generated {{generated}} payroll records for {{month}}/{{year}}", generated: data.generated, month: data.month, year: data.year }))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("payroll.toast.generate_failed", "Failed to generate payrolls"))
    },
  })
}

export function useProcessPayrolls() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.processPayrolls()
      if (!response.success) {
        throw new Error(response.message || t("payroll.toast.process_failed", "Failed to process payrolls"))
      }
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: payrollKeys.all })
      toast.success(t("payroll.toast.process_success", { defaultValue: "Processed {{processed}} payrolls and sent {{emailsSent}} emails", processed: data.processed, emailsSent: data.emailsSent }))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("payroll.toast.process_failed", "Failed to process payrolls"))
    },
  })
}
