"use client";

import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import type {
  WorkforceOverview,
  WorkforceHeadcountRow,
  WorkforceCapacity,
  WorkforceForecast,
  WorkforceBudget,
} from "@/types";

export function useWorkforceOverview() {
  const query = useQuery({
    queryKey: ["workforce", "overview"],
    queryFn: async () => (await apiRequest<WorkforceOverview>("/api/workforce/overview")).data ?? null,
  });
  return { overview: query.data ?? null, isLoading: query.isLoading, error: query.error };
}

export function useWorkforceHeadcount() {
  const query = useQuery({
    queryKey: ["workforce", "headcount"],
    queryFn: async () => (await apiRequest<WorkforceHeadcountRow[]>("/api/workforce/headcount")).data ?? [],
  });
  return { rows: query.data ?? [], isLoading: query.isLoading, error: query.error };
}

export function useWorkforceCapacity() {
  const query = useQuery({
    queryKey: ["workforce", "capacity"],
    queryFn: async () => (await apiRequest<WorkforceCapacity>("/api/workforce/capacity")).data ?? null,
  });
  return { capacity: query.data ?? null, isLoading: query.isLoading, error: query.error };
}

export function useWorkforceForecast() {
  const query = useQuery({
    queryKey: ["workforce", "forecast"],
    queryFn: async () => (await apiRequest<WorkforceForecast>("/api/workforce/forecast")).data ?? null,
  });
  return { forecast: query.data ?? null, isLoading: query.isLoading, error: query.error };
}

export function useWorkforceBudget() {
  const query = useQuery({
    queryKey: ["workforce", "budget"],
    queryFn: async () => (await apiRequest<WorkforceBudget>("/api/workforce/budget")).data ?? null,
  });
  return { budget: query.data ?? null, isLoading: query.isLoading, error: query.error };
}
