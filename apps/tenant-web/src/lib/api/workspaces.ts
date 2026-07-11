// Workspace creation — a tenant-wide structural action, not a per-record
// CRUD entity, so it lives here rather than in the generic crud service.
import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface CreatedWorkspace {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  timezone: string | null;
  isDefault: boolean;
  createdAt: string;
}

export const workspacesApi = {
  create(input: { name: string; description?: string; timezone?: string }): Promise<ApiResponse<CreatedWorkspace>> {
    return apiRequest<CreatedWorkspace>("/api/workspaces", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
};
