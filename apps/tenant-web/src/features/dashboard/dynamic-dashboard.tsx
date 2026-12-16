"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { PANEL_MAP } from "@/lib/orbita/panel-registry";
import { defaultPanelsForRoleName, panelInPlan } from "@/lib/orbita/panel-config";
import { dashboardApi } from "@/lib/api/dashboard";
import { DashboardDataProvider } from "@/features/dashboard/dashboard-data";
import { useUser } from "@/lib/stores/auth-store";
import { OpenSurveysCard } from "@/features/team-pulse/open-surveys-card";
import { useCan, usePlanFeatures } from "@/hooks/use-permission";
import { cn } from "@/lib/utils";
import { LayoutDashboard, SlidersHorizontal } from "lucide-react";

export function DynamicDashboard() {
  const router = useRouter();
  const user = useUser();
  const features = usePlanFeatures();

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
    const ids = savedPanels && savedPanels.length > 0 ? savedPanels : defaultPanelsForRoleName(user?.roleName ?? "", user?.permissionRules);
    const included = ids.filter((id) => panelInPlan(id, features));
    // Greeting is locked — always first, even if a saved config predates it.
    return included.includes("greeting") ? included : ["greeting", ...included];
  }, [savedPanels, user?.roleName, user?.permissionRules, features]);

  const canConfigure = useCan("settings", "edit");

  return (
    <ModuleScaffold>
      <PageHeader
        title="Dashboard"
        description={`Personalized for ${user?.roleName || "your role"}`}
        icon={<LayoutDashboard className="h-5 w-5" />}
        actions={
          canConfigure ? (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => router.push("/settings")}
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
/* Layout engine — arranges panels into a gap-free responsive grid      */
/* ------------------------------------------------------------------ */

type Block = { kind: "full" | "kpis" | "row"; ids: string[] };

const unitsOf = (id: string) => (PANEL_MAP[id]?.span === "2col" ? 2 : 1);

/**
 * Full-width panels split the layout into sections. Within a section the short KPI
 * cards come first, then the taller lists and charts in rows of up to 3 columns, so
 * cards that share a row are of similar height. Configured order is kept within each kind.
 */
function toBlocks(panels: string[]): Block[] {
  const blocks: Block[] = [];
  let kpis: string[] = [];
  let others: string[] = [];

  const flush = () => {
    if (kpis.length) blocks.push({ kind: "kpis", ids: kpis });
    let row: string[] = [];
    let units = 0;
    for (const id of others) {
      if (units + unitsOf(id) > 3) {
        blocks.push({ kind: "row", ids: row });
        row = [];
        units = 0;
      }
      row.push(id);
      units += unitsOf(id);
    }
    if (row.length) blocks.push({ kind: "row", ids: row });
    kpis = [];
    others = [];
  };

  for (const id of panels) {
    const def = PANEL_MAP[id];
    if (!def) continue;
    if (def.span === "full") {
      flush();
      blocks.push({ kind: "full", ids: [id] });
    } else if (def.category === "kpi") {
      kpis.push(id);
    } else {
      others.push(id);
    }
  }
  flush();
  return blocks;
}

export function DynamicPanelLayout({ panels }: { panels: string[] }) {
  return (
    <div className="mt-4 flex flex-col gap-4">
      {toBlocks(panels).map((block) => {
        const key = block.ids.join();
        if (block.kind === "full") return <PanelWrapper key={key} id={block.ids[0]} />;
        if (block.kind === "kpis") return <KpiRow key={key} ids={block.ids} />;
        const units = block.ids.reduce((sum, id) => sum + unitsOf(id), 0);
        const threeSingles = block.ids.length === 3;
        return (
          <div
            key={key}
            className={cn(
              "grid grid-cols-1 gap-4",
              threeSingles && "sm:grid-cols-2",
              units === 2 && "lg:grid-cols-2",
              units === 3 && "lg:grid-cols-3",
            )}
          >
            {block.ids.map((id, i) => (
              <PanelWrapper
                key={id}
                id={id}
                className={cn(
                  unitsOf(id) === 2 && "lg:col-span-2",
                  threeSingles && i === 2 && "sm:col-span-2 lg:col-span-1",
                )}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}

const KPI_BASIS: Record<number, string> = {
  1: "",
  2: "",
  3: "lg:basis-[calc((100%-2rem)/3)]",
  4: "lg:basis-[calc((100%-3rem)/4)]",
};

/** Cards per row on wide screens, chosen so the last row never holds a lone card (5 is 3 + 2, 7 is 4 + 3). */
function kpisPerRow(count: number): number {
  if (count <= 4) return count;
  return count % 4 === 0 || count % 3 === 1 ? 4 : 3;
}

function KpiRow({ ids }: { ids: string[] }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(ids.length);

  // Panels decide for themselves whether to render (permissions, nothing to show),
  // so count what is actually there.
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const count = () => setVisible([...el.children].filter((c) => c.childElementCount > 0).length);
    count();
    const observer = new MutationObserver(count);
    for (const child of el.children) observer.observe(child, { childList: true });
    return () => observer.disconnect();
  }, [ids]);

  return (
    <div ref={ref} className={cn("flex flex-wrap gap-4", visible === 0 && "hidden")}>
      {ids.map((id) => (
        <PanelWrapper
          key={id}
          id={id}
          className={cn("grow basis-full", visible > 1 && "sm:basis-[calc((100%-1rem)/2)]", KPI_BASIS[kpisPerRow(visible)])}
        />
      ))}
    </div>
  );
}

/** Stretches the panel to its row's height; takes no space when the panel renders nothing. */
function PanelWrapper({ id, className }: { id: string; className?: string }) {
  return <div className={cn("grid min-w-0 grid-cols-1 animate-fade-in empty:hidden", className)}>{PANEL_MAP[id]?.render()}</div>;
}
