// Leave encashment domain — bespoke approval/cancel actions beyond generic
// CRUD. List/create go through the generic leaveEncashmentService.
import { apiRequest } from "@/lib/api/client";

export const leaveEncashmentApi = {
  approve(id: string) {
    return apiRequest(`/api/leave-encashment/${id}/approve`, { method: "POST" });
  },

  reject(id: string) {
    return apiRequest(`/api/leave-encashment/${id}/reject`, { method: "POST" });
  },

  cancel(id: string) {
    return apiRequest(`/api/leave-encashment/${id}/cancel`, { method: "POST" });
  },

  bulk(ids: string[], action: "approve" | "reject" | "delete" | "archive" | "restore") {
    return apiRequest<{ count: number; skipped: number }>("/api/leave-encashment/bulk", {
      method: "POST",
      body: JSON.stringify({ ids, action }),
    });
  },
};
