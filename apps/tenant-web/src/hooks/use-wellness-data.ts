"use client";

import { useQuery, useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import type {
  WellnessStats,
  WellnessParticipationRow,
  WellnessLeaderboardEntry,
} from "@/types";

const QK = {
  programs: ["wellness"] as const, // the key useWellness() lists programs under
  stats: ["wellness-stats"] as const,
  participation: (programId?: string) =>
    programId
      ? (["wellness-participation", programId] as const)
      : (["wellness-participation"] as const),
  leaderboard: (id: string) => ["wellness-leaderboard", id] as const,
};

/** Signing up or logging progress changes the counts, scores and leaderboards too. */
function refreshParticipation(qc: QueryClient) {
  for (const key of [...QK.programs, ...QK.stats, "wellness-participation", "wellness-leaderboard"]) {
    qc.invalidateQueries({ queryKey: [key] });
  }
}

// ── Stats ────────────────────────────────────────────────────────────────────

export function useWellnessStats() {
  return useQuery<WellnessStats>({
    queryKey: QK.stats,
    queryFn: async () => {
      const res = await apiRequest<WellnessStats>("/api/wellness/stats");
      return res.data as WellnessStats;
    },
  });
}

// ── Participation list ────────────────────────────────────────────────────────

export function useWellnessParticipation(programId?: string) {
  return useQuery<WellnessParticipationRow[]>({
    queryKey: QK.participation(programId),
    queryFn: async () => {
      const url = programId
        ? `/api/wellness/participation?programId=${programId}`
        : "/api/wellness/participation";
      const res = await apiRequest<WellnessParticipationRow[]>(url);
      return (res.data ?? []) as WellnessParticipationRow[];
    },
  });
}

// ── Leaderboard for a single program ─────────────────────────────────────────

export function useWellnessLeaderboard(programId: string | null) {
  return useQuery<WellnessLeaderboardEntry[]>({
    queryKey: QK.leaderboard(programId ?? ""),
    enabled: !!programId,
    queryFn: async () => {
      const res = await apiRequest<WellnessLeaderboardEntry[]>(`/api/wellness/${programId}/leaderboard`);
      return (res.data ?? []) as WellnessLeaderboardEntry[];
    },
  });
}

// ── Enroll in a program ───────────────────────────────────────────────────────

export function useEnrollInProgram() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (programId: string) => {
      const res = await apiRequest(`/api/wellness/${programId}/enroll`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      return res.data;
    },
    onSuccess: () => {
      refreshParticipation(qc);
    },
  });
}

// ── Log activity / update participation ──────────────────────────────────────

export function useUpdateParticipation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      participationId,
      data,
    }: {
      participationId: string;
      data: {
        participationStatus?: string;
        score?: number;
        streak?: number;
      };
    }) => {
      const res = await apiRequest(
        `/api/wellness/participation/${participationId}`,
        { method: "PUT", body: JSON.stringify(data) },
      );
      return res.data;
    },
    onSuccess: () => {
      refreshParticipation(qc);
    },
  });
}

// ── Update a wellness program ─────────────────────────────────────────────────

export function useUpdateWellnessProgram() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await apiRequest(`/api/wellness/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.programs });
      qc.invalidateQueries({ queryKey: QK.stats });
    },
  });
}
