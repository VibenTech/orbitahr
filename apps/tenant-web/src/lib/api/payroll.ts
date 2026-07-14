// Payroll domain — bespoke run-lifecycle actions beyond generic CRUD.
// Runs list/create/delete go through the generic payrollService; component/
// structure/compensation/tax-scheme admin config go through their own
// generic CRUD services (see services/crud.ts).
import { apiRequest } from "@/lib/api/client";
import type { PayrollRun } from "@/types";
import type { ApiResponse } from "@/lib/api/client";

/**
 * Fetch a file through the BFF proxy and hand it to the browser as a download.
 *
 * A plain <a href> would skip the proxy's auth injection, and a failed request
 * would render raw JSON in a tab instead of surfacing an error — so the response
 * is checked first and only turned into a download once it's known to be good.
 * The server's Content-Disposition filename wins; `fallbackName` is only used if
 * the header is missing.
 */
async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const res = await fetch(path, { credentials: "include" });

  if (!res.ok) {
    let message = "Download failed";
    try {
      message = (await res.json())?.message || message;
    } catch {
      /* non-JSON error body — keep the default message */
    }
    throw new Error(message);
  }

  const disposition = res.headers.get("content-disposition") ?? "";
  const filename = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? fallbackName;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export const payrollApi = {
  generate(id: string): Promise<ApiResponse<PayrollRun>> {
    return apiRequest<PayrollRun>(`/api/payroll/${id}/generate`, { method: "POST" });
  },

  /** Download one employee's payslip as a PDF. Row-scoped server-side: an
   *  employee can pull their own and nobody else's. */
  downloadPayslip(itemId: string, employeeName: string, period: string): Promise<void> {
    const slug = `${employeeName}-${period}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    return downloadFile(`/api/payroll/items/${itemId}/payslip.pdf`, `payslip-${slug}.pdf`);
  },

  /** Download a run's payslips as CSV. Only includes rows the caller may see. */
  exportRun(runId: string, period: string): Promise<void> {
    const slug = period.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    return downloadFile(`/api/payroll/${runId}/export`, `payroll-${slug}.csv`);
  },

  approve(id: string): Promise<ApiResponse<PayrollRun>> {
    return apiRequest<PayrollRun>(`/api/payroll/${id}/approve`, { method: "POST" });
  },

  markPaid(id: string): Promise<ApiResponse<PayrollRun>> {
    return apiRequest<PayrollRun>(`/api/payroll/${id}/mark-paid`, { method: "POST" });
  },

  reopen(id: string): Promise<ApiResponse<PayrollRun>> {
    return apiRequest<PayrollRun>(`/api/payroll/${id}/reopen`, { method: "POST" });
  },
};
