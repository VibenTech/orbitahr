// Expenses domain — bespoke actions beyond generic CRUD (category master
// data, approval transitions, analytics). List/create/update/delete go
// through the generic expenseService (services/crud.ts).
import { apiRequest, type ApiResponse } from "@/lib/api/client";

export interface ExpenseCategoryOption {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
}

export interface ExpenseAnalytics {
  totalSpend: number;
  totalCount: number;
  categorySpend: Array<{ categoryId: string; category: string; amount: number; count: number }>;
  statusBreakdown: Array<{ status: string; count: number }>;
}

export const expensesApi = {
  listCategories(): Promise<ApiResponse<ExpenseCategoryOption[]>> {
    return apiRequest<ExpenseCategoryOption[]>("/api/expenses/categories");
  },

  analytics(): Promise<ApiResponse<ExpenseAnalytics>> {
    return apiRequest<ExpenseAnalytics>("/api/expenses/analytics");
  },

  approve(id: string) {
    return apiRequest(`/api/expenses/${id}/approve`, { method: "POST" });
  },

  reject(id: string) {
    return apiRequest(`/api/expenses/${id}/reject`, { method: "POST" });
  },

  reimburse(id: string) {
    return apiRequest(`/api/expenses/${id}/reimburse`, { method: "POST" });
  },
};
