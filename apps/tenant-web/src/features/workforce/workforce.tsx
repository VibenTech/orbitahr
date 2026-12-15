"use client";

import * as React from "react";
import Link from "next/link";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { Column } from "@/components/shared/data-table";
import { cn } from "@/lib/utils";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line,
  Legend,
} from "recharts";
import {
  LineChart as LineChartIcon,
  Plus,
  Download,
  Users,
  TrendingUp,
  Briefcase,
  Target,
  Gauge,
  Layers,
  DollarSign,
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
} from "lucide-react";
import { openActionById } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useWorkforce } from "@/hooks/use-entities";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import {
  useWorkforceOverview,
  useWorkforceHeadcount,
  useWorkforceCapacity,
  useWorkforceForecast,
  useWorkforceBudget,
} from "@/hooks/use-workforce-planning";
import { useCan, usePermission } from "@/hooks/use-permission";
import { exportRowsToCsv } from "@/lib/csv-export";
import type { WorkforceScenario, WorkforceHeadcountRow, WorkforceBudgetRow } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

const SCENARIO_TONE: Record<string, { ring: string; chip: "default" | "info" | "warning" | "success" | "destructive"; bar: string }> = {
  conservative: { ring: "border-info/30 ring-info/15", chip: "info", bar: "bg-info" },
  base: { ring: "border-primary/30 ring-primary/15", chip: "default", bar: "bg-primary" },
  aggressive: { ring: "border-warning/30 ring-warning/20", chip: "warning", bar: "bg-warning" },
};

function getScenarioTone(t: string) {
  return SCENARIO_TONE[t?.toLowerCase()] ?? SCENARIO_TONE.base;
}

/** Derive a 3-year HC projection from a scenario's target headcount and type. */
function deriveProjection(targetHc: number, type: string) {
  const t = type?.toLowerCase();
  if (t === "aggressive") {
    return { y1: targetHc, y2: Math.round(targetHc * 1.12), y3: Math.round(targetHc * 1.25) };
  }
  if (t === "conservative") {
    return { y1: targetHc, y2: Math.round(targetHc * 1.05), y3: Math.round(targetHc * 1.10) };
  }
  return { y1: targetHc, y2: Math.round(targetHc * 1.08), y3: Math.round(targetHc * 1.18) };
}

const LINE_COLORS = [
  "oklch(0.6 0.14 240)",
  "oklch(0.55 0.18 255)",
  "oklch(0.74 0.16 75)",
  "oklch(0.62 0.15 150)",
  "oklch(0.6 0.14 280)",
];

const DEPT_COLORS = [
  "oklch(0.55 0.18 255)",
  "oklch(0.62 0.15 150)",
  "oklch(0.74 0.16 75)",
  "oklch(0.6 0.14 240)",
  "oklch(0.6 0.14 280)",
  "oklch(0.7 0.15 200)",
  "oklch(0.58 0.16 25)",
  "oklch(0.65 0.13 320)",
];

function deptColor(index: number) {
  return DEPT_COLORS[index % DEPT_COLORS.length];
}

function capTone(v: number) {
  if (v >= 100) return "bg-destructive/85 text-white";
  if (v >= 90) return "bg-warning/80 text-[oklch(0.32_0.10_75)]";
  if (v >= 75) return "bg-success/70 text-white";
  if (v >= 60) return "bg-info/60 text-white";
  return "bg-muted text-muted-foreground";
}

