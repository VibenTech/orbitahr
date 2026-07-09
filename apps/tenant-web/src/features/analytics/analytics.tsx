"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  BarChart3,
  Plus,
  Download,
  CalendarClock,
  Users,
  TrendingDown,
  Clock,
  DollarSign,
  ChevronDown,
  ArrowUpRight,
  ArrowDownRight,
  Building2,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { toast } from "sonner";

/* ----------------------------------------------------------------------------
 * Dummy data
 * -------------------------------------------------------------------------- */

const HEADCOUNT_TREND = [
  { m: "Oct", total: 218 },
  { m: "Nov", total: 224 },
  { m: "Dec", total: 231 },
  { m: "Jan", total: 238 },
  { m: "Feb", total: 243 },
  { m: "Mar", total: 248 },
];

const HIRES_EXITS = [
  { m: "Oct", hires: 6, exits: 2 },
  { m: "Nov", hires: 8, exits: 2 },
  { m: "Dec", hires: 9, exits: 3 },
  { m: "Jan", hires: 10, exits: 3 },
  { m: "Feb", hires: 7, exits: 2 },
  { m: "Mar", hires: 8, exits: 3 },
];

const ATTRITION_TREND = [
  { m: "Oct", rate: 7.4 },
  { m: "Nov", rate: 7.1 },
  { m: "Dec", rate: 6.8 },
  { m: "Jan", rate: 6.6 },
  { m: "Feb", rate: 6.4 },
  { m: "Mar", rate: 6.2 },
];

const COST_BREAKDOWN = [
  { m: "Oct", agency: 2200, referrals: 900, internal: 1400, tools: 480 },
  { m: "Nov", agency: 2600, referrals: 1100, internal: 1200, tools: 520 },
  { m: "Dec", agency: 1800, referrals: 700, internal: 1500, tools: 460 },
  { m: "Jan", agency: 3200, referrals: 1300, internal: 1700, tools: 540 },
  { m: "Feb", agency: 2400, referrals: 1000, internal: 1300, tools: 500 },
  { m: "Mar", agency: 2800, referrals: 1200, internal: 1500, tools: 520 },
];

type DeptAnalytics = {
  id: string;
  dept: string;
  headcount: number;
  growth: number; // % change
  attrition: number; // %
  avgTenure: number; // years
  diversity: number; // %
  openRoles: number;
  budget: number; // USD
  spent: number; // USD
};

const DEPARTMENTS: DeptAnalytics[] = [
  { id: "d1", dept: "Engineering", headcount: 66, growth: 12, attrition: 5.1, avgTenure: 2.6, diversity: 41, openRoles: 5, budget: 9_800_000, spent: 7_240_000 },
  { id: "d2", dept: "Sales", headcount: 25, growth: 8, attrition: 9.4, avgTenure: 1.8, diversity: 48, openRoles: 3, budget: 2_400_000, spent: 1_980_000 },
  { id: "d3", dept: "Design", headcount: 12, growth: 4, attrition: 4.2, avgTenure: 3.1, diversity: 55, openRoles: 1, budget: 1_350_000, spent: 1_120_000 },
  { id: "d4", dept: "Operations", headcount: 22, growth: 6, attrition: 7.2, avgTenure: 2.2, diversity: 44, openRoles: 2, budget: 1_780_000, spent: 1_510_000 },
  { id: "d5", dept: "People", headcount: 8, growth: 0, attrition: 3.8, avgTenure: 3.4, diversity: 62, openRoles: 0, budget: 980_000, spent: 820_000 },
  { id: "d6", dept: "Finance", headcount: 15, growth: 3, attrition: 6.5, avgTenure: 2.9, diversity: 47, openRoles: 1, budget: 1_650_000, spent: 1_410_000 },
  { id: "d7", dept: "Marketing", headcount: 18, growth: 11, attrition: 8.1, avgTenure: 2.0, diversity: 53, openRoles: 2, budget: 1_520_000, spent: 1_280_000 },
  { id: "d8", dept: "Customer Success", headcount: 32, growth: 9, attrition: 11.2, avgTenure: 1.6, diversity: 50, openRoles: 4, budget: 2_240_000, spent: 1_870_000 },
  { id: "d9", dept: "Legal", headcount: 6, growth: 2, attrition: 4.8, avgTenure: 3.8, diversity: 49, openRoles: 0, budget: 1_180_000, spent: 1_060_000 },
  { id: "d10", dept: "IT", headcount: 14, growth: 5, attrition: 6.0, avgTenure: 2.7, diversity: 38, openRoles: 1, budget: 1_420_000, spent: 1_180_000 },
  { id: "d11", dept: "Product", headcount: 20, growth: 14, attrition: 4.4, avgTenure: 2.4, diversity: 46, openRoles: 2, budget: 2_120_000, spent: 1_680_000 },
  { id: "d12", dept: "Data & Analytics", headcount: 10, growth: 7, attrition: 5.5, avgTenure: 2.5, diversity: 42, openRoles: 1, budget: 1_580_000, spent: 1_290_000 },
];

