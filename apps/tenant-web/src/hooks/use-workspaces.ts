"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  workspacesApi,
  type DeleteWorkspaceInput,
  type DeleteWorkspaceResult,
  type EmployeeConflict,
  type WorkspaceRecord,
} from "@/lib/api/workspaces";
import { SETTINGS_QUERY_KEYS } from "@/hooks/use-settings";
import { useAuthStore } from "@/lib/stores/auth-store";
import { clearAllQueries } from "@/services/crud-dispatcher";

export const WORKSPACES_QUERY_KEYS = {
  all: ["workspaces"] as const,
  list: ["workspaces", "list"] as const,
  current: ["workspaces", "current"] as const,
  deleteImpact: (id: string, targetId?: string) =>
    ["workspaces", id, "delete-impact", targetId ?? null] as const,
};

/** Error shape thrown by useDeleteWorkspace on a 409 migrate conflict. */
export interface WorkspaceDeleteConflictError extends Error {
  status?: number;
  conflicts?: EmployeeConflict[];
}

async function refreshSidebarWorkspaces(): Promise<void> {
  // The sidebar switcher reads user.workspaces from the auth payload —
  // refreshPermissions() refetches /api/auth/profile and merges it in.
  await useAuthStore.getState().refreshPermissions();
}

export function useWorkspacesList(enabled = true) {
  return useQuery({
    queryKey: WORKSPACES_QUERY_KEYS.list,
    enabled,
    queryFn: async () => {
      const res = await workspacesApi.list();
      if (!res.success || !res.data) throw new Error(res.message || "Failed to load workspaces");
      return res.data;
    },
  });
}

export function useCurrentWorkspace() {
  return useQuery({
    queryKey: WORKSPACES_QUERY_KEYS.current,
    queryFn: async () => {
      const res = await workspacesApi.current();
      if (!res.success || !res.data) throw new Error(res.message || "Failed to load workspace");
      return res.data;
    },
  });
}

export function useWorkspaceDeleteImpact(workspaceId: string | null, targetId?: string) {
  return useQuery({
    queryKey: WORKSPACES_QUERY_KEYS.deleteImpact(workspaceId ?? "none", targetId),
    enabled: !!workspaceId,
    queryFn: async () => {
      const res = await workspacesApi.deleteImpact(workspaceId!, targetId);
      if (!res.success || !res.data) throw new Error(res.message || "Failed to compute delete impact");
      return res.data;
    },
  });
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; description?: string; timezone?: string }) => {
      const res = await workspacesApi.create(input);
      if (!res.success || !res.data) throw new Error(res.message || "Failed to create workspace");
      return res.data;
    },
    onSuccess: async (data) => {
      toast.success(`Workspace "${data.name}" created`);
      queryClient.invalidateQueries({ queryKey: WORKSPACES_QUERY_KEYS.all });
      await refreshSidebarWorkspaces();
    },
    onError: (err: Error) => toast.error(err.message || "Failed to create workspace"),
  });
}

export function useUpdateWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id: string;
      patch: { name?: string; description?: string | null; timezone?: string | null };
    }) => {
      const res = await workspacesApi.update(input.id, input.patch);
      if (!res.success || !res.data) throw new Error(res.message || "Failed to update workspace");
      return res.data;
    },
    onSuccess: async (data) => {
      toast.success(`Workspace "${data.name}" updated`);
      queryClient.invalidateQueries({ queryKey: WORKSPACES_QUERY_KEYS.all });
      if (data.id === useAuthStore.getState().user?.workspaceId) {
        queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEYS.general });
      }
      await refreshSidebarWorkspaces();
    },
    onError: (err: Error) => toast.error(err.message || "Failed to update workspace"),
  });
}

export function useSetDefaultWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await workspacesApi.setDefault(id);
      if (!res.success || !res.data) throw new Error(res.message || "Failed to set default workspace");
      return res.data;
    },
    onSuccess: async (data) => {
      toast.success(`"${data.name}" is now the default workspace`);
      queryClient.invalidateQueries({ queryKey: WORKSPACES_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEYS.general });
      await refreshSidebarWorkspaces();
    },
    onError: (err: Error) => toast.error(err.message || "Failed to set default workspace"),
  });
}

export function useDeleteWorkspace() {
  const queryClient = useQueryClient();
  return useMutation<DeleteWorkspaceResult, WorkspaceDeleteConflictError, { id: string } & DeleteWorkspaceInput>({
    mutationFn: async ({ id, mode, targetWorkspaceId }) => {
      const res = await workspacesApi.remove(id, { mode, targetWorkspaceId });
      if (!res.success || !res.data) throw new Error(res.message || "Failed to delete workspace");
      return res.data;
    },
    onSuccess: async (result) => {
      toast.success(`Workspace "${result.deletedWorkspaceName}" deleted`);
      queryClient.invalidateQueries({ queryKey: WORKSPACES_QUERY_KEYS.all });
      await refreshSidebarWorkspaces();

      const state = useAuthStore.getState();
      if (state.user?.workspaceId === result.deletedWorkspaceId) {
        // The session was scoped to the deleted workspace — land on the
        // migrate target (data followed us there) or the default workspace.
        const destination =
          result.targetWorkspaceId ??
          result.defaultTransferredTo ??
          state.user?.workspaces?.find((w) => w.isDefault && w.id !== result.deletedWorkspaceId)?.id;
        if (destination) {
          await state.switchWorkspace(destination); // clears the query cache
          return;
        }
      }
      if (result.mode === "migrate") {
        // Records were re-homed into a workspace whose cached lists/counts
        // are now all stale.
        clearAllQueries();
      }
    },
    onError: (err) => {
      // 409 conflicts render inside the delete dialog — no toast spam; the
      // structured list rides on err.data (attached by the transport).
      const body = (err as { data?: { data?: { conflicts?: EmployeeConflict[] } } }).data;
      err.conflicts = body?.data?.conflicts;
      if (err.status !== 409) {
        toast.error(err.message || "Failed to delete workspace");
      }
    },
  });
}
