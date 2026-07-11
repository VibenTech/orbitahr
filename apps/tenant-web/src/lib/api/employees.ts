// Employee-specific API calls that don't fit the generic CRUD service —
// the bulk spreadsheet import backed by POST /api/employees/import, and
// admin/HR setting or resetting an employee's login password.
import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface ImportReport {
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: { row: number; email?: string; message: string }[];
}

export const employeesApi = {
  import(
    rows: Record<string, unknown>[],
    updateExisting: boolean,
  ): Promise<ApiResponse<ImportReport>> {
    return apiRequest<ImportReport>("/api/employees/import", {
      method: "POST",
      body: JSON.stringify({ rows, updateExisting }),
    });
  },

  setPassword(id: string, newPassword: string): Promise<ApiResponse<{ message: string }>> {
    return apiRequest<{ message: string }>(`/api/employees/${id}/set-password`, {
      method: "POST",
      body: JSON.stringify({ newPassword }),
    });
  },
};
