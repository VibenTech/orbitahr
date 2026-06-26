"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient, Currency } from "@/lib/api"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

export const currencyKeys = {
  all: ['currencies'] as const,
  list: (enabledOnly: boolean) => [...currencyKeys.all, { enabledOnly }] as const,
}

/** Fetch the tenant's currencies. Pass `true` to get only company-enabled ones. */
export function useCurrencies(enabledOnly = false) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: currencyKeys.list(enabledOnly),
    queryFn: async () => {
      const response = await apiClient.getCurrencies(enabledOnly ? { enabled: true } : {})
      if (!response.success) {
        throw new Error(response.message || t('settings.toast.fetchCurrenciesError', 'Failed to fetch currencies'))
      }
      return response.data || []
    },
    staleTime: 5 * 60 * 1000,
  })
}

/** Enable/disable a currency or set it as the company default (ADMIN only). */
export function useUpdateCurrency() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: { isEnabled?: boolean; isDefault?: boolean } }) => {
      const response = await apiClient.updateCurrency(id, updates)
      if (!response.success) {
        throw new Error(response.message || t('settings.toast.updateCurrencyError', 'Failed to update currency'))
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: currencyKeys.all })
      toast.success(t('settings.toast.updateCurrencySuccess', 'Currency updated successfully!'))
    },
    onError: (error: Error) => {
      toast.error(error.message || t('settings.toast.updateCurrencyError', 'Failed to update currency'))
    },
  })
}

export type { Currency }
