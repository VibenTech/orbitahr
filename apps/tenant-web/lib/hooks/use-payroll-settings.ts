import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiClient } from '../api';
import { toast } from 'sonner';

// Query keys
export const payrollSettingsKeys = {
  all: ['payroll-settings'] as const,
  settings: () => [...payrollSettingsKeys.all, 'settings'] as const,
  nextPayrollDate: () => [...payrollSettingsKeys.all, 'next-payroll-date'] as const,
  generationCheck: () => [...payrollSettingsKeys.all, 'generation-check'] as const,
};

// Get payroll settings
export function usePayrollSettings() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: payrollSettingsKeys.settings(),
    queryFn: async () => {
      const response = await apiClient.getPayrollSettings();
      if (!response.success) {
        throw new Error(response.message || t("payroll_settings.errors.fetch_failed", "Failed to fetch payroll settings"));
      }
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Update payroll settings
export function useUpdatePayrollSettings() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (settings: {
      payrollCycle?: 'monthly' | 'bi-weekly' | 'weekly';
      payrollDay?: number;
      payrollDayOfWeek?: number;
      autoGeneratePayrolls?: boolean;
      notificationEnabled?: boolean;
      notificationRoles?: string[];
      emailTemplate?: string;
      defaultAllowances?: number;
      defaultDeductions?: number;
      taxRate?: number;
      socialSecurityRate?: number;
      medicareRate?: number;
      currency?: string;
    }) => {
      const response = await apiClient.updatePayrollSettings(settings);
      if (!response.success) {
        throw new Error(response.message || t("payroll_settings.toast.error_update", "Failed to update payroll settings"));
      }
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: payrollSettingsKeys.all });
      toast.success(t("payroll_settings.toast.success_update", "Payroll settings updated successfully!"));
    },
    onError: (error: Error) => {
      toast.error(error.message || t("payroll_settings.toast.error_update", "Failed to update payroll settings"));
    },
  });
}

// Get next payroll date
export function useNextPayrollDate() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: payrollSettingsKeys.nextPayrollDate(),
    queryFn: async () => {
      const response = await apiClient.getNextPayrollDate();
      if (!response.success) {
        throw new Error(response.message || t("payroll_settings.errors.fetch_next_date_failed", "Failed to fetch next payroll date"));
      }
      return response.data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// Check payroll generation
export function useCheckPayrollGeneration() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: payrollSettingsKeys.generationCheck(),
    queryFn: async () => {
      const response = await apiClient.checkPayrollGeneration();
      if (!response.success) {
        throw new Error(response.message || t("payroll_settings.errors.generation_check_failed", "Failed to check payroll generation"));
      }
      return response.data;
    },
    staleTime: 1 * 60 * 1000, // 1 minute
  });
}
