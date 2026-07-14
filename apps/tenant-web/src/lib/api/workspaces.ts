// Workspace management — tenant-wide structural actions, not per-record
// CRUD entities, so they live here rather than in the generic crud service.
import { apiRequest, toQueryString, type ApiResponse } from "@/lib/api/client";

export interface WorkspaceRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  timezone: string | null;
  isDefault: boolean;
  createdAt: string;
  counts: { members: number; employees: number };
}

/** @deprecated superseded by WorkspaceRecord (create returns no counts). */
export type CreatedWorkspace = Omit<WorkspaceRecord, "counts">;

export interface EmployeeConflict {
  employeeId: string;
  name: string;
  email: string;
  field: "userId" | "email" | "employeeNumber";
  value: string;
}

export interface WorkspaceDeleteImpact {
  workspace: { id: string; name: string; slug: string; isDefault: boolean };
  isLastWorkspace: boolean;
  counts: {
    members: number;
    employees: number;
    departments: number;
    offices: number;
    attendance: number;
    leaveRequests: number;
    payrollRuns: number;
    documents: number;
    assets: number;
    jobs: number;
    projects: number;
    announcements: number;
  };
  migrate?: {
    targetWorkspaceId: string;
    conflicts: EmployeeConflict[];
    mergeableDepartments: string[];
  };
}

export interface DeleteWorkspaceInput {
  mode: "purge" | "migrate";
  targetWorkspaceId?: string;
}

export interface DeleteWorkspaceResult {
  mode: "purge" | "migrate";
  deletedWorkspaceId: string;
  deletedWorkspaceName: string;
  targetWorkspaceId?: string;
  defaultTransferredTo?: string;
}

export const workspacesApi = {
  list(): Promise<ApiResponse<WorkspaceRecord[]>> {
    return apiRequest<WorkspaceRecord[]>("/api/workspaces");
  },

  current(): Promise<ApiResponse<WorkspaceRecord>> {
    return apiRequest<WorkspaceRecord>("/api/workspaces/current");
  },

  create(input: { name: string; description?: string; timezone?: string }): Promise<ApiResponse<CreatedWorkspace>> {
    return apiRequest<CreatedWorkspace>("/api/workspaces", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  update(
    id: string,
    patch: { name?: string; description?: string | null; timezone?: string | null },
  ): Promise<ApiResponse<CreatedWorkspace>> {
    return apiRequest<CreatedWorkspace>(`/api/workspaces/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  },

  setDefault(id: string): Promise<ApiResponse<CreatedWorkspace>> {
    return apiRequest<CreatedWorkspace>(`/api/workspaces/${id}/set-default`, {
      method: "POST",
    });
  },

  deleteImpact(id: string, targetId?: string): Promise<ApiResponse<WorkspaceDeleteImpact>> {
    return apiRequest<WorkspaceDeleteImpact>(
      `/api/workspaces/${id}/delete-impact${toQueryString({ targetId })}`,
    );
  },

  remove(id: string, input: DeleteWorkspaceInput): Promise<ApiResponse<DeleteWorkspaceResult>> {
    return apiRequest<DeleteWorkspaceResult>(`/api/workspaces/${id}`, {
      method: "DELETE",
      body: JSON.stringify(input),
    });
  },
};