const TOP_MOVERS = [
  { label: "Engineering headcount", value: "+8", delta: 12.1, up: true },
  { label: "Customer Success attrition", value: "11.2%", delta: 1.8, up: false },
  { label: "Avg tenure — Design", value: "3.1y", delta: 0.3, up: true },
  { label: "Diversity — People", value: "62%", delta: 4.0, up: true },
  { label: "Cost per hire — Sales", value: "$5,210", delta: -2.4, up: false },
  { label: "Open roles — Engineering", value: "5", delta: -1, up: false },
];

const FILTER_CHIPS = [
  { label: "Date range", value: "Last 6 months" },
  { label: "Department", value: "All" },
  { label: "Employment type", value: "All" },
  { label: "Compare to", value: "Previous period" },
];

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 13,
  boxShadow: "var(--shadow-lg)",
};

const currency = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/* ----------------------------------------------------------------------------
 * Columns
 * -------------------------------------------------------------------------- */

const columns: Column<DeptAnalytics>[] = [
  {
    key: "dept",
    header: "Department",
    sortValue: (r) => r.dept,
    cell: (r) => (
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
          <Building2 className="h-4 w-4" />
        </div>
        <span className="font-medium text-foreground">{r.dept}</span>
      </div>
    ),
  },
  {
    key: "headcount",
    header: "Headcount",
    align: "right",
    sortValue: (r) => r.headcount,
    cell: (r) => <span className="tabular-nums font-medium">{r.headcount}</span>,
  },
  {
    key: "growth",
    header: "Growth",
    align: "right",
    sortValue: (r) => r.growth,
    cell: (r) => (
      <span
        className={cn(
          "inline-flex items-center gap-0.5 tabular-nums text-[13px] font-medium",
          r.growth >= 0 ? "text-success" : "text-destructive",
        )}
      >
        {r.growth >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
        {Math.abs(r.growth)}%
      </span>
    ),
  },
  {
    key: "attrition",
    header: "Attrition",
    align: "right",
    sortValue: (r) => r.attrition,
    cell: (r) => (
      <span
        className={cn(
          "tabular-nums font-medium",
          r.attrition >= 9 ? "text-destructive" : r.attrition >= 7 ? "text-[oklch(0.42_0.08_75)] dark:text-warning" : "text-foreground",
        )}
      >
        {r.attrition.toFixed(1)}%
      </span>
    ),
  },
  {
    key: "avgTenure",
    header: "Avg Tenure",
    align: "right",
    sortValue: (r) => r.avgTenure,
    cell: (r) => <span className="tabular-nums">{r.avgTenure.toFixed(1)}y</span>,
  },
  {
    key: "diversity",
    header: "Diversity",
    align: "right",
    sortValue: (r) => r.diversity,
    cell: (r) => (
      <div className="flex items-center justify-end gap-2">
        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-info"
            style={{ width: `${r.diversity}%` }}
          />
        </div>
        <span className="tabular-nums text-[13px]">{r.diversity}%</span>
      </div>
    ),
  },
  {
    key: "openRoles",
    header: "Open Roles",
    align: "right",
    sortValue: (r) => r.openRoles,
    cell: (r) =>
      r.openRoles > 0 ? (
        <Badge variant="warning" size="sm">{r.openRoles} open</Badge>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    key: "budget",
    header: "Budget",
    align: "right",
    sortValue: (r) => r.budget,
    cell: (r) => <span className="tabular-nums">{currency(r.budget)}</span>,
  },
  {
    key: "spent",
    header: "Spent (YTD)",
    align: "right",
    sortValue: (r) => r.spent,
    cell: (r) => {
      const pct = Math.round((r.spent / r.budget) * 100);
      return (
        <div className="flex flex-col items-end gap-1">
          <span className="tabular-nums text-[13px] font-medium">{currency(r.spent)}</span>
          <div className="h-1 w-20 overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full",
                pct >= 90 ? "bg-destructive" : pct >= 75 ? "bg-warning" : "bg-success",
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      );
    },
  },
  {
    key: "actions",
    header: "",
    width: "60px",
    align: "center",
    hideable: false,
    cell: (r) => (
      <div className="flex items-center justify-end">
        <RowActions items={RowActionPresets.generic(r.dept)} />
      </div>
    ),
  },
];

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function AnalyticsModule() {
  return (
    <ModuleScaffold>
      <PageHeader
        title="Analytics"
        description="Cross-module HR insights"
        icon={<BarChart3 className="h-5 w-5" />}
        breadcrumbs={[{ label: "Insights" }, { label: "Analytics" }]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-report")}>
              <Plus className="h-4 w-4" /> New report
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("analytics")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => toast.success("Schedule report — opened")}>
              <CalendarClock className="h-4 w-4" /> Schedule
            </Button>
          </>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Headcount"
          value="248"
          change={3.4}
          changeLabel="vs last month"
          icon={Users}
          tone="primary"
          trend={[218, 224, 231, 238, 243, 248]}
        />
        <StatCard
          label="Attrition"
          value="6.2%"
          change={-2.4}
          changeLabel="vs last month"
          icon={TrendingDown}
          tone="success"
          trend={[7.4, 7.1, 6.8, 6.6, 6.4, 6.2]}
        />
        <StatCard
          label="Avg Tenure"
          value="2.4y"
          change={1.2}
          changeLabel="vs last quarter"
          icon={Clock}
          tone="info"
          trend={[2.1, 2.2, 2.2, 2.3, 2.3, 2.4]}
        />
        <StatCard
          label="Cost per Hire"
          value="$4,820"
          change={-1.8}
          changeLabel="vs last month"
          icon={DollarSign}
          tone="warning"
          trend={[5_240, 5_180, 5_060, 4_980, 4_910, 4_820]}
        />
      </div>

      {/* Filter chips */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {FILTER_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => toast.success(`Filtering by ${chip.label}`)}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] shadow-premium transition-colors hover:border-primary/30 hover:bg-primary/5"
          >
            <span className="text-muted-foreground">{chip.label}</span>
            <span className="font-medium text-foreground">{chip.value}</span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
        ))}
        <Button variant="ghost" size="sm" className="text-[13px] text-muted-foreground" onClick={() => toast.success("Filters reset")}>
          Reset
        </Button>
      </div>

      {/* Charts grid — fixed heights, min-w-0 to prevent overflow */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Headcount area chart */}
        <Card className="min-w-0">
          <CardHeader className="flex-row items-start justify-between">
            <div className="min-w-0">
              <CardTitle>Headcount Trend</CardTitle>
              <CardDescription>Total active employees over the last 6 months</CardDescription>
            </div>
            <Badge variant="success" dot>+30 in 6mo</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={HEADCOUNT_TREND} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="hcArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis domain={[200, 260]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="total" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} fill="url(#hcArea)" dot={{ r: 3, fill: "oklch(0.55 0.18 255)" }} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Hires vs exits */}
        <Card className="min-w-0">
          <CardHeader className="flex-row items-start justify-between">
            <div className="min-w-0">
              <CardTitle>Hires vs Exits</CardTitle>
              <CardDescription>Monthly workforce flow</CardDescription>
            </div>
            <div className="flex items-center gap-3 text-[12px]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.62 0.15 150)" }} />
                <span className="text-muted-foreground">Hires</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.58 0.21 27)" }} />
                <span className="text-muted-foreground">Exits</span>
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={HIRES_EXITS} margin={{ left: -16, right: 8, top: 8, bottom: 0 }} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
                  <Bar dataKey="hires" fill="oklch(0.62 0.15 150)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="exits" fill="oklch(0.58 0.21 27)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Attrition trend */}
        <Card className="min-w-0">
          <CardHeader className="flex-row items-start justify-between">
            <div className="min-w-0">
              <CardTitle>Attrition Trend</CardTitle>
              <CardDescription>Rolling 6-month attrition rate</CardDescription>
            </div>
            <Badge variant="success" dot>−1.2pp</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={ATTRITION_TREND} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis domain={[5, 8]} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v}%`} />
                  <Line type="monotone" dataKey="rate" stroke="oklch(0.74 0.16 75)" strokeWidth={2.5} dot={{ r: 3, fill: "oklch(0.74 0.16 75)" }} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Cost breakdown */}
        <Card className="min-w-0">
          <CardHeader className="flex-row items-start justify-between">
            <div className="min-w-0">
              <CardTitle>Cost Breakdown</CardTitle>
              <CardDescription>Hiring cost composition over time</CardDescription>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[12px]">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.55 0.18 255)" }} /><span className="text-muted-foreground">Agency</span></span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.62 0.15 150)" }} /><span className="text-muted-foreground">Referrals</span></span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.74 0.16 75)" }} /><span className="text-muted-foreground">Internal</span></span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.6 0.14 280)" }} /><span className="text-muted-foreground">Tools</span></span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={COST_BREAKDOWN} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
                  <Legend wrapperStyle={{ display: "none" }} />
                  <Bar dataKey="agency" stackId="c" fill="oklch(0.55 0.18 255)" maxBarSize={32} />
                  <Bar dataKey="referrals" stackId="c" fill="oklch(0.62 0.15 150)" maxBarSize={32} />
                  <Bar dataKey="internal" stackId="c" fill="oklch(0.74 0.16 75)" maxBarSize={32} />
                  <Bar dataKey="tools" stackId="c" fill="oklch(0.6 0.14 280)" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top movers + diversity card */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Top Movers</CardTitle>
              <CardDescription>Metrics with notable week-over-week change</CardDescription>
            </div>
            <Button variant="ghost" size="sm" className="text-[13px]" onClick={() => toast.success("Viewing all movers")}>View all</Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {TOP_MOVERS.map((m, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] text-muted-foreground">{m.label}</p>
                    <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{m.value}</p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-[12px] font-medium tabular-nums",
                      m.up ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
                    )}
                  >
                    {m.up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                    {Math.abs(m.delta)}
                    {typeof m.delta === "number" && Number.isInteger(m.delta) ? "" : "%"}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Mini workforce composition */}
        <Card>
          <CardHeader>
            <CardTitle>Workforce Composition</CardTitle>
            <CardDescription>By employment type</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[200px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={[
                    { name: "Full-time", value: 196, fill: "oklch(0.55 0.18 255)" },
                    { name: "Part-time", value: 22, fill: "oklch(0.62 0.15 150)" },
                    { name: "Contract", value: 18, fill: "oklch(0.74 0.16 75)" },
                    { name: "Intern", value: 12, fill: "oklch(0.6 0.14 280)" },
                  ]}
                  margin={{ left: 0, right: 16, top: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} width={72} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={24}>
                    {[0, 1, 2, 3].map((i) => (
                      <Cell key={i} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Full-time</span>
                <span className="tabular-nums font-medium">79%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Part-time</span>
                <span className="tabular-nums font-medium">9%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Contract</span>
                <span className="tabular-nums font-medium">7%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Intern</span>
                <span className="tabular-nums font-medium">5%</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Department analytics table */}
      <Card className="mt-6">
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Department Analytics</CardTitle>
            <CardDescription>Headcount, attrition, diversity & budget by department</CardDescription>
          </div>
          <Badge variant="secondary">{DEPARTMENTS.length} departments</Badge>
        </CardHeader>
        <CardContent>
          <DataTable<DeptAnalytics>
            columns={columns}
            data={DEPARTMENTS}
            getRowId={(r) => r.id}
            searchKeys={["dept"]}
            searchPlaceholder="Search departments..."
            pageSize={8}
            defaultSort={{ key: "headcount", dir: "desc" }}
            bulkActions={[
              { label: "Export", onClick: () => quickExport("department-analytics") },
              { label: "Compare", onClick: (sel) => toast.success(`Comparing ${sel.length} departments`) },
            ]}
            stickyFirstColumn
          />
        </CardContent>
      </Card>
    </ModuleScaffold>
  );
}
