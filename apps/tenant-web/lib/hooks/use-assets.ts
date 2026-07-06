'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next';
import { apiClient } from '@/lib/api'
import { toast } from 'sonner'

export const assetKeys = {
  all: ['assets'] as const,
  lists: () => [...assetKeys.all, 'list'] as const,
  list: (filters: object) => [...assetKeys.lists(), filters] as const,
  detail: (id: string) => [...assetKeys.all, 'detail', id] as const,
  stats: () => [...assetKeys.all, 'stats'] as const,
  categories: () => [...assetKeys.all, 'categories'] as const,
}

export function useAssets(filters: {
  search?: string;
  status?: string;
  category?: string;
  assignedToId?: string;
  page?: number;
  limit?: number;
} = {}) {
  return useQuery({
    queryKey: assetKeys.list(filters),
    queryFn: () => apiClient.getAssets(filters),
  })
}

export function useAsset(id: string) {
  return useQuery({
    queryKey: assetKeys.detail(id),
    queryFn: () => apiClient.getAsset(id),
    enabled: !!id,
  })
}

export function useAssetStats(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: assetKeys.stats(),
    queryFn: () => apiClient.getAssetStats(),
    ...options,
  })
}

export function useAssetCategories() {
  return useQuery({
    queryKey: assetKeys.categories(),
    queryFn: () => apiClient.getAssetCategories(),
  })
}

export function useCreateAsset() {
  const { t } = useTranslation();
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Parameters<typeof apiClient.createAsset>[0]) => apiClient.createAsset(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetKeys.lists() })
      qc.invalidateQueries({ queryKey: assetKeys.stats() })
      toast.success(t("assets.toast.success_create", "Asset created successfully"))
    },
    onError: (err: any) => {
      toast.error(err?.message ?? t("assets.toast.error_create", "Failed to create asset"))
    },
  })
}

export function useUpdateAsset() {
  const { t } = useTranslation();
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof apiClient.updateAsset>[1] }) =>
      apiClient.updateAsset(id, data),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: assetKeys.lists() })
      qc.invalidateQueries({ queryKey: assetKeys.detail(vars.id) })
      qc.invalidateQueries({ queryKey: assetKeys.stats() })
      toast.success(t("assets.toast.success_update", "Asset updated successfully"))
    },
    onError: (err: any) => {
      toast.error(err?.message ?? t("assets.toast.error_update", "Failed to update asset"))
    },
  })
}

export function useAssignAsset() {
  const { t } = useTranslation();
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { assignedToId: string; notes?: string } }) =>
      apiClient.assignAsset(id, data),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: assetKeys.lists() })
      qc.invalidateQueries({ queryKey: assetKeys.detail(vars.id) })
      qc.invalidateQueries({ queryKey: assetKeys.stats() })
      toast.success(t("assets.toast.success_assign", "Asset assigned successfully"))
    },
    onError: (err: any) => {
      toast.error(err?.message ?? t("assets.toast.error_assign", "Failed to assign asset"))
    },
  })
}

export function useUnassignAsset() {
  const { t } = useTranslation();
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) => apiClient.unassignAsset(id, notes),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: assetKeys.lists() })
      qc.invalidateQueries({ queryKey: assetKeys.detail(vars.id) })
      qc.invalidateQueries({ queryKey: assetKeys.stats() })
      toast.success(t("assets.toast.success_unassign", "Asset unassigned successfully"))
    },
    onError: (err: any) => {
      toast.error(err?.message ?? t("assets.toast.error_unassign", "Failed to unassign asset"))
    },
  })
}

export function useDeleteAsset() {
  const { t } = useTranslation();
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiClient.deleteAsset(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: assetKeys.lists() })
      qc.invalidateQueries({ queryKey: assetKeys.stats() })
      toast.success(t("assets.toast.success_delete", "Asset deleted successfully"))
    },
    onError: (err: any) => {
      toast.error(err?.message ?? t("assets.toast.error_delete", "Failed to delete asset"))
    },
  })
}
