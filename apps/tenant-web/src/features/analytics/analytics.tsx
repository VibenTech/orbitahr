"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { FilterPopover } from "@/components/shared/filter-popover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  BarChart3,
  Download,
  Users,
  TrendingDown,
  Clock,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  Building2,
  Briefcase,
  Loader2,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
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
import { RowActions } from "@/components/shared/row-actions";
import { exportRowsToCsv } from "@/lib/csv-export";
import { toast } from "sonner";
import { analyticsApi, type AnalyticsFilters, type AnalyticsSummary, type CurrencyAmount } from "@/lib/api/analytics";
import { useDepartments } from "@/hooks/use-entities";
import { useCanExport, usePermission } from "@/hooks/use-permission";

/* ----------------------------------------------------------------------------
 * Helpers
 * -------------------------------------------------------------------------- */

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 13,
  boxShadow: "var(--shadow-lg)",
};

function formatCurrency(n: number, code: string): string {
  try {
    return n.toLocaleString("en-US", { style: "currency", currency: code, maximumFractionDigits: 0 });
  } catch {
    return `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  }
}

/** "$72,000 · PKR 900,000": one figure per currency. */
function formatAmounts(amounts: CurrencyAmount[]): string {
  return amounts.length > 0 ? amounts.map((a) => formatCurrency(a.amount, a.currencyCode)).join(" · ") : "—";
}

function currencyCodes(rows: { currencyCode: string }[]): string[] {
  return [...new Set(rows.map((r) => r.currencyCode))];
}

type DeptRow = AnalyticsSummary["departments"][number];

const RANGE_OPTIONS = [
  { label: "Last 3 months", value: "3" },
  { label: "Last 6 months", value: "6" },
  { label: "Last 12 months", value: "12" },
  { label: "Last 24 months", value: "24" },
];

const EMPLOYMENT_TYPE_OPTIONS = [
  { label: "Full-time", value: "full-time" },
  { label: "Part-time", value: "part-time" },
  { label: "Contract", value: "contract" },
  { label: "Intern", value: "intern" },
];

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function AnalyticsModule() {
  const [months, setMonths] = React.useState("6");
  const [departmentSel, setDepartmentSel] = React.useState<string[]>([]);
  const [employmentTypeSel, setEmploymentTypeSel] = React.useState<string[]>([]);
  const [exporting, setExporting] = React.useState(false);

  const { items: departments } = useDepartments();
  const wholeCompany = usePermission("analytics", "view").scope === "all";
  const canExport = useCanExport("analytics");

  const filters: AnalyticsFilters = {
    months: parseInt(months, 10),
    departmentId: departmentSel[0],
    employmentType: employmentTypeSel[0],
  };

  const { data, isLoading } = useQuery({
    queryKey: ["analytics", "summary", filters],
    queryFn: async () => {
      const res = await analyticsApi.getSummary(filters);
      if (!res.success || !res.data) throw new Error(res.message || "Failed to load analytics");
      return res.data;
    },
    staleTime: 30_000,
  });

  const departmentOptions = React.useMemo(
    () => departments.map((d) => ({ label: d.name, value: d.id })),
    [departments],
  );

  const resetFilters = () => {
    setMonths("6");
    setDepartmentSel([]);
    setEmploymentTypeSel([]);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await analyticsApi.downloadExport(filters);
      toast.success("Analytics exported — check your downloads");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const exportDepartments = (rows: DeptRow[]) => {
    // One column per currency, so every cell stays a plain number.
    const amountColumns = (title: string, pick: (r: DeptRow) => CurrencyAmount[]) =>
      currencyCodes(rows.flatMap(pick)).map((code) => ({
        header: `${title} (${code})`,
        value: (r: DeptRow) => pick(r).find((a) => a.currencyCode === code)?.amount ?? "",
      }));
    exportRowsToCsv(
      "department-analytics",
      [
        { header: "Department", value: (r: DeptRow) => r.name },
        { header: "Headcount", value: (r: DeptRow) => r.headcount },
        { header: "Growth %", value: (r: DeptRow) => r.growthPct },
        { header: "Attrition %", value: (r: DeptRow) => r.attritionPct },
        { header: "Avg Tenure (y)", value: (r: DeptRow) => r.avgTenureYears },
        { header: "Open Roles", value: (r: DeptRow) => r.openRoles },
        ...amountColumns("Avg Compensation", (r) => r.avgCompensation),
        ...amountColumns("Payroll Cost, period", (r) => r.payrollCostPeriod),
      ],
      rows,
    );
    toast.success(`Exported ${rows.length} department${rows.length === 1 ? "" : "s"}`);
  };

  const columns: Column<DeptRow>[] = [
    {
      key: "name",
      header: "Department",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
            <Building2 className="h-4 w-4" />
          </div>
          <span className="font-medium text-foreground">{r.name}</span>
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
      key: "growthPct",
      header: "Growth",
      align: "right",
      sortValue: (r) => r.growthPct,
      cell: (r) => (
        <span
          className={cn(
            "inline-flex items-center gap-0.5 tabular-nums text-[13px] font-medium",
            r.growthPct >= 0 ? "text-success" : "text-destructive",
          )}
        >
          {r.growthPct >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
          {Math.abs(r.growthPct)}%
        </span>
      ),
    },
    {
      key: "attritionPct",
      header: "Attrition",
      align: "right",
      sortValue: (r) => r.attritionPct,
      cell: (r) => (
        <span
          className={cn(
            "tabular-nums font-medium",
            r.attritionPct >= 9 ? "text-destructive" : r.attritionPct >= 7 ? "text-[oklch(0.42_0.08_75)] dark:text-warning" : "text-foreground",
          )}
        >
          {r.attritionPct.toFixed(1)}%
        </span>
      ),
    },
    {
      key: "avgTenureYears",
      header: "Avg Tenure",
      align: "right",
      sortValue: (r) => r.avgTenureYears,
      cell: (r) => <span className="tabular-nums">{r.avgTenureYears.toFixed(1)}y</span>,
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
      key: "avgCompensation",
      header: "Avg Compensation",
      align: "right",
      sortValue: (r) => r.avgCompensation[0]?.amount ?? 0,
      cell: (r) => <span className="tabular-nums">{formatAmounts(r.avgCompensation)}</span>,
    },
    {
      key: "payrollCostPeriod",
      header: "Payroll Cost (period)",
      align: "right",
      sortValue: (r) => r.payrollCostPeriod[0]?.amount ?? 0,
      cell: (r) => <span className="tabular-nums text-[13px] font-medium">{formatAmounts(r.payrollCostPeriod)}</span>,
    },
    ...(canExport ? [{
      key: "actions",
      header: "",
      width: "60px",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end">
          <RowActions
            items={[
              { label: "Export CSV", icon: Download, onClick: () => exportDepartments([r]) },
            ]}
          />
        </div>
      ),
    } satisfies Column<DeptRow>] : []),
  ];

  return (
    <ModuleScaffold>
      <PageHeader
        title="Analytics"
        description="Cross-module HR insights"
        icon={<BarChart3 className="h-5 w-5" />}
        breadcrumbs={[{ label: "Insights" }, { label: "Analytics" }]}
        actions={
          <>
            {canExport && <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExport} disabled={exporting}>
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Export
            </Button>}
          </>
        }
      />

      {/* Filter bar */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Select value={months} onValueChange={setMonths}>
          <SelectTrigger size="sm" className="w-[160px]">
            <SelectValue placeholder="Date range" />
          </SelectTrigger>
          <SelectContent>
            {RANGE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {wholeCompany && <FilterPopover label="Department" options={departmentOptions} selected={departmentSel} onChange={setDepartmentSel} multi={false} />}
        <FilterPopover label="Employment type" options={EMPLOYMENT_TYPE_OPTIONS} selected={employmentTypeSel} onChange={setEmploymentTypeSel} multi={false} />
        {(departmentSel.length > 0 || employmentTypeSel.length > 0 || months !== "6") && (
          <Button variant="ghost" size="sm" className="text-[13px] text-muted-foreground" onClick={resetFilters}>
            Reset
          </Button>
        )}
      </div>

      <Tabs defaultValue="overview" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
          <TabsTrigger value="recruiting">Recruiting</TabsTrigger>
          <TabsTrigger value="compensation">Compensation</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6 space-y-6">
          <OverviewTab data={data} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="departments" className="mt-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Department Analytics</CardTitle>
                <CardDescription>Headcount, attrition, tenure, open roles & compensation by department</CardDescription>
              </div>
              <Badge variant="secondary">{data?.departments.length ?? 0} {data?.departments.length === 1 ? "department" : "departments"}</Badge>
            </CardHeader>
            <CardContent>
              <DataTable<DeptRow>
                columns={columns}
                data={data?.departments ?? []}
                getRowId={(r) => r.id}
                searchKeys={["name"]}
                searchPlaceholder="Search departments..."
                pageSize={8}
                defaultSort={{ key: "headcount", dir: "desc" }}
                exportable
                onExport={() => exportDepartments(data?.departments ?? [])}
                bulkActions={canExport ? [{ label: "Export", icon: Download, onClick: exportDepartments }] : []}
                stickyFirstColumn
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recruiting" className="mt-6 space-y-6">
          <RecruitingTab data={data} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="compensation" className="mt-6 space-y-6">
          <CompensationTab data={data} isLoading={isLoading} />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ----------------------------------------------------------------------------
 * Overview tab
 * -------------------------------------------------------------------------- */

function OverviewTab({ data, isLoading }: { data: AnalyticsSummary | undefined; isLoading: boolean }) {
  return (
    <>
      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Headcount"
          value={isLoading ? "—" : data?.kpis.headcount.value ?? 0}
          change={data?.kpis.headcount.changePct ?? undefined}
          changeLabel="vs last month"
          icon={Users}
          tone="primary"
          trend={data?.kpis.headcount.trend}
        />
        <StatCard
          label="Attrition"
          value={isLoading ? "—" : `${data?.kpis.attritionRate.value ?? 0}%`}
          change={data?.kpis.attritionRate.changePct ?? undefined}
          changeLabel="vs last month"
          icon={TrendingDown}
          tone="success"
          trend={data?.kpis.attritionRate.trend}
        />
        <StatCard
          label="Avg Tenure"
          value={isLoading ? "—" : `${data?.kpis.avgTenureYears.value ?? 0}y`}
          change={data?.kpis.avgTenureYears.changePct ?? undefined}
          changeLabel="vs last month"
          icon={Clock}
          tone="info"
          trend={data?.kpis.avgTenureYears.trend}
        />
        <StatCard
          label="Payroll Cost"
          value={isLoading ? "—" : formatCurrency(data?.kpis.payrollCost.value ?? 0, data?.kpis.payrollCost.currencyCode ?? "USD")}
          change={data?.kpis.payrollCost.changePct ?? undefined}
          changeLabel="vs last run"
          icon={DollarSign}
          tone="warning"
          trend={data?.kpis.payrollCost.trend}
        />
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Headcount Trend</CardTitle>
            <CardDescription>Total employed over the selected period</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.headcountTrend ?? []} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="hcArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.32} />
                      <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="total" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} fill="url(#hcArea)" dot={{ r: 3, fill: "oklch(0.55 0.18 255)" }} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="flex-row items-start justify-between max-sm:flex-wrap max-sm:gap-y-3">
            <div className="min-w-0">
              <CardTitle>Hires vs Exits</CardTitle>
              <CardDescription>Monthly workforce flow</CardDescription>
            </div>
            <div className="flex max-sm:flex-wrap items-center gap-3 text-[12px]">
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
            <div className="h-[260px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.hiresVsExits ?? []} margin={{ left: -16, right: 8, top: 8, bottom: 0 }} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
                  <Bar dataKey="hires" fill="oklch(0.62 0.15 150)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="exits" fill="oklch(0.58 0.21 27)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Attrition Trend</CardTitle>
            <CardDescription>Monthly attrition rate</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data?.attritionTrend ?? []} margin={{ left: -16, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v}%`} />
                  <Line type="monotone" dataKey="rate" stroke="oklch(0.74 0.16 75)" strokeWidth={2.5} dot={{ r: 3, fill: "oklch(0.74 0.16 75)" }} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Workforce Composition</CardTitle>
            <CardDescription>Currently employed, by employment type</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={data?.workforceComposition ?? []}
                  margin={{ left: 0, right: 16, top: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} width={80} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
                  <Bar dataKey="count" fill="oklch(0.55 0.18 255)" radius={[0, 4, 4, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3 text-[13px]">
              {(data?.workforceComposition ?? []).map((c) => (
                <div key={c.type} className="flex items-center justify-between">
                  <span className="text-muted-foreground">{c.label}</span>
                  <span className="tabular-nums font-medium">{c.pct}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top movers */}
      <Card>
        <CardHeader>
          <CardTitle>Top Movers</CardTitle>
          <CardDescription>Metrics with the most notable change this period</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(data?.topMovers ?? []).length === 0 && !isLoading && (
              <p className="text-[13px] text-muted-foreground">Not enough data yet to surface notable changes.</p>
            )}
            {(data?.topMovers ?? []).map((m, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] text-muted-foreground">{m.label}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">{m.value}</p>
                </div>
                {m.delta !== null && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-[12px] font-medium tabular-nums",
                      m.up ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
                    )}
                  >
                    {m.up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                    {Math.abs(m.delta)}%
                  </span>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </>
  );
}

/* ----------------------------------------------------------------------------
 * Recruiting tab
 * -------------------------------------------------------------------------- */

function RecruitingTab({ data, isLoading }: { data: AnalyticsSummary | undefined; isLoading: boolean }) {
  const r = data?.recruiting;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Avg Time to Hire"
          value={isLoading ? "—" : r?.avgTimeToHireDays !== null && r?.avgTimeToHireDays !== undefined ? `${r.avgTimeToHireDays}d` : "n/a"}
          icon={Clock}
          tone="info"
        />
        <StatCard
          label="Open Roles"
          value={isLoading ? "—" : (r?.openRolesByDepartment ?? []).reduce((s, d) => s + d.openRoles, 0)}
          icon={Briefcase}
          tone="primary"
        />
        <StatCard
          label="Applications (period)"
          value={isLoading ? "—" : (r?.pipeline ?? []).reduce((s, p) => s + p.count, 0)}
          icon={Users}
          tone="success"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Open Roles by Department</CardTitle>
            <CardDescription>Openings from active job postings</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={r?.openRolesByDepartment ?? []} margin={{ left: 0, right: 16, top: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} allowDecimals={false} />
                  <YAxis type="category" dataKey="department" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} width={100} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
                  <Bar dataKey="openRoles" fill="oklch(0.74 0.16 75)" radius={[0, 4, 4, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Hiring Pipeline</CardTitle>
            <CardDescription>Applications by stage, selected period</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={r?.pipeline ?? []} margin={{ left: 0, right: 16, top: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} allowDecimals={false} />
                  <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} width={80} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
                  <Bar dataKey="count" fill="oklch(0.55 0.18 255)" radius={[0, 4, 4, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Top Application Sources</CardTitle>
          <CardDescription>Where candidates in this period came from</CardDescription>
        </CardHeader>
        <CardContent>
          {(r?.topSources ?? []).length === 0 ? (
            <p className="text-[13px] text-muted-foreground">No sourced applications in this period.</p>
          ) : (
            <div className="space-y-2">
              {(r?.topSources ?? []).map((s) => (
                <div key={s.source} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-[13px]">
                  <span className="text-foreground">{s.source}</span>
                  <span className="tabular-nums font-medium text-muted-foreground">{s.count}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

/* ----------------------------------------------------------------------------
 * Compensation tab
 * -------------------------------------------------------------------------- */

function CompensationTab({
  data,
  isLoading,
}: {
  data: AnalyticsSummary | undefined;
  isLoading: boolean;
}) {
  const c = data?.compensation;
  const runs = c?.payrollCostTrend ?? [];
  const averages = c?.avgCompensationByDepartment ?? [];
  // Each currency gets its own chart: on one axis the bars wouldn't be comparable.
  const runCodes = currencyCodes(runs);
  const payCodes = currencyCodes(averages);
  return (
    <>
      <Card className="min-w-0">
        <CardHeader className="flex-row items-start justify-between max-sm:flex-wrap max-sm:gap-y-3">
          <div className="min-w-0">
            <CardTitle>Payroll Cost Trend</CardTitle>
            <CardDescription>Gross, deductions & net across the most recent payroll runs</CardDescription>
          </div>
          <div className="flex max-sm:flex-wrap items-center gap-3 text-[12px]">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.55 0.18 255)" }} /><span className="text-muted-foreground">Gross</span></span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.58 0.21 27)" }} /><span className="text-muted-foreground">Deductions</span></span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "oklch(0.62 0.15 150)" }} /><span className="text-muted-foreground">Net</span></span>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {runCodes.map((code) => (
            <div key={code}>
              {runCodes.length > 1 && <p className="mb-2 text-[13px] font-medium text-foreground">{code}</p>}
              <div className="h-[280px] w-full overflow-hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={runs.filter((r) => r.currencyCode === code)} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="period" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} formatter={(v: number) => formatCurrency(v, code)} />
                    <Legend wrapperStyle={{ display: "none" }} />
                    <Bar dataKey="gross" fill="oklch(0.55 0.18 255)" maxBarSize={32} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="deductions" fill="oklch(0.58 0.21 27)" maxBarSize={32} radius={[4, 4, 0, 0]} />
                    <Line type="monotone" dataKey="net" stroke="oklch(0.62 0.15 150)" strokeWidth={2.5} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          ))}
          {!isLoading && runs.length === 0 && (
            <p className="mt-2 text-[13px] text-muted-foreground">No processed payroll runs yet.</p>
          )}
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Avg Compensation by Department</CardTitle>
          <CardDescription>Currently employed, annual base salary</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {payCodes.map((code) => (
            <div key={code}>
              {payCodes.length > 1 && <p className="mb-2 text-[13px] font-medium text-foreground">{code}</p>}
              <div className="h-[300px] w-full overflow-hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart layout="vertical" data={averages.filter((r) => r.currencyCode === code)} margin={{ left: 0, right: 16, top: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                    <XAxis type="number" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickFormatter={(v) => formatCurrency(v, code)} />
                    <YAxis type="category" dataKey="department" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} width={100} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} formatter={(v: number) => formatCurrency(v, code)} />
                    <Bar dataKey="avgCompensation" fill="oklch(0.6 0.14 280)" radius={[0, 4, 4, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ))}
          {!isLoading && averages.length === 0 && (
            <p className="text-[13px] text-muted-foreground">No salaries on file yet.</p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
