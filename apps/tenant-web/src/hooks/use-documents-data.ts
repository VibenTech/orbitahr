"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";

// ── Types ────────────────────────────────────────────────────────────────────

export type DocumentStats = {
  total: number;
  shared: number;
  pendingReview: number;
  storageUsedBytes: number;
  storageUsed: string;
};

export type EmployeeDocumentStats = {
  totalDocuments: number;
  verified: number;
  unverified: number;
  expiringSoon: number;
  employeesWithDocuments: number;
  employeesMissingDocuments: number;
  totalEmployees: number;
};

const QK = {
  stats: ["document-stats"] as const,
  employeeStats: ["employee-document-stats"] as const,
};

function useInvalidateDocuments() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["documents"] });
    qc.invalidateQueries({ queryKey: QK.stats });
  };
}

function useInvalidateEmployeeDocuments() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["employeeDocuments"] });
    qc.invalidateQueries({ queryKey: QK.employeeStats });
  };
}

// ── Stats ────────────────────────────────────────────────────────────────────

export function useDocumentStats() {
  return useQuery<DocumentStats>({
    queryKey: QK.stats,
    queryFn: async () => {
      const res = await apiRequest<DocumentStats>("/api/documents/stats");
      return res.data as DocumentStats;
    },
  });
}

export function useEmployeeDocumentStats(enabled = true) {
  return useQuery<EmployeeDocumentStats>({
    queryKey: QK.employeeStats,
    queryFn: async () => {
      const res = await apiRequest<EmployeeDocumentStats>("/api/employee-documents/stats");
      return res.data as EmployeeDocumentStats;
    },
    enabled,
  });
}

// ── E-signature actions ──────────────────────────────────────────────────────

export function useSignDocument() {
  const invalidate = useInvalidateDocuments();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest(`/api/documents/${id}/sign`, { method: "POST" });
      return res.data;
    },
    onSuccess: invalidate,
  });
}

export function useDeclineDocument() {
  const invalidate = useInvalidateDocuments();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest(`/api/documents/${id}/decline`, { method: "POST" });
      return res.data;
    },
    onSuccess: invalidate,
  });
}

export function useRemindSigner() {
  const invalidate = useInvalidateDocuments();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest(`/api/documents/${id}/remind`, { method: "POST" });
      return res.data;
    },
    onSuccess: invalidate, // asking again after a decline changes the status
  });
}

// ── Employee document verification ───────────────────────────────────────────

export function useVerifyEmployeeDocument() {
  const invalidate = useInvalidateEmployeeDocuments();
  return useMutation({
    mutationFn: async ({ id, isVerified }: { id: string; isVerified: boolean }) => {
      const res = await apiRequest(`/api/employee-documents/${id}`, { method: "PATCH", body: JSON.stringify({ isVerified }) });
      return res.data;
    },
    onSuccess: invalidate,
  });
}

// ── Template → document generation ───────────────────────────────────────────

export function useGenerateFromTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ templateId, employeeId }: { templateId: string; employeeId: string }) => {
      const res = await apiRequest(`/api/document-templates/${templateId}/generate`, {
        method: "POST",
        body: JSON.stringify({ employeeId }),
      });
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["documentTemplates"] });
      qc.invalidateQueries({ queryKey: ["employeeDocuments"] });
      qc.invalidateQueries({ queryKey: QK.employeeStats });
    },
  });
}
