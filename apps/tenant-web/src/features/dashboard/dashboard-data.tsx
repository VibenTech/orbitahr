"use client";

// Dashboard data provider — fetches the summary payload once and shares it
// with every panel through context, so 12 panels don't fire 12 requests.

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { dashboardApi, type DashboardSummary } from "@/lib/api/dashboard";

interface DashboardDataValue {
  summary: DashboardSummary | undefined;
  isLoading: boolean;
  isError: boolean;
}

const DashboardDataContext = React.createContext<DashboardDataValue>({
  summary: undefined,
  isLoading: true,
  isError: false,
});

export function DashboardDataProvider({ children }: { children: React.ReactNode }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: async () => {
      const res = await dashboardApi.getSummary();
      if (!res.success || !res.data) throw new Error(res.message || "Failed to load dashboard");
      return res.data;
    },
    // Counts change with every request filed elsewhere in the app, so refetch whenever the dashboard opens.
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const value = React.useMemo(
    () => ({ summary: data, isLoading, isError }),
    [data, isLoading, isError],
  );

  return <DashboardDataContext.Provider value={value}>{children}</DashboardDataContext.Provider>;
}

export function useDashboardSummary(): DashboardDataValue {
  return React.useContext(DashboardDataContext);
}