function pctDelta(current: number, previous: number): number {
  if (!previous) return 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function Spinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function WorkforceModule() {
  const { overview, isLoading: overviewLoading } = useWorkforceOverview();
  const canExport = useCan("workforce", "export");
  const view = usePermission("workforce", "view");
  // Scenarios plan the whole company; the API refuses them to a role limited to part of it.
  const wholeCompany = view.scope === "all";
  const canCreateScenario = useCan("workforce", "create") && wholeCompany;
  const canViewBudget = !view.hiddenFields.includes("budget");
  const canViewJobs = useCan("job", "view");

  const currentHeadcount = overview?.currentHeadcount ?? 0;
  const trendVals = overview?.headcountTrend.map((t) => t.actual) ?? [];
  const hcChange = trendVals.length >= 2 ? pctDelta(trendVals[trendVals.length - 1]!, trendVals[trendVals.length - 2]!) : 0;
  const plannedChange = overview && currentHeadcount > 0 ? pctDelta(overview.plannedHc, currentHeadcount) : 0;

  const handleExportOverview = () => {
    if (!overview) {
      toast.error("Overview data is still loading");
      return;
    }
    exportRowsToCsv(
      "workforce-overview",
      [
        { header: "Department", value: (r: { name: string; value: number }) => r.name },
        { header: "Current Headcount", value: (r: { name: string; value: number }) => r.value },
      ],
      overview.departmentBreakdown,
    );
    toast.success("Workforce overview exported");
  };

  return (
    <ModuleScaffold>
      <PageHeader
        title="Workforce Planning"
        description="Headcount, capacity and forecasting"
        icon={<LineChartIcon className="h-5 w-5" />}
        breadcrumbs={[{ label: "Talent" }, { label: "Workforce" }]}
        actions={
          <React.Fragment>
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExportOverview}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            {canCreateScenario && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-workforce-scenario")}>
                <Plus className="h-4 w-4" /> New scenario
              </Button>
            )}
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Current Headcount"
          value={overviewLoading ? "—" : currentHeadcount}
          icon={Users}
          tone="primary"
          change={hcChange}
          changeLabel="vs last mo"
          trend={trendVals.length ? trendVals : undefined}
        />
        <StatCard
          label="Planned (12mo)"
          value={overviewLoading ? "—" : overview?.plannedHc || "—"}
          icon={Target}
          tone="info"
          change={overview && overview.plannedHc > 0 ? plannedChange : undefined}
          changeLabel="vs current"
        />
        <StatCard
          label="Open Reqs"
          value={overviewLoading ? "—" : overview?.openReqs.total ?? 0}
          icon={Briefcase}
          tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">
                {overview?.openReqs.topDepartment
                  ? `${overview.openReqs.topDepartment.count} in ${overview.openReqs.topDepartment.name}`
                  : "No open requisitions"}
              </span>
              {canViewJobs && (
                <Link href="/jobs" className="font-medium text-primary hover:underline">
                  View →
                </Link>
              )}
            </div>
          }
        />
        <StatCard
          label="Forecast Accuracy"
          value={overviewLoading ? "—" : `${overview?.forecastAccuracy ?? 0}%`}
          icon={Gauge}
          tone="success"
        />
      </div>

      <Tabs defaultValue="overview" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="overview" className="gap-1.5"><Gauge className="h-4 w-4" /> Overview</TabsTrigger>
          <TabsTrigger value="headcount" className="gap-1.5"><Users className="h-4 w-4" /> Headcount</TabsTrigger>
          <TabsTrigger value="capacity" className="gap-1.5"><Layers className="h-4 w-4" /> Capacity</TabsTrigger>
          <TabsTrigger value="forecast" className="gap-1.5"><TrendingUp className="h-4 w-4" /> Forecast</TabsTrigger>
          {wholeCompany && <TabsTrigger value="scenarios" className="gap-1.5"><Target className="h-4 w-4" /> Scenarios</TabsTrigger>}
          {canViewBudget && <TabsTrigger value="budget" className="gap-1.5"><DollarSign className="h-4 w-4" /> Budget</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab isLoading={overviewLoading} overview={overview} />
        </TabsContent>
        <TabsContent value="headcount">
          <HeadcountTab />
        </TabsContent>
        <TabsContent value="capacity">
          <CapacityTab canCreateScenario={canCreateScenario} />
        </TabsContent>
        <TabsContent value="forecast">
          <ForecastTab />
        </TabsContent>
        {wholeCompany && (
          <TabsContent value="scenarios">
            <ScenariosTab canCreateScenario={canCreateScenario} currentHeadcount={currentHeadcount} />
          </TabsContent>
        )}
        {canViewBudget && (
          <TabsContent value="budget">
            <BudgetTab />
          </TabsContent>
        )}
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Overview                                                           */
/* ------------------------------------------------------------------ */

function OverviewTab({ isLoading, overview }: { isLoading: boolean; overview: ReturnType<typeof useWorkforceOverview>["overview"] }) {
  const { code } = useBaseCurrency();
  const currencyFmt = React.useMemo(
    () => new Intl.NumberFormat("en-US", { style: "currency", currency: code, maximumFractionDigits: 0 }),
    [code],
  );
  const compactCurrency = React.useMemo(
    () => new Intl.NumberFormat("en-US", { style: "currency", currency: code, notation: "compact", maximumFractionDigits: 1 }),
    [code],
  );

  if (isLoading) return <Spinner />;
  if (!overview) {
    return <EmptyState icon={Gauge} title="No workforce data" description="Add employees and departments to see workforce metrics." />;
  }

  const trend = overview.headcountTrend;
  const trendDelta = trend.length >= 2 ? trend[trend.length - 1]!.actual - trend[0]!.actual : 0;
  const trendMonths = trend.length;
  const values = trend.map((t) => t.actual);
  const yMin = values.length ? Math.max(0, Math.min(...values) - 5) : 0;
  const yMax = values.length ? Math.max(...values) + 5 : 10;

  const deptData = overview.departmentBreakdown.map((d, i) => ({ ...d, fill: deptColor(i) }));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Headcount trend</CardTitle>
            <CardDescription>Last {trendMonths} months · actual HC</CardDescription>
          </div>
          <Badge variant={trendDelta >= 0 ? "success" : "destructive"} dot>
            {trendDelta >= 0 ? "+" : ""}{trendDelta} in {trendMonths} mo
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ left: -20, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="hcWF" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis domain={[yMin, yMax]} allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Area type="monotone" dataKey="actual" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} fill="url(#hcWF)" dot={{ r: 3, fill: "oklch(0.55 0.18 255)" }} activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Department breakdown</CardTitle>
          <CardDescription>Current HC by team</CardDescription>
        </CardHeader>
        <CardContent>
          {deptData.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-muted-foreground">No department headcount yet</p>
          ) : (
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData} layout="vertical" margin={{ left: 8, right: 8, top: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} width={80} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                  />
                  <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={20}>
                    {deptData.map((d, i) => (
                      <Cell key={i} fill={d.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Plan at a glance</CardTitle>
          <CardDescription>Workforce plan summary for the next 12 months</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <PlanStat label="Current HC" value={String(overview.planAtAGlance.currentHc)} tone="text-foreground" />
            <PlanStat
              label="Planned HC"
              value={String(overview.planAtAGlance.plannedHc)}
              tone="text-primary"
              delta={overview.planAtAGlance.plannedHc > overview.planAtAGlance.currentHc ? `+${overview.planAtAGlance.plannedHc - overview.planAtAGlance.currentHc}` : undefined}
            />
            <PlanStat label="Hires (12mo)" value={String(overview.planAtAGlance.hires12mo)} tone="text-success" />
            <PlanStat label="Attrition" value={`${overview.planAtAGlance.attritionPct.toFixed(1)}%`} tone="text-destructive" />
            {overview.planAtAGlance.totalCompBudget !== undefined && (
              <PlanStat label="Total comp budget" value={compactCurrency.format(overview.planAtAGlance.totalCompBudget)} tone="text-foreground" />
            )}
            {overview.planAtAGlance.costPerHc !== undefined && (
              <PlanStat label="Cost / HC" value={currencyFmt.format(overview.planAtAGlance.costPerHc)} tone="text-foreground" />
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function PlanStat({ label, value, tone, delta }: { label: string; value: string; tone: string; delta?: string }) {
  return (
    <div className="rounded-xl border border-border p-4">
      <p className="text-[12px] text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-xl font-semibold tabular-nums", tone)}>{value}</p>
      {delta && (
        <p className={cn("mt-0.5 text-[12px] tabular-nums", delta.startsWith("-") ? "text-destructive" : "text-success")}>
          {delta}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Headcount                                                          */
/* ------------------------------------------------------------------ */

const HEADCOUNT_CSV_COLUMNS = [
  { header: "Department", value: (r: WorkforceHeadcountRow) => r.dept },
  { header: "Current", value: (r: WorkforceHeadcountRow) => r.current },
  { header: "Planned", value: (r: WorkforceHeadcountRow) => r.planned },
  { header: "Open reqs", value: (r: WorkforceHeadcountRow) => r.open },
  { header: "Attrition %", value: (r: WorkforceHeadcountRow) => r.attrition },
  { header: "Growth %", value: (r: WorkforceHeadcountRow) => r.growth },
];

function HeadcountTab() {
  const { rows, isLoading } = useWorkforceHeadcount();
  const canExport = useCan("workforce", "export");

  const columns: Column<WorkforceHeadcountRow>[] = [
    {
      key: "dept",
      header: "Department",
      sticky: true,
      width: "minmax(180px, 1.5fr)",
      sortValue: (r) => r.dept,
      cell: (r) => {
        const i = rows.findIndex((row) => row.id === r.id);
        return (
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: deptColor(i < 0 ? 0 : i) }} />
            <span className="text-[13px] font-medium text-foreground">{r.dept}</span>
          </div>
        );
      },
    },
    {
      key: "current",
      header: "Current",
      width: "110px",
      align: "right",
      sortValue: (r) => r.current,
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{r.current}</span>,
    },
    {
      key: "planned",
      header: "Planned",
      width: "110px",
      align: "right",
      sortValue: (r) => r.planned,
      cell: (r) => <span className="text-[13px] tabular-nums text-foreground">{r.planned}</span>,
    },
    {
      key: "open",
      header: "Open reqs",
      width: "110px",
      align: "right",
      sortValue: (r) => r.open,
      cell: (r) => (r.open > 0 ? <Badge variant="warning" size="sm">{r.open} open</Badge> : <span className="text-[13px] text-muted-foreground">—</span>),
    },
    {
      key: "attrition",
      header: "Attrition %",
      width: "140px",
      align: "right",
      sortValue: (r) => r.attrition,
      cell: (r) => {
        const tone = r.attrition >= 12 ? "text-destructive" : r.attrition >= 8 ? "text-warning" : "text-success";
        return <span className={cn("text-[13px] font-semibold tabular-nums", tone)}>{r.attrition.toFixed(1)}%</span>;
      },
    },
    {
      key: "growth",
      header: "Growth %",
      width: "140px",
      align: "right",
      sortValue: (r) => r.growth,
      cell: (r) => {
        const positive = r.growth >= 0;
        const tone = r.growth >= 15 ? "text-success" : r.growth >= 8 ? "text-primary" : "text-muted-foreground";
        return (
          <span className={cn("inline-flex items-center gap-0.5 text-[13px] font-semibold tabular-nums", tone)}>
            {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {positive ? "+" : ""}{r.growth.toFixed(1)}%
          </span>
        );
      },
    },
  ];

  if (isLoading) return <Spinner />;
  if (rows.length === 0) {
    return <EmptyState icon={Users} title="No headcount data" description="Add employees to departments to see headcount planning here." />;
  }

  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(r) => r.id}
      searchKeys={["dept"]}
      searchPlaceholder="Search departments..."
      defaultSort={{ key: "current", dir: "desc" }}
      pageSize={10}
      onExport={canExport ? () => {
        exportRowsToCsv("workforce-headcount", HEADCOUNT_CSV_COLUMNS, rows);
        toast.success("Headcount exported");
      } : undefined}
      bulkActions={canExport ? [
        {
          label: "Export",
          icon: Download,
          onClick: (selected) => {
            exportRowsToCsv("workforce-headcount", HEADCOUNT_CSV_COLUMNS, selected);
            toast.success(`${selected.length} department${selected.length === 1 ? "" : "s"} exported`);
          },
        },
      ] : undefined}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Capacity heatmap                                                   */
/* ------------------------------------------------------------------ */

function CapacityTab({ canCreateScenario }: { canCreateScenario: boolean }) {
  const { capacity, isLoading } = useWorkforceCapacity();

  if (isLoading) return <Spinner />;
  if (!capacity || capacity.teams.length === 0) {
    return <EmptyState icon={Layers} title="No capacity data" description="Add employees and open requisitions to departments to see capacity vs plan." />;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-start justify-between max-sm:flex-wrap max-sm:gap-y-3">
          <div>
            <CardTitle>Team capacity vs plan</CardTitle>
            <CardDescription>Actual headcount as % of planned headcount, by department × week</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <LegendChip tone="bg-muted" label="< 60%" />
            <LegendChip tone="bg-info/60" label="60–74%" />
            <LegendChip tone="bg-success/70" label="75–89%" />
            <LegendChip tone="bg-warning/80" label="90–99%" />
            <LegendChip tone="bg-destructive/85" label="≥ 100%" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="grid gap-2 pb-2" style={{ gridTemplateColumns: `140px repeat(${capacity.weeks.length}, 1fr)` }}>
                <div />
                {capacity.weeks.map((w) => (
                  <div key={w} className="text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{w}</div>
                ))}
              </div>
              {capacity.teams.map((t) => (
                <div key={t.id} className="grid gap-2 pb-2" style={{ gridTemplateColumns: `140px repeat(${capacity.weeks.length}, 1fr)` }}>
                  <div className="flex items-center text-[13px] font-medium text-foreground">{t.team}</div>
                  {t.cells.map((c, j) => (
                    <div
                      key={j}
                      className={cn(
                        "flex h-14 items-center justify-center rounded-lg text-[12px] font-semibold tabular-nums transition-transform hover:scale-105",
                        capTone(c.pct),
                      )}
                      title={`${t.team} · ${c.week} · ${c.pct}%`}
                    >
                      {c.pct}%
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">At-capacity teams</CardTitle>
            <CardDescription>Above 90% of planned headcount</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {capacity.atCapacity.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">No teams currently at capacity.</p>
            ) : (
              capacity.atCapacity.map((t) => (
                <div key={t.team} className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <p className="text-[13px] font-medium text-foreground">{t.team}</p>
                    <p className="text-[11px] text-muted-foreground">{t.note}</p>
                  </div>
                  <Badge variant={t.value >= 100 ? "destructive" : "warning"} dot>{t.value}%</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Underutilized</CardTitle>
            <CardDescription>Below 60% of planned headcount</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {capacity.underutilized.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">No underutilized teams.</p>
            ) : (
              capacity.underutilized.map((t) => (
                <div key={t.team} className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <p className="text-[13px] font-medium text-foreground">{t.team}</p>
                    <p className="text-[11px] text-muted-foreground">{t.note}</p>
                  </div>
                  <Badge variant="secondary" dot>{t.value}%</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
          <CardHeader className="flex-row items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-indigo-600 text-white">
              <TrendingUp className="h-4 w-4" />
            </div>
            <CardTitle className="text-[14px]">Capacity recommendation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0 text-[13px] text-muted-foreground">
            <p>{capacity.recommendation}</p>
            {canCreateScenario && (
              <Button variant="subtle" size="sm" className="mt-2 w-full gap-1.5" onClick={() => openActionById("create-workforce-scenario")}>
                Plan a scenario <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function LegendChip({ tone, label }: { tone: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-[11px] text-muted-foreground">
      <span className={cn("h-2.5 w-2.5 rounded-sm", tone)} />
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Forecast — line + confidence band                                  */
/* ------------------------------------------------------------------ */

function ForecastTab() {
  const { forecast, isLoading } = useWorkforceForecast();

  if (isLoading) return <Spinner />;
  if (!forecast) {
    return <EmptyState icon={TrendingUp} title="No forecast data" description="Add employees with hire dates to generate a headcount forecast." />;
  }

  const highs = forecast.series.map((s) => s.high);
  const lows = forecast.series.map((s) => s.low);
  const yMin = Math.max(0, Math.min(...lows, forecast.summary.startHc) - 5);
  const yMax = Math.max(...highs, forecast.summary.startHc) + 5;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between max-sm:flex-wrap max-sm:gap-y-3">
          <div>
            <CardTitle>12-month forecast</CardTitle>
            <CardDescription>Base projection with confidence band (low / high)</CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="info" dot>Base</Badge>
            <Badge variant="secondary" dot>Confidence band</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecast.series} margin={{ left: -20, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="fcBand" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.6 0.14 240)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="oklch(0.6 0.14 240)" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis domain={[yMin, yMax]} allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Area type="monotone" dataKey="high" stroke="none" fill="url(#fcBand)" />
                <Area type="monotone" dataKey="low" stroke="none" fill="var(--card)" />
                <Line type="monotone" dataKey="base" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} dot={{ r: 3, fill: "oklch(0.55 0.18 255)" }} activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Forecast summary</CardTitle>
            <CardDescription>Next 12 months</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ForecastStat label="Start HC" value={String(forecast.summary.startHc)} />
            <ForecastStat
              label="End HC (base)"
              value={String(forecast.summary.endBase)}
              tone="text-primary"
              delta={`${forecast.summary.endBase - forecast.summary.startHc >= 0 ? "+" : ""}${forecast.summary.endBase - forecast.summary.startHc}`}
            />
            <ForecastStat
              label="End HC (high)"
              value={String(forecast.summary.endHigh)}
              tone="text-success"
              delta={`${forecast.summary.endHigh - forecast.summary.startHc >= 0 ? "+" : ""}${forecast.summary.endHigh - forecast.summary.startHc}`}
            />
            <ForecastStat
              label="End HC (low)"
              value={String(forecast.summary.endLow)}
              tone="text-muted-foreground"
              delta={`${forecast.summary.endLow - forecast.summary.startHc >= 0 ? "+" : ""}${forecast.summary.endLow - forecast.summary.startHc}`}
            />
            <div className="rounded-lg border border-border p-3">
              <p className="text-[12px] text-muted-foreground">Confidence</p>
              <p className="mt-0.5 text-[15px] font-semibold text-foreground">{forecast.summary.accuracy}% accuracy</p>
              <p className="mt-1 text-[11px] text-muted-foreground">based on a 6-mo backtest</p>
            </div>
          </CardContent>
        </Card>

        {forecast.risk && (
          <Card className="border-warning/20 bg-warning/5">
            <CardHeader className="flex-row items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/20 text-warning">
                <ArrowDownRight className="h-4 w-4" />
              </div>
              <CardTitle className="text-[14px]">Risk factor</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-[13px] text-muted-foreground">
              <p>{forecast.risk.text}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function ForecastStat({ label, value, tone, delta }: { label: string; value: string; tone?: string; delta?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/60 pb-2 last:border-0 last:pb-0">
      <span className="text-[13px] text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <span className={cn("text-[14px] font-semibold tabular-nums", tone ?? "text-foreground")}>{value}</span>
        {delta && (
          <span className={cn("text-[12px] tabular-nums", delta.startsWith("-") ? "text-destructive" : "text-success")}>
            {delta}
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Scenarios                                                          */
/* ------------------------------------------------------------------ */

function ScenariosTab({ canCreateScenario, currentHeadcount }: { canCreateScenario: boolean; currentHeadcount: number }) {
  const { items: scenarios, isLoading } = useWorkforce();
  const { code } = useBaseCurrency();
  const compactCurrency = React.useMemo(
    () => new Intl.NumberFormat("en-US", { style: "currency", currency: code, notation: "compact", maximumFractionDigits: 1 }),
    [code],
  );

  if (isLoading) {
    return <Spinner />;
  }

  if (scenarios.length === 0) {
    return (
      <EmptyState
        icon={Target}
        title="No workforce scenarios"
        description={canCreateScenario ? "Create your first scenario to model headcount projections and budget plans." : "Headcount and budget scenarios show here."}
        {...(canCreateScenario ? { primaryLabel: "New scenario", primaryAction: () => openActionById("create-workforce-scenario") } : {})}
      />
    );
  }

  const typesPresent = Array.from(new Set(scenarios.map((s) => s.type)));
  const bestByType = new Map(
    typesPresent.map((t) => [t, [...scenarios].filter((s) => s.type === t).sort((a, b) => (b.targetHc ?? 0) - (a.targetHc ?? 0))[0]!]),
  );
  const comparisonData = ["Today", "Y1", "Y2", "Y3"].map((yearLabel, idx) => {
    const row: Record<string, number | string> = { year: yearLabel };
    for (const t of typesPresent) {
      const scenario = bestByType.get(t)!;
      const proj = deriveProjection(scenario.targetHc ?? 0, t);
      row[t] = idx === 0 ? currentHeadcount : idx === 1 ? proj.y1 : idx === 2 ? proj.y2 : proj.y3;
    }
    return row;
  });
  const comparisonMax = Math.max(currentHeadcount, ...comparisonData.flatMap((r) => typesPresent.map((t) => Number(r[t]))), 1);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {scenarios.map((s) => {
          const t = getScenarioTone(s.type);
          const proj = deriveProjection(s.targetHc ?? 0, s.type);
          const allYs = scenarios.flatMap((x) => {
            const p = deriveProjection(x.targetHc ?? 0, x.type);
            return [p.y1, p.y2, p.y3];
          });
          const max = Math.max(...allYs, 1);
          const hires = Math.max(0, (s.targetHc ?? 0) - currentHeadcount);
          return (
            <Card key={s.id} className={cn("ring-1", t.ring)}>
              <CardHeader className="flex-row items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-[16px]">{s.name}</CardTitle>
                    <Badge variant={t.chip} dot>{s.type}</Badge>
                  </div>
                  <CardDescription className="mt-0.5 text-[12px]">{s.timeframe} · 3-year HC projection</CardDescription>
                </div>
                <EntityRowActions
                  entity="workforce" module="workforce"
                  id={s.id}
                  name={s.name}
                  editActionId="create-workforce-scenario"
                />
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <YearBlock label="Y1" value={proj.y1} bar={t.bar} pct={(proj.y1 / max) * 100} />
                  <YearBlock label="Y2" value={proj.y2} bar={t.bar} pct={(proj.y2 / max) * 100} />
                  <YearBlock label="Y3" value={proj.y3} bar={t.bar} pct={(proj.y3 / max) * 100} />
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-border pt-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Target HC</p>
                    <p className="text-[15px] font-semibold tabular-nums text-foreground">{s.targetHc}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Budget</p>
                    <p className="text-[15px] font-semibold tabular-nums text-foreground">{compactCurrency.format(s.budget ?? 0)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-1 border-t border-border pt-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Hires needed (vs current {currentHeadcount})</p>
                  <p className="text-[15px] font-semibold tabular-nums text-foreground">+{hires}</p>
                </div>
                <p className="text-[12px] leading-snug text-muted-foreground">{s.notes}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Scenario comparison</CardTitle>
          <CardDescription>3-year headcount projection by scenario</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={comparisonData} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="year" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis domain={[0, Math.ceil(comparisonMax * 1.1)]} allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {typesPresent.map((t, i) => (
                  <Line key={t} type="monotone" dataKey={t} name={t.charAt(0).toUpperCase() + t.slice(1)} stroke={LINE_COLORS[i % LINE_COLORS.length]} strokeWidth={2.5} dot={{ r: 3 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function YearBlock({ label, value, bar, pct }: { label: string; value: number; bar: string; pct: number }) {
  return (
    <div className="rounded-lg border border-border p-3 text-center">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-[18px] font-semibold tabular-nums text-foreground">{value}</p>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", bar)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Budget                                                             */
/* ------------------------------------------------------------------ */

function BudgetTab() {
  const { budget, isLoading } = useWorkforceBudget();
  const { code } = useBaseCurrency();
  const canExport = useCan("workforce", "export");
  const currencyFmt = React.useMemo(
    () => new Intl.NumberFormat("en-US", { style: "currency", currency: code, maximumFractionDigits: 0 }),
    [code],
  );
  const compactCurrency = React.useMemo(
    () => new Intl.NumberFormat("en-US", { style: "currency", currency: code, notation: "compact", maximumFractionDigits: 1 }),
    [code],
  );

  const csvColumns = React.useMemo(
    () => [
      { header: "Department", value: (r: WorkforceBudgetRow) => r.dept },
      { header: "Planned HC", value: (r: WorkforceBudgetRow) => r.headcount },
      { header: "Avg salary", value: (r: WorkforceBudgetRow) => r.avgSalary },
      { header: "Total salary", value: (r: WorkforceBudgetRow) => r.totalSalary },
      { header: "Benefits", value: (r: WorkforceBudgetRow) => r.benefits },
      { header: "Total cost", value: (r: WorkforceBudgetRow) => r.total },
    ],
    [],
  );

  const columns: Column<WorkforceBudgetRow>[] = [
    {
      key: "dept",
      header: "Department",
      sticky: true,
      width: "minmax(180px, 1.4fr)",
      sortValue: (r) => r.dept,
      cell: (r) => {
        const i = (budget?.rows ?? []).findIndex((row) => row.id === r.id);
        return (
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: deptColor(i < 0 ? 0 : i) }} />
            <span className="text-[13px] font-medium text-foreground">{r.dept}</span>
          </div>
        );
      },
    },
    {
      key: "headcount",
      header: "Planned HC",
      width: "110px",
      align: "right",
      sortValue: (r) => r.headcount,
      cell: (r) => <span className="text-[13px] tabular-nums text-foreground">{r.headcount}</span>,
    },
    {
      key: "avgSalary",
      header: "Avg salary",
      width: "130px",
      align: "right",
      sortValue: (r) => r.avgSalary,
      cell: (r) => <span className="text-[13px] tabular-nums text-foreground">{currencyFmt.format(r.avgSalary)}</span>,
    },
    {
      key: "totalSalary",
      header: "Total salary",
      width: "150px",
      align: "right",
      sortValue: (r) => r.totalSalary,
      cell: (r) => <span className="text-[13px] font-medium tabular-nums text-foreground">{currencyFmt.format(r.totalSalary)}</span>,
    },
    {
      key: "benefits",
      header: "Benefits (25%)",
      width: "140px",
      align: "right",
      sortValue: (r) => r.benefits,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{currencyFmt.format(r.benefits)}</span>,
    },
    {
      key: "total",
      header: "Total cost",
      width: "150px",
      align: "right",
      sortValue: (r) => r.total,
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{currencyFmt.format(r.total)}</span>,
    },
  ];

  if (isLoading) return <Spinner />;
  if (!budget || budget.rows.length === 0) {
    return <EmptyState icon={DollarSign} title="No budget data" description="Add employee compensation and departments to see a workforce budget breakdown." />;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="sm:col-span-3">
          <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-[13px] text-muted-foreground">Total annual headcount cost</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums text-foreground">{currencyFmt.format(budget.totals.total)}</p>
            </div>
            <div className="flex flex-wrap gap-4">
              <div>
                <p className="text-[12px] text-muted-foreground">Salary</p>
                <p className="text-[15px] font-semibold tabular-nums text-foreground">{compactCurrency.format(budget.totals.totalSalary)}</p>
              </div>
              <div>
                <p className="text-[12px] text-muted-foreground">Benefits</p>
                <p className="text-[15px] font-semibold tabular-nums text-foreground">{compactCurrency.format(budget.totals.benefits)}</p>
              </div>
              <div>
                <p className="text-[12px] text-muted-foreground">Cost / HC</p>
                <p className="text-[15px] font-semibold tabular-nums text-foreground">
                  {currencyFmt.format(budget.totals.headcount > 0 ? budget.totals.total / budget.totals.headcount : 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <DataTable
        columns={columns}
        data={budget.rows}
        getRowId={(r) => r.id}
        searchKeys={["dept"]}
        searchPlaceholder="Search departments..."
        defaultSort={{ key: "total", dir: "desc" }}
        pageSize={10}
        onExport={canExport ? () => {
          exportRowsToCsv("workforce-budget", csvColumns, budget.rows);
          toast.success("Budget exported");
        } : undefined}
        bulkActions={canExport ? [
          {
            label: "Export",
            icon: Download,
            onClick: (selected) => {
              exportRowsToCsv("workforce-budget", csvColumns, selected);
              toast.success(`${selected.length} department${selected.length === 1 ? "" : "s"} exported`);
            },
          },
        ] : undefined}
      />
    </div>
  );
}
