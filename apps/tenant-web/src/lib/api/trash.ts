import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface TrashItem {
  entity: string;
  entityLabel: string;
  id: string;
  name: string;
  deletedAt: string;
}

export const trashApi = {
  list(): Promise<ApiResponse<TrashItem[]>> {
    return apiRequest<TrashItem[]>("/api/trash");
  },
  restore(entity: string, id: string): Promise<ApiResponse<null>> {
    return apiRequest<null>(`/api/trash/${encodeURIComponent(entity)}/${encodeURIComponent(id)}/restore`, {
      method: "POST",
    });
  },
  purge(entity: string, id: string): Promise<ApiResponse<null>> {
    return apiRequest<null>(`/api/trash/${encodeURIComponent(entity)}/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
};
