"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import type { RecognitionStats, LeaderboardEntry, DeptLeaderboardEntry } from "@/types";

export function useRecognitionStats() {
  return useQuery<RecognitionStats>({
    queryKey: ["recognition-stats"],
    queryFn: async () => {
      const res = await apiRequest<RecognitionStats>("/api/recognition/stats");
      return res.data as RecognitionStats;
    },
    staleTime: 60_000,
  });
}

export function useRecognitionLeaderboard(days = 90) {
  return useQuery<LeaderboardEntry[]>({
    queryKey: ["recognition-leaderboard", days],
    queryFn: async () => {
      const res = await apiRequest<LeaderboardEntry[]>(`/api/recognition/leaderboard?days=${days}`);
      return res.data ?? [];
    },
    staleTime: 60_000,
  });
}

export function useDeptLeaderboard() {
  return useQuery<DeptLeaderboardEntry[]>({
    queryKey: ["recognition-dept-leaderboard"],
    queryFn: async () => {
      const res = await apiRequest<DeptLeaderboardEntry[]>("/api/recognition/leaderboard/departments");
      return res.data ?? [];
    },
    staleTime: 60_000,
  });
}

export function useNominateAward() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ awardId, nomineeId, note }: { awardId: string; nomineeId: string; note?: string }) => {
      const res = await apiRequest<unknown>(`/api/awards/${awardId}/nominate`, {
        method: "POST",
        body: JSON.stringify({ nomineeId, note }),
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["awards"] });
    },
  });
}

export function useUpdateRedemption() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, note }: { id: string; status: string; note?: string }) => {
      const res = await apiRequest<unknown>(`/api/rewards/redemptions/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, note }),
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["rewards/redemptions"] });
    },
  });
}
