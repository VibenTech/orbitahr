"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
} from "recharts";
import {
  Timer,
  Plus,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  DollarSign,
  TrendingUp,
  Moon,
  Sun,
  CalendarDays,
  Briefcase,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete } from "@/services/crud-dispatcher";
import { useCanDecide } from "@/hooks/use-can-decide";
import { changeStatus, stillToDecide } from "@/lib/orbita/change-status";
import { useQuery } from "@tanstack/react-query";
import { useOvertime } from "@/hooks/use-entities";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import { useMoney } from "@/hooks/use-money";
import { formatTotals } from "@/lib/format-currency";
import { useCan, useCanExport } from "@/hooks/use-permission";
import { overtimePolicyApi } from "@/lib/api/overtime-policy";
import type { Overtime } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                     */
/* ------------------------------------------------------------------ */

const RATE_TONE: Record<string, "default" | "warning" | "destructive"> = {
  "1.5x": "default",
  "2x": "warning",
  "2.5x": "destructive",
};

const STATUS_TONE: Record<string, "success" | "warning" | "destructive"> = {
  pending: "warning",
  approved: "success",
  rejected: "destructive",
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
};

/* ------------------------------------------------------------------ */
/*  Derived data helpers (computed client-side from live overtime rows) */
/* ------------------------------------------------------------------ */

const DEPT_FILLS = [
  "oklch(0.55 0.18 255)", "oklch(0.62 0.15 150)", "oklch(0.74 0.16 75)",
  "oklch(0.6 0.14 240)", "oklch(0.7 0.15 200)", "oklch(0.6 0.14 280)",
];

type SummaryRow = {
  id: string;
  name: string;
  department: string;
  totalHours: number;
  weekendHours: number;
  weekdayHours: number;
  totalCost: number;
  currencySymbol: string | null;
  requests: number;
};

function isWeekendDate(iso: string): boolean {
  const day = new Date(iso).getUTCDay();
  return day === 0 || day === 6;
}

