// RBAC admin API — roles CRUD/assignment, position permissions, team roster.
// Not modeled as a generic CrudService (see services/crud.ts) because these
// endpoints carry richer nested shapes (permission matrices) and one-off
// actions (assign/unassign/preview) beyond plain REST CRUD.
import { apiRequest, toQueryString } from "@/lib/api/client";
import type { Permission, Role } from "@/lib/orbita/rbac";

export interface RoleRow extends Role {
  parentRoleId: string | null;
  assignedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TeamMemberRow {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  avatarUrl: string | null;
  jobTitle: string;
  positionId: string | null;
  position: string | null;
  roleId: string | null;
  roleName: string | null;
  roleColor: string | null;
  isOrgWide?: boolean;
  status: string;
}

export interface RoleWriteInput {
  name: string;
  description?: string | null;
  color?: string;
  parentRoleId?: string | null;
  permissions: Permission[];
}

export const rbacApi = {
  listRoles: () => apiRequest<RoleRow[]>("/api/roles"),

  createRole: (data: RoleWriteInput) =>
    apiRequest<RoleRow>("/api/roles", { method: "POST", body: JSON.stringify(data) }),

  updateRole: (id: string, data: Partial<RoleWriteInput>) =>
    apiRequest<RoleRow>(`/api/roles/${id}`, { method: "PATCH", body: JSON.stringify(data) }),

  deleteRole: (id: string) => apiRequest<{ id: string }>(`/api/roles/${id}`, { method: "DELETE" }),

  duplicateRole: (id: string) => apiRequest<RoleRow>(`/api/roles/${id}/duplicate`, { method: "POST" }),

  assignRole: (roleId: string, userId: string, workspaceId?: string | null) =>
    apiRequest<null>(`/api/roles/${roleId}/assign`, { method: "POST", body: JSON.stringify({ userId, workspaceId }) }),

  unassignRole: (userId: string, roleId: string) =>
    apiRequest<null>("/api/roles/unassign", { method: "POST", body: JSON.stringify({ userId, roleId }) }),

  previewEffective: (roleId?: string, positionId?: string) =>
    apiRequest<{ permissions: Permission[] }>(
      `/api/roles/preview${toQueryString({ roleId, positionId })}`,
    ),

  getPositionPermissions: (positionId: string) =>
    apiRequest<{ permissions: Permission[] }>(`/api/positions/${positionId}/permissions`),

  setPositionPermissions: (positionId: string, permissions: Permission[]) =>
    apiRequest<{ permissions: Permission[] }>(`/api/positions/${positionId}/permissions`, {
      method: "PUT",
      body: JSON.stringify({ permissions }),
    }),

  listTeamMembers: () => apiRequest<TeamMemberRow[]>("/api/team/members"),
};
