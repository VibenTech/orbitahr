// Employee-specific API calls that don't fit the generic CRUD service —
// the paginated directory listing (the generic CRUD service drops the
// `pagination` envelope), the bulk spreadsheet import backed by
// POST /api/employees/import, and admin/HR setting or resetting a password.
import { apiRequest, type ApiResponse } from "@/lib/api/client";
import type { Employee } from "@/types";

export interface ImportReport {
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: { row: number; email?: string; message: string }[];
}

export interface EmployeePage {
  rows: Employee[];
  total: number;
  /** True when the server had more matching employees than it returned. */
  truncated: boolean;
}

export const employeesApi = {
  /** Like the generic list, but keeps the `pagination` metadata so the UI can
   *  say "showing N of M" instead of silently dropping rows past the cap. */
  async listPage(limit = 500): Promise<EmployeePage> {
    const res = await apiRequest<Employee[]>(`/api/employees?limit=${limit}`);
    const rows = res.data ?? [];
    const total = res.pagination?.total ?? rows.length;
    return { rows, total, truncated: total > rows.length };
  },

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
