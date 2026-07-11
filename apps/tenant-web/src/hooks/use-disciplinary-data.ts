"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import type { DisciplinaryStats } from "@/types";

export function useDisciplinaryStats() {
  return useQuery<DisciplinaryStats>({
    queryKey: ["disciplinary-stats"],
    queryFn: async () => {
      const res = await apiRequest<DisciplinaryStats>("/api/disciplinary/stats");
      return res.data as DisciplinaryStats;
    },
    staleTime: 60_000,
  });
}

export function useUpdateDisciplinaryCase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => {
      const res = await apiRequest(`/api/disciplinary/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["disciplinary"] });
      qc.invalidateQueries({ queryKey: ["disciplinary-stats"] });
    },
  });
}
