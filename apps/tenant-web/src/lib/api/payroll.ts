// Payroll domain — bespoke run-lifecycle actions beyond generic CRUD.
// Runs list/create/delete go through the generic payrollService; component/
// structure/compensation/tax-scheme admin config go through their own
// generic CRUD services (see services/crud.ts).
import { apiRequest } from "@/lib/api/client";
import type { PayrollRun } from "@/types";
import type { ApiResponse } from "@/lib/api/client";

export const payrollApi = {
  generate(id: string): Promise<ApiResponse<PayrollRun>> {
    return apiRequest<PayrollRun>(`/api/payroll/${id}/generate`, { method: "POST" });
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
