"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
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
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions, RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useWorkforce } from "@/hooks/use-entities";
import type { WorkforceScenario } from "@/types";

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

/** Derive 3-year HC projection from target headcount and scenario type */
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

/* ------------------------------------------------------------------ */
/*  Reference data (not backed by WorkforceScenario CRUD)              */
/* ------------------------------------------------------------------ */

const HEADCOUNT_TREND = [
  { m: "Oct", actual: 218 },
  { m: "Nov", actual: 224 },
  { m: "Dec", actual: 231 },
  { m: "Jan", actual: 238 },
  { m: "Feb", actual: 243 },
  { m: "Mar", actual: 248 },
  { m: "Apr", actual: 252 },
];

const DEPT_BREAKDOWN = [
  { name: "Engineering", value: 66, fill: "oklch(0.55 0.18 255)" },
  { name: "Sales", value: 25, fill: "oklch(0.62 0.15 150)" },
  { name: "Design", value: 12, fill: "oklch(0.74 0.16 75)" },
  { name: "Operations", value: 22, fill: "oklch(0.6 0.14 240)" },
  { name: "People", value: 8, fill: "oklch(0.6 0.14 280)" },
  { name: "Finance", value: 15, fill: "oklch(0.7 0.15 200)" },
];

interface HcRow {
  id: string;
  dept: string;
  current: number;
  planned: number;
  open: number;
  attrition: number;
  growth: number;
}

const HC_ROWS: HcRow[] = [
  { id: "D1", dept: "Engineering", current: 66, planned: 78, open: 6, attrition: 8.2, growth: 18.2 },
  { id: "D2", dept: "Sales", current: 25, planned: 32, open: 4, attrition: 14.5, growth: 28.0 },
  { id: "D3", dept: "Design", current: 12, planned: 14, open: 1, attrition: 5.1, growth: 16.7 },
  { id: "D4", dept: "Operations", current: 22, planned: 24, open: 1, attrition: 9.0, growth: 9.1 },
  { id: "D5", dept: "People", current: 8, planned: 9, open: 1, attrition: 3.5, growth: 12.5 },
  { id: "D6", dept: "Finance", current: 15, planned: 16, open: 1, attrition: 4.2, growth: 6.7 },
];

const FORECAST = [
  { m: "May", base: 256, low: 250, high: 262 },
  { m: "Jun", base: 260, low: 252, high: 268 },
  { m: "Jul", base: 263, low: 253, high: 273 },
  { m: "Aug", base: 266, low: 254, high: 278 },
  { m: "Sep", base: 268, low: 254, high: 282 },
  { m: "Oct", base: 271, low: 255, high: 287 },
  { m: "Nov", base: 273, low: 255, high: 291 },
  { m: "Dec", base: 275, low: 254, high: 296 },
  { m: "Jan", base: 278, low: 254, high: 302 },
  { m: "Feb", base: 280, low: 253, high: 307 },
  { m: "Mar", base: 282, low: 252, high: 312 },
  { m: "Apr", base: 285, low: 251, high: 319 },
];

interface BudgetRow {
  id: string;
  dept: string;
  headcount: number;
  avgSalary: number;
  totalSalary: number;
  benefits: number;
  total: number;
}

const BUDGET_ROWS: BudgetRow[] = [
  { id: "B1", dept: "Engineering", headcount: 78, avgSalary: 142000, totalSalary: 11076000, benefits: 2769000, total: 13845000 },
  { id: "B2", dept: "Sales", headcount: 32, avgSalary: 98000, totalSalary: 3136000, benefits: 784000, total: 3920000 },
  { id: "B3", dept: "Design", headcount: 14, avgSalary: 112000, totalSalary: 1568000, benefits: 392000, total: 1960000 },
  { id: "B4", dept: "Operations", headcount: 24, avgSalary: 78000, totalSalary: 1872000, benefits: 468000, total: 2340000 },
  { id: "B5", dept: "People", headcount: 9, avgSalary: 96000, totalSalary: 864000, benefits: 216000, total: 1080000 },
  { id: "B6", dept: "Finance", headcount: 16, avgSalary: 108000, totalSalary: 1728000, benefits: 432000, total: 2160000 },
];

