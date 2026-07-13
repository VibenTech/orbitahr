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
  /** True when the workspace has more employees than we were willing to load. */
  truncated: boolean;
}

/** Server-side max rows per page (employeeService.MAX_PAGE_SIZE). */
const PAGE_SIZE = 500;
/** Safety ceiling: 20 pages = 10,000 employees. Beyond this we stop fetching
 *  and tell the user the list is partial rather than issuing unbounded requests. */
const MAX_PAGES = 20;

export const employeesApi = {
  /**
   * Loads the full employee directory, following the server's pagination until
   * every row is in hand (page 1 first, then any remaining pages in parallel).
   *
   * The Employees table filters, sorts, and paginates client-side, so it needs
   * the complete set to be correct — a single capped page would silently lose
   * everyone past the cap (and, since rows come back ordered by name, it would
   * specifically lose the back half of the alphabet).
   */
  async listAll(): Promise<EmployeePage> {
    const first = await apiRequest<Employee[]>(`/api/employees?page=1&limit=${PAGE_SIZE}`);
    const rows = first.data ?? [];
    const total = first.pagination?.total ?? rows.length;
    const totalPages = first.pagination?.totalPages ?? 1;

    if (totalPages <= 1) return { rows, total, truncated: false };

    const pagesToFetch = Math.min(totalPages, MAX_PAGES);
    const rest = await Promise.all(
      Array.from({ length: pagesToFetch - 1 }, (_, i) =>
        apiRequest<Employee[]>(`/api/employees?page=${i + 2}&limit=${PAGE_SIZE}`),
      ),
    );
    for (const res of rest) rows.push(...(res.data ?? []));

    return { rows, total, truncated: totalPages > MAX_PAGES };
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
