// Leave domain: the requester's own cancel, beyond generic CRUD. List/create go through leaveService.
import { apiRequest } from "@/lib/api/client";

export const leaveApi = {
  cancel(id: string) {
    return apiRequest(`/api/leave/${id}/cancel`, { method: "POST" });
  },
};
