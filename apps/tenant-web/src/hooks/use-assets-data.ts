"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";

// ── Types ────────────────────────────────────────────────────────────────────

export type AssetStats = {
  total: number;
  available: number;
  assigned: number;
  inRepair: number;
  retired: number;
  totalValue: number;
  totalPurchaseCost: number;
};

export type AssetAssignment = {
  id: string;
  assetId: string;
  asset: string;
  tag: string;
  category: string;
  employee: string | null;
  employeeId: string | null;
  employeeAvatar: string | null;
  department: string | null;
  assignedAt: string | null;
  expectedReturn: string | null;
  condition: string;
};

export type AssetMaintenance = {
  id: string;
  assetId: string;
  asset: string | null;
  tag: string | null;
  type: string;
  status: string;
  scheduledDate: string | null;
  scheduled: string | null;
  completedDate: string | null;
  cost: number;
  vendor: string | null;
  notes: string | null;
};

const QK = {
  stats: ["asset-stats"] as const,
  assignments: ["asset-assignments"] as const,
  maintenance: ["asset-maintenance"] as const,
};

function useInvalidateAll() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["assets"] });
    qc.invalidateQueries({ queryKey: QK.stats });
    qc.invalidateQueries({ queryKey: QK.assignments });
    qc.invalidateQueries({ queryKey: QK.maintenance });
  };
}

// ── Stats ────────────────────────────────────────────────────────────────────

export function useAssetStats() {
  return useQuery<AssetStats>({
    queryKey: QK.stats,
    queryFn: async () => {
      const res = await apiRequest<AssetStats>("/api/assets/stats");
      return res.data as AssetStats;
    },
  });
}

// ── Assignments ──────────────────────────────────────────────────────────────

export function useAssetAssignments() {
  return useQuery<AssetAssignment[]>({
    queryKey: QK.assignments,
    queryFn: async () => {
      const res = await apiRequest<AssetAssignment[]>("/api/assets/assignments");
      return (res.data ?? []) as AssetAssignment[];
    },
  });
}

// ── Maintenance ──────────────────────────────────────────────────────────────

export function useAssetMaintenance() {
  return useQuery<AssetMaintenance[]>({
    queryKey: QK.maintenance,
    queryFn: async () => {
      const res = await apiRequest<AssetMaintenance[]>("/api/assets/maintenance");
      return (res.data ?? []) as AssetMaintenance[];
    },
  });
}

export function useCreateMaintenance() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (data: {
      assetId: string; type?: string; status?: string;
      scheduledDate?: string; cost?: number; vendor?: string; notes?: string;
    }) => {
      const res = await apiRequest("/api/assets/maintenance", { method: "POST", body: JSON.stringify(data) });
      return res.data;
    },
    onSuccess: invalidate,
  });
}

export function useUpdateMaintenance() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Record<string, unknown> }) => {
      const res = await apiRequest(`/api/assets/maintenance/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      return res.data;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteMaintenance() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async (id: string) => { await apiRequest(`/api/assets/maintenance/${id}`, { method: "DELETE" }); },
    onSuccess: invalidate,
  });
}

// ── Assign / Unassign ────────────────────────────────────────────────────────

export function useAssignAsset() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async ({ assetId, employeeId, expectedReturn, condition, notes }: {
      assetId: string; employeeId: string; expectedReturn?: string; condition?: string; notes?: string;
    }) => {
      const res = await apiRequest(`/api/assets/${assetId}/assign`, {
        method: "POST",
        body: JSON.stringify({ employeeId, expectedReturn, condition, notes }),
      });
      return res.data;
    },
    onSuccess: invalidate,
  });
}

export function useUnassignAsset() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: async ({ assetId, notes }: { assetId: string; notes?: string }) => {
      const res = await apiRequest(`/api/assets/${assetId}/unassign`, {
        method: "POST",
        body: JSON.stringify({ notes }),
      });
      return res.data;
    },
    onSuccess: invalidate,
  });
}

// ── Asset History ───────────────────────────────────────────────────────────

export type AssetHistoryItem = {
  id: string;
  action: string;
  employee: string | null;
  by: string | null;
  previousStatus: string | null;
  newStatus: string | null;
  condition: string | null;
  notes: string | null;
  createdAt: string | null;
};

export function useAssetHistory(assetId: string | null) {
  return useQuery<AssetHistoryItem[]>({
    queryKey: ["asset-history", assetId],
    queryFn: async () => {
      if (!assetId) return [];
      const res = await apiRequest<AssetHistoryItem[]>(`/api/assets/${assetId}/history`);
      return (res.data ?? []) as AssetHistoryItem[];
    },
    enabled: !!assetId,
  });
}

