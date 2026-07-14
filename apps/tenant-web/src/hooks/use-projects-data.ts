"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import type { Task } from "@/types";

/** Invalidate the shared task/project/space CRUD caches after a nested mutation. */
function useInvalidateProjectData() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["tasks"] });
    qc.invalidateQueries({ queryKey: ["projects"] });
    qc.invalidateQueries({ queryKey: ["spaces"] });
  };
}

// ── Task mutations (move, complete, assignees) ───────────────────────────────

export function useUpdateTask() {
  const invalidate = useInvalidateProjectData();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Task> & Record<string, unknown> }) => {
      const res = await apiRequest<Task>(`/api/tasks/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      return res.data as Task;
    },
    onSuccess: invalidate,
  });
}

export function useCreateTask() {
  const invalidate = useInvalidateProjectData();
  return useMutation({
    mutationFn: async (data: Partial<Task> & Record<string, unknown>) => {
      const res = await apiRequest<Task>(`/api/tasks`, {
        method: "POST",
        body: JSON.stringify(data),
      });
      return res.data as Task;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidateProjectData();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiRequest(`/api/tasks/${id}`, { method: "DELETE" });
    },
    onSuccess: invalidate,
  });
}

// ── Subtask + comment mutations ──────────────────────────────────────────────

export function useAddComment() {
  const invalidate = useInvalidateProjectData();
  return useMutation({
    mutationFn: async ({ taskId, content }: { taskId: string; content: string }) => {
      const res = await apiRequest(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      return res.data;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteComment() {
  const invalidate = useInvalidateProjectData();
  return useMutation({
    mutationFn: async ({ taskId, commentId }: { taskId: string; commentId: string }) => {
      await apiRequest(`/api/tasks/${taskId}/comments/${commentId}`, { method: "DELETE" });
    },
    onSuccess: invalidate,
  });
}

// ── Project member mutations ─────────────────────────────────────────────────

export function useAddProjectMember() {
  const invalidate = useInvalidateProjectData();
  return useMutation({
    mutationFn: async ({ projectId, employeeId, roleInProject }: { projectId: string; employeeId: string; roleInProject?: string }) => {
      const res = await apiRequest(`/api/projects/${projectId}/members`, {
        method: "POST",
        body: JSON.stringify({ employeeId, roleInProject }),
      });
      return res.data;
    },
    onSuccess: invalidate,
  });
}

export function useRemoveProjectMember() {
  const invalidate = useInvalidateProjectData();
  return useMutation({
    mutationFn: async ({ projectId, employeeId }: { projectId: string; employeeId: string }) => {
      await apiRequest(`/api/projects/${projectId}/members/${employeeId}`, { method: "DELETE" });
    },
    onSuccess: invalidate,
  });
}

// ── Kanban column update ─────────────────────────────────────────────────────

export function useUpdateKanbanColumns() {
  const invalidate = useInvalidateProjectData();
  return useMutation({
    mutationFn: async ({ projectId, kanbanColumns }: { projectId: string; kanbanColumns: unknown[] }) => {
      const res = await apiRequest(`/api/projects/${projectId}/kanban-columns`, {
        method: "PATCH",
        body: JSON.stringify({ kanbanColumns }),
      });
      return res.data;
    },
    onSuccess: invalidate,
  });
}