export function OvertimeModule() {
  const canExport = useCanExport("overtime");
  const { symbol: baseSymbol } = useBaseCurrency();
  const [tab, setTab] = React.useState("requests");
  // ─── TanStack Query data ────────────────────────────────────
  const { items: overtime, isLoading } = useOvertime();
  const { data: policy, isLoading: policyLoading } = useQuery({
    queryKey: ["overtime-policy"],
    queryFn: async () => (await overtimePolicyApi.get()).data ?? null,
  });

  // ─── KPI stats (computed from live data) ─────────────────────
  const pendingCount = overtime.filter((o) => o.status === "pending").length;
  const approvedCount = overtime.filter((o) => o.status === "approved").length;
  const rejectedCount = overtime.filter((o) => o.status === "rejected").length;
  // Totals cover this month, and only overtime that was or may still be worked and paid.
  const counted = React.useMemo(() => {
    const month = new Date().toLocaleDateString("en-CA").slice(0, 7);
    return overtime.filter((o) => o.status !== "rejected" && o.date.slice(0, 7) === month);
  }, [overtime]);
  const approved = counted.filter((o) => o.status === "approved");
  const approvedHours = approved.reduce((s, o) => s + o.hours, 0);

  // ─── Department + per-employee summary, computed from live overtime rows ──
  const deptData = React.useMemo(() => {
    const byDept = new Map<string, number>();
    for (const o of counted) byDept.set(o.department, (byDept.get(o.department) ?? 0) + o.hours);
    return Array.from(byDept.entries())
      .map(([name, hours], i) => ({ name, hours: Math.round(hours * 10) / 10, fill: DEPT_FILLS[i % DEPT_FILLS.length] }))
      .sort((a, b) => b.hours - a.hours);
  }, [counted]);

  const summaryRows = React.useMemo(() => {
    const byEmployee = new Map<string, SummaryRow>();
    for (const o of counted) {
      const row = byEmployee.get(o.employeeId) ?? {
        id: o.employeeId, name: o.employeeName, department: o.department,
        totalHours: 0, weekdayHours: 0, weekendHours: 0, totalCost: 0, currencySymbol: o.currencySymbol, requests: 0,
      };
      row.totalHours += o.hours;
      if (isWeekendDate(o.date)) row.weekendHours += o.hours;
      else row.weekdayHours += o.hours;
      row.totalCost += o.amount;
      row.requests += 1;
      byEmployee.set(o.employeeId, row);
    }
    return Array.from(byEmployee.values()).sort((a, b) => b.totalHours - a.totalHours);
  }, [counted]);

  return (
    <ModuleScaffold>
      <PageHeader
        title="Overtime"
        description="Track & approve extra hours"
        icon={<Timer className="h-5 w-5" />}
        breadcrumbs={[{ label: "Time" }, { label: "Overtime" }]}
        actions={
          <React.Fragment>
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("overtime", overtime)}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-overtime")}>
              <Plus className="h-4 w-4" /> New request
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pending"
          value={pendingCount}
          icon={Clock}
          tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{formatTotals(overtime.filter((o) => o.status === "pending"), (o) => o.amount, baseSymbol)} awaiting</span>
              {pendingCount > 0 && (
                <button
                  className="font-medium text-primary hover:underline"
                  onClick={() => {
                    setTab("requests");
                    requestAnimationFrame(() => document.getElementById("overtime-requests")?.scrollIntoView({ behavior: "smooth", block: "start" }));
                  }}
                >
                  Review →
                </button>
              )}
            </div>
          }
        />
        <StatCard
          label="Approved (mo)"
          value={`${approvedHours}h`}
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label="Rejected"
          value={rejectedCount}
          icon={XCircle}
          tone="destructive"
        />
        <StatCard
          label="Total Cost (mo)"
          value={formatTotals(counted, (o) => o.amount, baseSymbol)}
          icon={DollarSign}
          tone="primary"
        />
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="requests"><Clock className="h-3.5 w-3.5" /> Requests</TabsTrigger>
          <TabsTrigger value="summary"><TrendingUp className="h-3.5 w-3.5" /> Summary</TabsTrigger>
          <TabsTrigger value="rules"><Briefcase className="h-3.5 w-3.5" /> Rules</TabsTrigger>
        </TabsList>

        {/* REQUESTS */}
        <TabsContent value="requests" className="space-y-6">
          <Card id="overtime-requests" className="scroll-mt-4">
            <CardHeader className="flex-row items-center justify-between max-sm:flex-wrap max-sm:gap-y-3">
              <div>
                <CardTitle>Overtime Requests</CardTitle>
                <CardDescription>Requests and their decisions</CardDescription>
              </div>
              <div className="flex max-sm:flex-wrap items-center gap-2">
                <Badge variant="warning" dot>{pendingCount} pending</Badge>
                <Badge variant="success" dot>{approvedCount} approved</Badge>
                <Badge variant="destructive" dot>{rejectedCount} rejected</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <RequestsTable items={overtime} isLoading={isLoading} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* SUMMARY */}
        <TabsContent value="summary" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Overtime Hours by Department</CardTitle>
                <CardDescription>Current month · cumulative hours</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={deptData} margin={{ left: -20, right: 8, top: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                      <Tooltip
                        cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                        contentStyle={{
                          background: "var(--popover)",
                          border: "1px solid var(--border)",
                          borderRadius: 12,
                          fontSize: 13,
                        }}
                        formatter={(v: number) => [`${v}h`, "Overtime"]}
                      />
                      <Bar dataKey="hours" radius={[6, 6, 0, 0]} maxBarSize={56}>
                        {deptData.map((d, i) => (
                          <Cell key={i} fill={d.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>This Month at a Glance</CardTitle>
                <CardDescription>{counted.length} request{counted.length === 1 ? "" : "s"}, without rejected ones</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-0">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">Total hours</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{counted.reduce((s, o) => s + o.hours, 0).toFixed(1)}h</p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">Avg rate</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                      {counted.length > 0
                        ? (counted.reduce((s, o) => s + Number(o.rate.replace("x", "")), 0) / counted.length).toFixed(1) + "×"
                        : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">Approved</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{approvedHours}h</p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">Cost / hour</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                      {approvedHours > 0 ? formatTotals(approved, (o) => o.amount, baseSymbol, (o) => o.hours) : "—"}
                    </p>
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-[12px] text-muted-foreground">Top contributor</p>
                  <div className="mt-2 flex items-center gap-2">
                    <EmployeeAvatar name={summaryRows[0]?.name ?? "—"} size="sm" />
                    <div>
                      <p className="text-[13px] font-medium text-foreground">{summaryRows[0]?.name ?? "—"}</p>
                      <p className="text-[11px] text-muted-foreground">{summaryRows[0] ? `${summaryRows[0].department} · ${summaryRows[0].totalHours.toFixed(1)}h` : "No data yet"}</p>
                    </div>
                  </div>
                </div>
                {canExport && (
                  <Button variant="gradient" size="sm" className="w-full gap-1.5" onClick={() => quickExport("overtime-summary", summaryRows)}>
                    <Download className="h-4 w-4" /> Export summary
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Overtime by Employee</CardTitle>
              <CardDescription>Current month · detailed breakdown</CardDescription>
            </CardHeader>
            <CardContent>
              <SummaryTable rows={summaryRows} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* RULES */}
        <TabsContent value="rules" className="space-y-6">
          {policyLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : !policy ? (
            <EmptyState icon={Briefcase} title="No overtime policy configured" description="Daily and weekly thresholds and rates appear here once a policy is set up for this workspace." />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <RuleCard icon={Clock} tone="default" title="Daily overtime threshold" value={policy.dailyThresholdHours ? `After ${policy.dailyThresholdHours}h` : "Not set"} detail={`Hours worked beyond the daily threshold accrue at ${policy.baseMultiplier}× base rate.`} />
              <RuleCard icon={CalendarDays} tone="info" title="Weekly overtime threshold" value={policy.weeklyThresholdHours ? `After ${policy.weeklyThresholdHours}h` : "Not set"} detail="Weekly hours beyond the threshold accrue at the base rate." />
              <RuleCard icon={Moon} tone="warning" title="Weekend rate" value={policy.weekendMultiplier ? `${policy.weekendMultiplier}× base rate` : "Same as base"} detail="Hours worked on weekends, if a separate multiplier is configured." />
              <RuleCard icon={Sun} tone="destructive" title="Public holiday rate" value={policy.holidayMultiplier ? `${policy.holidayMultiplier}× base rate` : "Same as base"} detail="Hours worked on a public holiday, if a separate multiplier is configured." />
              <RuleCard icon={TrendingUp} tone="success" title="Auto-approval threshold" value={policy.requiresApproval ? (policy.autoApproveMaxHours ? `Up to ${policy.autoApproveMaxHours}h` : "Always requires approval") : "Auto-approved"} detail={policy.requiresApproval ? "Requests above this are routed for manual approval." : "This workspace auto-approves all overtime requests."} />
              <RuleCard icon={Briefcase} tone="emerald" title="Comp-time option" value={policy.allowCompTime ? `${policy.compTimeRate ?? 1}× hours per OT hour` : "Not offered"} detail={policy.allowCompTime && policy.compTimeExpiryDays ? `Must be used within ${policy.compTimeExpiryDays} days.` : "Employees are paid out for overtime, not credited comp-time."} />
            </div>
          )}
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

function RuleCard({
  icon: Icon, tone, title, value, detail,
}: {
  icon: LucideIcon;
  tone: "default" | "info" | "warning" | "destructive" | "success" | "emerald";
  title: string;
  value: string;
  detail: string;
}) {
  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-start gap-3">
        <div className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1",
          tone === "default" && "bg-primary/10 text-primary ring-primary/15",
          tone === "destructive" && "bg-destructive/10 text-destructive ring-destructive/20",
          tone === "warning" && "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
          tone === "info" && "bg-info/10 text-info ring-info/20",
          tone === "success" && "bg-success/10 text-success ring-success/20",
          tone === "emerald" && "bg-accent text-accent-foreground ring-accent/30",
        )}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-muted-foreground">{title}</p>
          <p className="mt-0.5 text-[15px] font-semibold text-foreground">{value}</p>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">{detail}</p>
    </Card>
  );
}

function RequestsTable({ items, isLoading }: { items: Overtime[]; isLoading: boolean }) {
  const canExport = useCanExport("overtime");
  const money = useMoney();
  const canApprove = useCan("overtime", "approve");
  const canDelete = useCan("overtime", "delete");
  const canDecide = useCanDecide();
  const columns: Column<Overtime>[] = [
    {
      key: "employeeName",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.employeeName} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employeeName}</p>
            <p className="truncate text-[12px] text-muted-foreground">{r.reason}</p>
          </div>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      width: "w-[100px]",
      sortValue: (r) => r.date,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.date)}</span>,
    },
    {
      key: "hours",
      header: "Hours",
      width: "w-[90px]",
      align: "right",
      sortValue: (r) => r.hours,
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{r.hours}h</span>,
    },
    {
      key: "rate",
      header: "Rate",
      width: "w-[90px]",
      align: "center",
      sortValue: (r) => r.rate,
      cell: (r) => <Badge variant={RATE_TONE[r.rate] ?? "secondary"} size="sm">{r.rate}</Badge>,
    },
    {
      key: "amount",
      header: "Amount",
      width: "w-[110px]",
      align: "right",
      sortValue: (r) => r.amount,
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{money(r.amount, r.currencySymbol)}</span>,
    },
    {
      key: "reason",
      header: "Reason",
      width: "min-w-[260px]",
      cell: (r) => <span className="text-[13px] text-foreground">{r.reason}</span>,
    },
    {
      key: "status",
      header: "Status",
      width: "w-[110px]",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={STATUS_TONE[r.status] ?? "secondary"} dot size="sm">{capitalize(r.status)}</Badge>,
    },
    {
      key: "actions",
      header: "",
      width: "w-[120px]",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          {r.status === "pending" && canApprove && canDecide(r.employeeId) && (
            <>
              <Button size="icon-sm" variant="outline" className="text-success hover:bg-success/10 hover:text-success" onClick={() => changeStatus("overtime", [r.id], "approved")} title="Approve">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </Button>
              <Button size="icon-sm" variant="outline" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => openConfirm({ title: `Reject ${r.employeeName}'s overtime?`, tone: "destructive", onConfirm: () => changeStatus("overtime", [r.id], "rejected") })} title="Reject">
                <XCircle className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          <EntityRowActions
            entity="overtime" module="overtime"
            id={r.id}
            name={`${r.employeeName} overtime`}
            editActionId="create-overtime"
            approveStatus={r.status === "pending" && canDecide(r.employeeId) ? "approved" : undefined}
            rejectStatus={r.status === "pending" && canDecide(r.employeeId) ? "rejected" : undefined}
          />
        </div>
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={Timer}
        title="No overtime requests"
        description="Overtime requests appear here as soon as they are submitted."
        primaryLabel="New request"
        primaryAction={() => openActionById("create-overtime")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={items}
      getRowId={(r) => r.id}
      searchKeys={["employeeName", "reason", "status"]}
      searchPlaceholder="Search overtime requests..."
      defaultSort={{ key: "date", dir: "desc" }}
      pageSize={8}
      bulkActions={[
        ...(canApprove
          ? [
              {
                label: "Approve",
                icon: CheckCircle2,
                onClick: (sel: Overtime[]) => changeStatus("overtime", stillToDecide(sel, canDecide).map((r) => r.id), "approved"),
              },
              {
                label: "Reject",
                icon: XCircle,
                variant: "destructive" as const,
                onClick: (sel: Overtime[]) => {
                  const open = stillToDecide(sel, canDecide);
                  if (open.length === 0) return;
                  openConfirm({
                    title: `Reject ${open.length} overtime request${open.length > 1 ? "s" : ""}?`,
                    tone: "destructive",
                    onConfirm: () => changeStatus("overtime", open.map((r) => r.id), "rejected"),
                  });
                },
              },
            ]
          : []),
        ...(canExport ? [{ label: "Export", icon: Download, onClick: (sel: Overtime[]) => quickExport("overtime-requests", sel), variant: "outline" as const }] : []),
        ...(canDelete
          ? [
              {
                label: "Delete",
                variant: "destructive" as const,
                onClick: (sel: Overtime[]) => performBulkDelete("overtime", sel.map((r) => r.id)),
              },
            ]
          : []),
      ]}
    />
  );
}

function SummaryTable({ rows }: { rows: SummaryRow[] }) {
  const canExport = useCanExport("overtime");
  const money = useMoney();
  const columns: Column<SummaryRow>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate text-[12px] text-muted-foreground">{r.department}</p>
          </div>
        </div>
      ),
    },
    {
      key: "totalHours",
      header: "Total Hours",
      width: "w-[120px]",
      align: "right",
      sortValue: (r) => r.totalHours,
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{r.totalHours.toFixed(1)}h</span>,
    },
    {
      key: "weekdayHours",
      header: "Weekday",
      width: "w-[110px]",
      align: "right",
      sortValue: (r) => r.weekdayHours,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{r.weekdayHours.toFixed(1)}h</span>,
    },
    {
      key: "weekendHours",
      header: "Weekend",
      width: "w-[110px]",
      align: "right",
      sortValue: (r) => r.weekendHours,
      cell: (r) => (
        <span className={cn("text-[13px] tabular-nums", r.weekendHours > 0 ? "text-warning font-medium" : "text-muted-foreground")}>
          {r.weekendHours.toFixed(1)}h
        </span>
      ),
    },
    {
      key: "requests",
      header: "Requests",
      width: "w-[100px]",
      align: "center",
      sortValue: (r) => r.requests,
      cell: (r) => <Badge variant="secondary" size="sm">{r.requests}</Badge>,
    },
    {
      key: "totalCost",
      header: "Total Cost",
      width: "w-[120px]",
      align: "right",
      sortValue: (r) => r.totalCost,
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{money(r.totalCost, r.currencySymbol)}</span>,
    },
  ];

  if (rows.length === 0) {
    return <EmptyState icon={Download} title="No overtime this period" description="Once employees log overtime, a per-employee breakdown will appear here." />;
  }

  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(r) => r.id}
      searchKeys={["name", "department"]}
      searchPlaceholder="Search employees..."
      defaultSort={{ key: "totalHours", dir: "desc" }}
      pageSize={8}
      bulkActions={[
        ...(canExport ? [{ label: "Export", icon: Download, onClick: (sel: SummaryRow[]) => quickExport("overtime-summary", sel), variant: "outline" as const }] : []),
      ]}
    />
  );
}
