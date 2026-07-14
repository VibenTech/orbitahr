/**
 * Read-only aggregate views for the Succession module (Pipelines / Bench
 * Strength / Risk) — not CRUD entities, so these are plain TanStack queries
 * against `/api/succession/pipelines|bench|risk` rather than `useCrud`.
 */
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import { useActiveWorkspaceId } from "@/lib/stores/auth-store";

export interface SuccessionPipelinePerson {
  name: string;
  employeeId: string;
  readinessPct: number;
}

export interface SuccessionPipelineLane {
  lane: string;
  people: SuccessionPipelinePerson[];
}

export interface SuccessionPipeline {
  roleId: string;
  role: string;
  department: string;
  holder: { name: string; tenure: string };
  lanes: SuccessionPipelineLane[];
}

export interface SuccessionRiskRole {
  roleId: string;
  role: string;
  department: string;
  holder: string;
  riskScore: number;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  reason: string;
  mitigation: string[];
}

export interface SuccessionBenchEmployee {
  name: string;
  dept: string;
}

export interface SuccessionBenchCell {
  performance: "Low" | "Core" | "High";
  potential: "Low" | "Core" | "High";
  employees: SuccessionBenchEmployee[];
}

export interface SuccessionBenchBoard {
  cells: SuccessionBenchCell[];
  summary: { label: string; count: number }[];
  totalRated: number;
}

export function useSuccessionPipelines() {
  const workspaceId = useActiveWorkspaceId();
  const query = useQuery({
    queryKey: ["succession", "pipelines", workspaceId],
    queryFn: async () => (await apiRequest<SuccessionPipeline[]>("/api/succession/pipelines")).data ?? [],
  });
  return { pipelines: query.data ?? [], isLoading: query.isLoading, error: query.error };
}

export function useSuccessionRisk() {
  const workspaceId = useActiveWorkspaceId();
  const query = useQuery({
    queryKey: ["succession", "risk", workspaceId],
    queryFn: async () => (await apiRequest<SuccessionRiskRole[]>("/api/succession/risk")).data ?? [],
  });
  return { risks: query.data ?? [], isLoading: query.isLoading, error: query.error };
}

const EMPTY_BENCH: SuccessionBenchBoard = { cells: [], summary: [], totalRated: 0 };

export function useSuccessionBench() {
  const workspaceId = useActiveWorkspaceId();
  const query = useQuery({
    queryKey: ["succession", "bench", workspaceId],
    queryFn: async () => (await apiRequest<SuccessionBenchBoard>("/api/succession/bench")).data ?? EMPTY_BENCH,
  });
  return { bench: query.data ?? EMPTY_BENCH, isLoading: query.isLoading, error: query.error };
}
