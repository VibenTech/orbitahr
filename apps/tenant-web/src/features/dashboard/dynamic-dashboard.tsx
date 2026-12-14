"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { PANEL_MAP, type PanelDef } from "@/lib/orbita/panel-registry";
import { defaultPanelsForRole } from "@/lib/orbita/panel-config";
import { dashboardApi } from "@/lib/api/dashboard";
import { DashboardDataProvider } from "@/features/dashboard/dashboard-data";
import { useUser } from "@/lib/stores/auth-store";
import { OpenSurveysCard } from "@/features/team-pulse/open-surveys-card";
import { useCan } from "@/hooks/use-permission";
import { cn } from "@/lib/utils";
import { LayoutDashboard, SlidersHorizontal } from "lucide-react";

export function DynamicDashboard() {
  const user = useUser();

  // Panel layout for the logged-in user's role — saved in the tenant DB;
  // falls back to sensible defaults for the role until one is saved.
  const { data: savedPanels } = useQuery({
    queryKey: ["dashboard", "panels", user?.roleId ?? "me"],
    queryFn: async () => {
      const res = await dashboardApi.getMyPanels();
      return res.data?.panels ?? [];
    },
    staleTime: 5 * 60_000,
  });

  const panels = React.useMemo(() => {
    const ids = savedPanels && savedPanels.length > 0 ? savedPanels : defaultPanelsForRole(user?.role);
    // Greeting is locked — always first, even if a saved config predates it.
    return ids.includes("greeting") ? ids : ["greeting", ...ids];
  }, [savedPanels, user?.role]);

  const canConfigure = useCan("settings", "edit");

  return (
    <ModuleScaffold>
      <PageHeader
        title="Dashboard"
        description={`Personalized for ${user?.roleName || "your role"} · ${panels.length} panels`}
        icon={<LayoutDashboard className="h-5 w-5" />}
        actions={
          canConfigure ? (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => window.location.href = "/settings"}
            >
              <SlidersHorizontal className="h-4 w-4" /> Configure panels
            </Button>
          ) : undefined
        }
        breadcrumbs={[{ label: "Overview" }, { label: "Dashboard" }]}
      />

      <OpenSurveysCard />

      <DashboardDataProvider>
        <DynamicPanelLayout panels={panels} />
      </DashboardDataProvider>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/* Layout engine — arranges panels by span into a responsive grid      */
/* ------------------------------------------------------------------ */

export function DynamicPanelLayout({ panels }: { panels: string[] }) {
  // Group panels into rows based on span.
  // full → own row
  // 2col → takes 2 of 3 columns
  // 1col → takes 1 of 3 columns
  // We walk the list and bucket into rows of up to 3 "col units".
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentUnits = 0;

  for (const id of panels) {
    const def = PANEL_MAP[id];
    if (!def) continue;
    const units = def.span === "full" ? 3 : def.span === "2col" ? 2 : 1;
    if (units === 3 || currentUnits + units > 3) {
      if (currentRow.length) rows.push(currentRow);
      currentRow = [id];
      currentUnits = units;
      if (units === 3) {
        rows.push(currentRow);
        currentRow = [];
        currentUnits = 0;
      }
    } else {
      currentRow.push(id);
      currentUnits += units;
    }
  }
  if (currentRow.length) rows.push(currentRow);

  return (
    <div className="mt-2 flex flex-col gap-6">
      {rows.map((row, ri) => (
        <div
          key={ri}
          className={cn(
            "grid gap-4",
            row.length === 1 && PANEL_MAP[row[0]]?.span === "full" && "grid-cols-1",
            row.length === 1 && PANEL_MAP[row[0]]?.span === "2col" && "grid-cols-1 lg:grid-cols-3",
            row.length === 2 && "grid-cols-1 lg:grid-cols-3",
            row.length === 3 && "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
            row.length === 4 && "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
          )}
        >
          {row.map((id) => {
            const def = PANEL_MAP[id];
            if (!def) return null;
            const spanClass =
              def.span === "2col"
                ? row.length > 1
                  ? "lg:col-span-2"
                  : ""
                : "";
            return (
              <div key={id} className={cn("min-w-0", spanClass)}>
                <PanelWrapper def={def} />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function PanelWrapper({ def }: { def: PanelDef }) {
  return <div className="animate-fade-in">{def.render()}</div>;
}
