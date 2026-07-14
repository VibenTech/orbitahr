"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api/client";
import type { PerformanceCalibrationBoard, PerformanceBoxRating } from "@/types";

const boardKey = (cycleId: string) => ["performanceCalibration", cycleId];

export function useCalibrationBoard(cycleId: string | undefined) {
  const query = useQuery({
    queryKey: boardKey(cycleId ?? ""),
    queryFn: async () => (await apiRequest<PerformanceCalibrationBoard>(`/api/performance-calibration?cycleId=${cycleId}`)).data ?? null,
    enabled: !!cycleId,
  });
  return { board: query.data ?? null, isLoading: query.isLoading, error: query.error };
}

export function useSetCalibrationRating(cycleId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { employeeId: string; performanceRating?: PerformanceBoxRating; potentialRating?: PerformanceBoxRating; notes?: string }) =>
      apiRequest(`/api/performance-calibration/${input.employeeId}`, {
        method: "PATCH",
        body: JSON.stringify({ cycleId, performanceRating: input.performanceRating, potentialRating: input.potentialRating, notes: input.notes }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: boardKey(cycleId ?? "") });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed to save rating"),
  });
}
