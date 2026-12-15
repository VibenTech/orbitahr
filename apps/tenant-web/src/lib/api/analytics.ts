// Analytics domain — cross-module HR insights for the Analytics page.
// Shapes mirror services/tenant-api/src/services/analyticsService.ts.
import { apiRequest, toQueryString, type ApiResponse } from "@/lib/api/client";

export interface KpiSeries {
  value: number;
  changePct: number | null;
  trend: number[];
}

/** Amounts in different currencies are never added together; each gets its own entry, base currency first. */
export interface CurrencyAmount {
  currencyCode: string;
  amount: number;
}

export interface AnalyticsSummary {
  range: { months: number; from: string; to: string };
  filters: { departmentId: string | null; employmentType: string | null };
  kpis: {
    headcount: KpiSeries;
    attritionRate: KpiSeries;
    avgTenureYears: KpiSeries;
    /** Latest run; the trend and change only compare runs paid in the same currency. */
    payrollCost: KpiSeries & { currencyCode: string };
  };
  headcountTrend: { month: string; total: number }[];
  hiresVsExits: { month: string; hires: number; exits: number }[];
  attritionTrend: { month: string; rate: number }[];
  workforceComposition: { type: string; label: string; count: number; pct: number }[];
  topMovers: { label: string; value: string; delta: number | null; up: boolean }[];
  departments: Array<{
    id: string;
    name: string;
    headcount: number;
    growthPct: number;
    attritionPct: number;
    avgTenureYears: number;
    openRoles: number;
    /** Annual base pay, one average per pay currency. */
    avgCompensation: CurrencyAmount[];
    payrollCostPeriod: CurrencyAmount[];
  }>;
  recruiting: {
    openRolesByDepartment: { department: string; openRoles: number }[];
    pipeline: { stage: string; label: string; count: number }[];
    avgTimeToHireDays: number | null;
    topSources: { source: string; count: number }[];
  };
  compensation: {
    payrollCostTrend: { period: string; runDate: string; currencyCode: string; gross: number; deductions: number; net: number }[];
    avgCompensationByDepartment: { department: string; currencyCode: string; avgCompensation: number }[];
    currencyCode: string;
  };
}

export interface AnalyticsFilters {
  months?: number;
  departmentId?: string;
  employmentType?: string;
}

function filtersQuery(filters: AnalyticsFilters): string {
  return toQueryString({
    months: filters.months,
    departmentId: filters.departmentId,
    employmentType: filters.employmentType,
  });
}

export const analyticsApi = {
  getSummary(filters: AnalyticsFilters = {}): Promise<ApiResponse<AnalyticsSummary>> {
    return apiRequest<AnalyticsSummary>(`/api/analytics/summary${filtersQuery(filters)}`);
  },

  /** Downloads the analytics CSV export (KPIs + department table) and triggers a browser save. */
  async downloadExport(filters: AnalyticsFilters = {}): Promise<void> {
    const res = await fetch(`/api/analytics/export${filtersQuery(filters)}`, {
      method: "GET",
      credentials: "same-origin",
      headers: { Accept: "text/csv" },
    });
    if (!res.ok) {
      let message = "Export failed";
      try {
        const body = await res.json();
        if (body?.message) message = body.message;
      } catch {
        /* non-JSON error body */
      }
      throw new Error(message);
    }
    const text = await res.text();
    const stamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
