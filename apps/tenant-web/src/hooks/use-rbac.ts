"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { rbacApi, type RoleRow, type RoleWriteInput, type TeamMemberRow } from "@/lib/api/rbac";
import type { Permission } from "@/lib/orbita/rbac";

const ROLES_KEY = ["roles"];
const TEAM_MEMBERS_KEY = ["team-members"];

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

export function useRoles() {
  const query = useQuery({
    queryKey: ROLES_KEY,
    queryFn: async () => (await rbacApi.listRoles()).data ?? [],
  });
  return { roles: query.data ?? [], isLoading: query.isLoading, error: query.error, query };
}

export function useCreateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: RoleWriteInput) => rbacApi.createRole(data).then((r) => r.data as RoleRow),
    onSuccess: (role) => {
      qc.invalidateQueries({ queryKey: ROLES_KEY });
      toast.success(`Role "${role.name}" created`);
    },
    onError: (e: unknown) => toast.error(errorMessage(e, "Failed to create role")),
  });
}

export function useUpdateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<RoleWriteInput> }) =>
      rbacApi.updateRole(id, patch).then((r) => r.data as RoleRow),
    onSuccess: (role) => {
      qc.invalidateQueries({ queryKey: ROLES_KEY });
      toast.success(`Role "${role.name}" updated`);
    },
    onError: (e: unknown) => toast.error(errorMessage(e, "Failed to update role")),
  });
}

export function useDeleteRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => rbacApi.deleteRole(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ROLES_KEY });
      toast.success("Role deleted");
    },
    onError: (e: unknown) => toast.error(errorMessage(e, "Failed to delete role")),
  });
}

export function useDuplicateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => rbacApi.duplicateRole(id).then((r) => r.data as RoleRow),
    onSuccess: (role) => {
      qc.invalidateQueries({ queryKey: ROLES_KEY });
      toast.success(`Duplicated as "${role.name}"`);
    },
    onError: (e: unknown) => toast.error(errorMessage(e, "Failed to duplicate role")),
  });
}

export function useAssignRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, userId, workspaceId }: { roleId: string; userId: string; workspaceId?: string | null }) =>
      rbacApi.assignRole(roleId, userId, workspaceId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: TEAM_MEMBERS_KEY });
      qc.invalidateQueries({ queryKey: ROLES_KEY });
      toast.success("Role assigned");
    },
    onError: (e: unknown) => toast.error(errorMessage(e, "Failed to assign role")),
  });
}

export function useUnassignRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, roleId }: { userId: string; roleId: string }) => rbacApi.unassignRole(userId, roleId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: TEAM_MEMBERS_KEY });
      qc.invalidateQueries({ queryKey: ROLES_KEY });
      toast.success("Role unassigned");
    },
    onError: (e: unknown) => toast.error(errorMessage(e, "Failed to unassign role")),
  });
}

/** Merged (not yet resolved) role+position permission rows — feed to `resolvePermissions()` from lib/orbita/rbac. */
export function useEffectivePreview(roleId?: string, positionId?: string) {
  return useQuery({
    queryKey: ["rbac-preview", roleId, positionId],
    queryFn: async (): Promise<Permission[]> => (await rbacApi.previewEffective(roleId, positionId)).data?.permissions ?? [],
    enabled: !!(roleId || positionId),
  });
}

export function usePositionPermissions(positionId: string | undefined) {
  const query = useQuery({
    queryKey: ["position-permissions", positionId],
    queryFn: async (): Promise<Permission[]> => (await rbacApi.getPositionPermissions(positionId as string)).data?.permissions ?? [],
    enabled: !!positionId,
  });
  return { permissions: query.data ?? [], isLoading: query.isLoading, error: query.error, query };
}

export function useUpdatePositionPermissions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ positionId, permissions }: { positionId: string; permissions: Permission[] }) =>
      rbacApi.setPositionPermissions(positionId, permissions).then((r) => r.data?.permissions ?? []),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["position-permissions", vars.positionId] });
      toast.success("Position permissions updated");
    },
    onError: (e: unknown) => toast.error(errorMessage(e, "Failed to update position permissions")),
  });
}

export function useTeamMembers() {
  const query = useQuery({
    queryKey: TEAM_MEMBERS_KEY,
    queryFn: async (): Promise<TeamMemberRow[]> => (await rbacApi.listTeamMembers()).data ?? [],
  });
  return { members: query.data ?? [], isLoading: query.isLoading, error: query.error, query };
}