const CAPACITY_TEAMS = ["Platform", "Mobile", "Frontend", "Design", "Sales Ops", "Finance Ops"];
const CAPACITY_WEEKS = ["W14", "W15", "W16", "W17", "W18", "W19", "W20", "W21"];
// utilization %, color thresholds at runtime
const CAPACITY_MATRIX: number[][] = [
  [82, 78, 85, 92, 88, 76, 70, 64],
  [95, 98, 102, 96, 90, 84, 78, 72],
  [88, 86, 84, 82, 80, 76, 74, 70],
  [72, 76, 80, 78, 76, 72, 68, 66],
  [68, 72, 78, 82, 86, 88, 84, 80],
  [54, 58, 62, 66, 70, 72, 68, 64],
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const currencyFmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const compactCurrency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

function capTone(v: number) {
  if (v >= 100) return "bg-destructive/85 text-white";
  if (v >= 90) return "bg-warning/80 text-[oklch(0.32_0.10_75)]";
  if (v >= 75) return "bg-success/70 text-white";
  if (v >= 60) return "bg-info/60 text-white";
  return "bg-muted text-muted-foreground";
}

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function WorkforceModule() {
  const { items: scenarios, isLoading } = useWorkforce();

  const plannedHc = scenarios.length > 0 ? scenarios.reduce((s, x) => Math.max(s, x.targetHc ?? 0), 0) : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Workforce Planning"
        description="Headcount, capacity and forecasting"
        icon={<LineChartIcon className="h-5 w-5" />}
        breadcrumbs={[{ label: "Talent" }, { label: "Workforce" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("workforce")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-workforce-scenario")}>
              <Plus className="h-4 w-4" /> New scenario
            </Button>
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Current Headcount" value="248" icon={Users} tone="primary" change={2} changeLabel="vs last mo" trend={[218, 224, 231, 238, 243, 248]} />
        <StatCard label="Planned (12mo)" value={plannedHc || "—"} icon={Target} tone="info" change={8} changeLabel="vs current" />
        <StatCard label="Open Reqs" value="14" icon={Briefcase} tone="warning" footer={
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-muted-foreground">6 in Engineering</span>
            <button className="font-medium text-primary hover:underline">View →</button>
          </div>
        } />
        <StatCard label="Forecast Accuracy" value="94%" icon={Gauge} tone="success" change={1.2} changeLabel="vs last qtr" trend={[88, 90, 91, 92, 93, 94]} />
      </div>

      <Tabs defaultValue="overview" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="overview" className="gap-1.5"><Gauge className="h-4 w-4" /> Overview</TabsTrigger>
          <TabsTrigger value="headcount" className="gap-1.5"><Users className="h-4 w-4" /> Headcount</TabsTrigger>
          <TabsTrigger value="capacity" className="gap-1.5"><Layers className="h-4 w-4" /> Capacity</TabsTrigger>
          <TabsTrigger value="forecast" className="gap-1.5"><TrendingUp className="h-4 w-4" /> Forecast</TabsTrigger>
          <TabsTrigger value="scenarios" className="gap-1.5"><Target className="h-4 w-4" /> Scenarios</TabsTrigger>
          <TabsTrigger value="budget" className="gap-1.5"><DollarSign className="h-4 w-4" /> Budget</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <OverviewTab />
        </TabsContent>
        <TabsContent value="headcount">
          <HeadcountTab />
        </TabsContent>
        <TabsContent value="capacity">
          <CapacityTab />
        </TabsContent>
        <TabsContent value="forecast">
          <ForecastTab />
        </TabsContent>
        <TabsContent value="scenarios">
          <ScenariosTab scenarios={scenarios} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="budget">
          <BudgetTab />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Overview                                                           */
/* ------------------------------------------------------------------ */

function OverviewTab() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Headcount trend</CardTitle>
            <CardDescription>Last 7 months · actual HC</CardDescription>
          </div>
          <Badge variant="success" dot>+34 in 7 mo</Badge>
        </CardHeader>
        <CardContent>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={HEADCOUNT_TREND} margin={{ left: -20, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="hcWF" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis domain={[200, 260]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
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
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={DEPT_BREAKDOWN} layout="vertical" margin={{ left: 8, right: 8, top: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis dataKey="name" type="category" tickLine={false} axisLine={false} width={80} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Bar dataKey="value" radius={[0, 6, 6, 0]} maxBarSize={20}>
                  {DEPT_BREAKDOWN.map((d, i) => (
                    <Cell key={i} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Plan at a glance</CardTitle>
          <CardDescription>Workforce plan summary for the next 12 months</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <PlanStat label="Current HC" value="248" tone="text-foreground" />
            <PlanStat label="Planned HC" value="268" tone="text-primary" delta="+20" />
            <PlanStat label="Hires (12mo)" value="58" tone="text-success" />
            <PlanStat label="Attrition" value="8.4%" tone="text-destructive" delta="-1.2pp" />
            <PlanStat label="Total comp budget" value="$24.8M" tone="text-foreground" />
            <PlanStat label="Cost / HC" value="$92.5K" tone="text-foreground" delta="+2.1%" />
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

function HeadcountTab() {
  const columns: Column<HcRow>[] = [
    {
      key: "dept",
      header: "Department",
      sticky: true,
      width: "minmax(180px, 1.5fr)",
      sortValue: (r) => r.dept,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: DEPT_BREAKDOWN.find((d) => d.name === r.dept)?.fill ?? "var(--muted)" }} />
          <span className="text-[13px] font-medium text-foreground">{r.dept}</span>
        </div>
      ),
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
      cell: (r) => <Badge variant="warning" size="sm">{r.open} open</Badge>,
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
        const tone = r.growth >= 15 ? "text-success" : r.growth >= 8 ? "text-primary" : "text-muted-foreground";
        return (
          <span className={cn("inline-flex items-center gap-0.5 text-[13px] font-semibold tabular-nums", tone)}>
            <ArrowUpRight className="h-3 w-3" />+{r.growth.toFixed(1)}%
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end">
          <RowActions items={RowActionPresets.generic(r.dept)} />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={HC_ROWS}
      getRowId={(r) => r.id}
      searchKeys={["dept"]}
      searchPlaceholder="Search departments..."
      defaultSort={{ key: "current", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        { label: "Export", icon: Download, onClick: () => quickExport("headcount") },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Capacity heatmap                                                   */
/* ------------------------------------------------------------------ */

function CapacityTab() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Team capacity heatmap</CardTitle>
            <CardDescription>Utilization % by team × week · target range 70–90%</CardDescription>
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
              {/* Header row */}
              <div className="grid grid-cols-[140px_repeat(8,1fr)] gap-2 pb-2">
                <div />
                {CAPACITY_WEEKS.map((w) => (
                  <div key={w} className="text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{w}</div>
                ))}
              </div>
              {/* Rows */}
              {CAPACITY_MATRIX.map((row, i) => (
                <div key={i} className="grid grid-cols-[140px_repeat(8,1fr)] gap-2 pb-2">
                  <div className="flex items-center text-[13px] font-medium text-foreground">{CAPACITY_TEAMS[i]}</div>
                  {row.map((v, j) => (
                    <div
                      key={j}
                      className={cn(
                        "flex h-14 items-center justify-center rounded-lg text-[12px] font-semibold tabular-nums transition-transform hover:scale-105",
                        capTone(v),
                      )}
                      title={`${CAPACITY_TEAMS[i]} · ${CAPACITY_WEEKS[j]} · ${v}%`}
                    >
                      {v}%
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
            <CardDescription>Above 90% utilization this week</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { team: "Mobile", value: 102, note: "Over capacity — risk of burnout" },
              { team: "Platform", value: 92, note: "At target ceiling" },
              { team: "Sales Ops", value: 88, note: "Approaching ceiling" },
            ].map((t) => (
              <div key={t.team} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div>
                  <p className="text-[13px] font-medium text-foreground">{t.team}</p>
                  <p className="text-[11px] text-muted-foreground">{t.note}</p>
                </div>
                <Badge variant={t.value >= 100 ? "destructive" : "warning"} dot>{t.value}%</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Underutilized</CardTitle>
            <CardDescription>Below 60% — opportunities to redeploy</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { team: "Finance Ops", value: 54, note: "Cyclical — month-end spike" },
              { team: "Design", value: 68, note: "Below target band" },
            ].map((t) => (
              <div key={t.team} className="flex items-center justify-between rounded-lg border border-border p-3">
                <div>
                  <p className="text-[13px] font-medium text-foreground">{t.team}</p>
                  <p className="text-[11px] text-muted-foreground">{t.note}</p>
                </div>
                <Badge variant="secondary" dot>{t.value}%</Badge>
              </div>
            ))}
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
            <p>Mobile team is over-capacity. Reallocate <span className="font-medium text-foreground">2 engineers</span> from Platform for the next 3 weeks.</p>
            <p>Sales Ops needs <span className="font-medium text-foreground">1 additional hire</span> for the Q2 expansion.</p>
            <Button variant="subtle" size="sm" className="mt-2 w-full gap-1.5" onClick={() => toast.success("Capacity suggestion applied")}>
              Apply suggestion <ChevronRight className="h-3.5 w-3.5" />
            </Button>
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
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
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
              <AreaChart data={FORECAST} margin={{ left: -20, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="fcBand" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.6 0.14 240)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="oklch(0.6 0.14 240)" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis domain={[240, 320]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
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
            <CardDescription>Apr 2026 → Apr 2027</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ForecastStat label="Start HC" value="252" />
            <ForecastStat label="End HC (base)" value="285" tone="text-primary" delta="+33" />
            <ForecastStat label="End HC (high)" value="319" tone="text-success" delta="+67" />
            <ForecastStat label="End HC (low)" value="251" tone="text-muted-foreground" delta="-1" />
            <div className="rounded-lg border border-border p-3">
              <p className="text-[12px] text-muted-foreground">Confidence</p>
              <p className="mt-0.5 text-[15px] font-semibold text-foreground">94% accuracy</p>
              <p className="mt-1 text-[11px] text-muted-foreground">based on 6-mo backtest</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-warning/20 bg-warning/5">
          <CardHeader className="flex-row items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/20 text-warning">
              <ArrowDownRight className="h-4 w-4" />
            </div>
            <CardTitle className="text-[14px]">Risk factor</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-[13px] text-muted-foreground">
            <p>Sales attrition (14.5%) is above the model threshold. Low scenario probability <span className="font-medium text-foreground">increased to 28%</span>.</p>
          </CardContent>
        </Card>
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

function ScenariosTab({ scenarios, isLoading }: { scenarios: WorkforceScenario[]; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (scenarios.length === 0) {
    return (
      <EmptyState
        icon={Target}
        title="No workforce scenarios"
        description="Create your first scenario to model headcount projections and budget plans."
        primaryLabel="New scenario"
        primaryAction={() => openActionById("create-workforce-scenario")}
      />
    );
  }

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
          const hires = Math.max(0, (s.targetHc ?? 0) - 248);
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
                  entity="workforce"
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
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Hires needed (vs current 248)</p>
                  <p className="text-[15px] font-semibold tabular-nums text-foreground">+{hires}</p>
                </div>
                <p className="text-[12px] leading-snug text-muted-foreground">{s.notes}</p>
              </CardContent>
              <CardFooter className="gap-2 border-t border-border/60">
                <Button variant="outline" size="sm" className="flex-1 text-[13px]" onClick={() => toast.success(`Comparing ${s.name}`)}>Compare</Button>
                <Button variant="subtle" size="sm" className="flex-1 text-[13px]" onClick={() => toast.success(`${s.name} set as active plan`)}>Set as plan</Button>
              </CardFooter>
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
              <LineChart
                data={[
                  { year: "Today", Conservative: 248, Base: 248, Aggressive: 248 },
                  { year: "Y1", Conservative: 268, Base: 274, Aggressive: 286 },
                  { year: "Y2", Conservative: 282, Base: 296, Aggressive: 322 },
                  { year: "Y3", Conservative: 295, Base: 318, Aggressive: 358 },
                ]}
                margin={{ left: -20, right: 8, top: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="year" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis domain={[240, 380]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="Conservative" stroke="oklch(0.6 0.14 240)" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Base" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Aggressive" stroke="oklch(0.74 0.16 75)" strokeWidth={2} dot={{ r: 3 }} />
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
  const total = BUDGET_ROWS.reduce((s, r) => s + r.total, 0);
  const columns: Column<BudgetRow>[] = [
    {
      key: "dept",
      header: "Department",
      sticky: true,
      width: "minmax(180px, 1.4fr)",
      sortValue: (r) => r.dept,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: DEPT_BREAKDOWN.find((d) => d.name === r.dept)?.fill ?? "var(--muted)" }} />
          <span className="text-[13px] font-medium text-foreground">{r.dept}</span>
        </div>
      ),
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
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end">
          <RowActions items={RowActionPresets.generic(r.dept)} />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="sm:col-span-3">
          <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-[13px] text-muted-foreground">Total annual headcount cost</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums text-foreground">{currencyFmt.format(total)}</p>
            </div>
            <div className="flex flex-wrap gap-4">
              <div>
                <p className="text-[12px] text-muted-foreground">Salary</p>
                <p className="text-[15px] font-semibold tabular-nums text-foreground">{compactCurrency.format(BUDGET_ROWS.reduce((s, r) => s + r.totalSalary, 0))}</p>
              </div>
              <div>
                <p className="text-[12px] text-muted-foreground">Benefits</p>
                <p className="text-[15px] font-semibold tabular-nums text-foreground">{compactCurrency.format(BUDGET_ROWS.reduce((s, r) => s + r.benefits, 0))}</p>
              </div>
              <div>
                <p className="text-[12px] text-muted-foreground">Cost / HC</p>
                <p className="text-[15px] font-semibold tabular-nums text-foreground">{currencyFmt.format(total / BUDGET_ROWS.reduce((s, r) => s + r.headcount, 0))}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <DataTable
        columns={columns}
        data={BUDGET_ROWS}
        getRowId={(r) => r.id}
        searchKeys={["dept"]}
        searchPlaceholder="Search departments..."
        defaultSort={{ key: "total", dir: "desc" }}
        pageSize={10}
        bulkActions={[
          { label: "Export", icon: Download, onClick: () => quickExport("workforce-budget") },
        ]}
      />
    </div>
  );
}
