"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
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
import { performBulkDelete, performStatusChange } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import { useOvertime } from "@/hooks/use-entities";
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

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/* ------------------------------------------------------------------ */
/*  Static reference data (charts, rules, summaries)                    */
/* ------------------------------------------------------------------ */

const DEPT_OT = [
  { name: "Engineering", hours: 38, fill: "oklch(0.55 0.18 255)" },
  { name: "Sales", hours: 12, fill: "oklch(0.62 0.15 150)" },
  { name: "Design", hours: 8, fill: "oklch(0.74 0.16 75)" },
  { name: "Operations", hours: 14, fill: "oklch(0.6 0.14 240)" },
  { name: "Finance", hours: 9, fill: "oklch(0.7 0.15 200)" },
  { name: "People", hours: 5, fill: "oklch(0.6 0.14 280)" },
];

type SummaryRow = {
  id: string;
  name: string;
  department: string;
  totalHours: number;
  weekendHours: number;
  weekdayHours: number;
  totalCost: number;
  requests: number;
};

const SUMMARY_ROWS: SummaryRow[] = [
  { id: "s1", name: "Sarah Chen", department: "Engineering", totalHours: 14, weekdayHours: 8, weekendHours: 6, totalCost: 1260, requests: 3 },
  { id: "s2", name: "Ravi Deshpande", department: "Engineering", totalHours: 12, weekdayHours: 4, weekendHours: 8, totalCost: 1008, requests: 2 },
  { id: "s3", name: "Diego Torres", department: "Engineering", totalHours: 8, weekdayHours: 8, weekendHours: 0, totalCost: 448, requests: 2 },
  { id: "s4", name: "Tom Walsh", department: "Sales", totalHours: 9, weekdayHours: 4, weekendHours: 5, totalCost: 540, requests: 2 },
  { id: "s5", name: "Omar Haddad", department: "Operations", totalHours: 8, weekdayHours: 4, weekendHours: 4, totalCost: 576, requests: 2 },
  { id: "s6", name: "Priya Patel", department: "Sales", totalHours: 6, weekdayHours: 6, weekendHours: 0, totalCost: 432, requests: 2 },
  { id: "s7", name: "Hana Yamamoto", department: "Design", totalHours: 5, weekdayHours: 5, weekendHours: 0, totalCost: 280, requests: 2 },
  { id: "s8", name: "Lila Park", department: "Design", totalHours: 4, weekdayHours: 4, weekendHours: 0, totalCost: 224, requests: 1 },
];

const RULES = [
  { id: "rule1", icon: Clock, tone: "default", title: "Daily overtime threshold", value: "After 8 hours", detail: "Hours worked beyond 8 in a single day accrue at 1.5× base rate. Configurable per role.", applies: "All staff" },
  { id: "rule2", icon: CalendarDays, tone: "info", title: "Weekly overtime threshold", value: "After 40 hours", detail: "Weekly hours beyond 40 accrue at 1.5× base rate. Resets every Monday.", applies: "All staff" },
  { id: "rule3", icon: Moon, tone: "warning", title: "Weekend rate", value: "2× base rate", detail: "All hours worked on Saturday and Sunday accrue at 2× base rate, regardless of weekly total.", applies: "All staff" },
  { id: "rule4", icon: Sun, tone: "destructive", title: "Public holiday rate", value: "2.5× base rate", detail: "Hours worked on a public holiday accrue at 2.5× base rate. Auto-detected from holiday calendar.", applies: "All staff" },
  { id: "rule5", icon: TrendingUp, tone: "success", title: "Auto-approval threshold", value: "Up to 2 hours", detail: "Overtime requests up to 2 hours are auto-approved if the employee is under their weekly threshold.", applies: "Engineering, Operations" },
  { id: "rule6", icon: Briefcase, tone: "emerald", title: "Comp-time option", value: "1.5 hours per OT hour", detail: "Employees may convert overtime hours to paid time off at 1.5× the OT hours. Must be used within 90 days.", applies: "All staff" },
];

export function OvertimeModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: overtime, isLoading } = useOvertime();

  // ─── KPI stats (computed from live data) ─────────────────────
  const pendingCount = overtime.filter((o) => o.status === "pending").length;
  const approvedCount = overtime.filter((o) => o.status === "approved").length;
  const rejectedCount = overtime.filter((o) => o.status === "rejected").length;
  const totalCost = overtime.reduce((s, o) => s + o.amount, 0);
  const approvedHours = overtime.filter((o) => o.status === "approved").reduce((s, o) => s + o.hours, 0);

  return (
    <ModuleScaffold>
      <PageHeader
        title="Overtime"
        description="Track & approve extra hours"
        icon={<Timer className="h-5 w-5" />}
        breadcrumbs={[{ label: "Time" }, { label: "Overtime" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("overtime")}>
              <Download className="h-4 w-4" /> Export
            </Button>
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
          change={2}
          changeLabel="vs last week"
          icon={Clock}
          tone="warning"
          trend={[2, 3, 3, 4, 3, 4, 4]}
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{money(overtime.filter((o) => o.status === "pending").reduce((s, o) => s + o.amount, 0))} awaiting</span>
              <button className="font-medium text-primary hover:underline">Review →</button>
            </div>
          }
        />
        <StatCard
          label="Approved (mo)"
          value={`${approvedHours}h`}
          change={12}
          changeLabel="vs last month"
          icon={CheckCircle2}
          tone="success"
          trend={[64, 70, 76, 80, 84, 87, 89]}
        />
        <StatCard
          label="Rejected"
          value={rejectedCount}
          change={-1}
          changeLabel="vs last month"
          icon={XCircle}
          tone="destructive"
          trend={[5, 4, 3, 3, 2, 2, 2]}
        />
        <StatCard
          label="Total Cost"
          value={money(totalCost)}
          change={8.4}
          changeLabel="vs last month"
          icon={DollarSign}
          tone="primary"
          trend={[3200, 3600, 3900, 4200, 4400, 4600, 4820]}
        />
      </div>

      <Tabs defaultValue="requests" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="requests"><Clock className="h-3.5 w-3.5" /> Requests</TabsTrigger>
          <TabsTrigger value="summary"><TrendingUp className="h-3.5 w-3.5" /> Summary</TabsTrigger>
          <TabsTrigger value="rules"><Briefcase className="h-3.5 w-3.5" /> Rules</TabsTrigger>
        </TabsList>

        {/* REQUESTS */}
        <TabsContent value="requests" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Overtime Requests</CardTitle>
                <CardDescription>Pending approvals highlighted · bulk actions available</CardDescription>
              </div>
              <div className="flex items-center gap-2">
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
                    <BarChart data={DEPT_OT} margin={{ left: -20, right: 8, top: 8 }}>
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
                        {DEPT_OT.map((d, i) => (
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
                <CardDescription>Live data · {overtime.length} requests</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-0">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">Total hours</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{overtime.reduce((s, o) => s + o.hours, 0).toFixed(1)}h</p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">Avg rate</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                      {overtime.length > 0
                        ? (overtime.reduce((s, o) => s + Number(o.rate.replace("x", "")), 0) / overtime.length).toFixed(1) + "×"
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
                      {approvedHours > 0 ? money(Math.round(totalCost / approvedHours)) : "—"}
                    </p>
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <p className="text-[12px] text-muted-foreground">Top contributor</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Avatar name={SUMMARY_ROWS[0]?.name ?? "—"} size="sm" />
                    <div>
                      <p className="text-[13px] font-medium text-foreground">{SUMMARY_ROWS[0]?.name ?? "—"}</p>
                      <p className="text-[11px] text-muted-foreground">{SUMMARY_ROWS[0]?.department ?? "—"} · {SUMMARY_ROWS[0]?.totalHours}h</p>
                    </div>
                  </div>
                </div>
                <Button variant="gradient" size="sm" className="w-full gap-1.5" onClick={() => quickExport("overtime-summary")}>
                  <Download className="h-4 w-4" /> Export summary
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Overtime by Employee</CardTitle>
              <CardDescription>Current month · detailed breakdown</CardDescription>
            </CardHeader>
            <CardContent>
              <SummaryTable />
            </CardContent>
          </Card>
        </TabsContent>

        {/* RULES */}
        <TabsContent value="rules" className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RULES.map((r) => {
              const Icon = r.icon;
              return (
                <Card key={r.id} className="flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1",
                      r.tone === "default" && "bg-primary/10 text-primary ring-primary/15",
                      r.tone === "destructive" && "bg-destructive/10 text-destructive ring-destructive/20",
                      r.tone === "warning" && "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
                      r.tone === "info" && "bg-info/10 text-info ring-info/20",
                      r.tone === "success" && "bg-success/10 text-success ring-success/20",
                      r.tone === "emerald" && "bg-accent text-accent-foreground ring-accent/30",
                    )}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-muted-foreground">{r.title}</p>
                      <p className="mt-0.5 text-[15px] font-semibold text-foreground">{r.value}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">{r.detail}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <Badge variant="outline" size="sm">{r.applies}</Badge>
                    <Button variant="ghost" size="sm" className="gap-1 text-[13px] text-primary" onClick={() => toast.success(`Editing ${r.title}`)}>
                      Edit <TrendingUp className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

function RequestsTable({ items, isLoading }: { items: Overtime[]; isLoading: boolean }) {
  const columns: Column<Overtime>[] = [
    {
      key: "employeeName",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.employeeName} size="sm" />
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
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{money(r.amount)}</span>,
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
      key: "approver",
      header: "Approver",
      width: "w-[150px]",
      sortValue: (r) => r.approver,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Avatar name={r.approver} size="xs" />
          <span className="text-[13px] text-foreground">{r.approver}</span>
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "w-[120px]",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          {r.status === "pending" && (
            <>
              <Button size="icon-sm" variant="outline" className="text-success hover:bg-success/10 hover:text-success" onClick={() => performStatusChange("overtime", r.id, "approved").then(() => toast.success("Approved ✓"))} title="Approve">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </Button>
              <Button size="icon-sm" variant="outline" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => openConfirm({ title: `Reject ${r.employeeName}'s overtime?`, tone: "destructive", onConfirm: () => performStatusChange("overtime", r.id, "rejected") })} title="Reject">
                <XCircle className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          <EntityRowActions
            entity="overtime"
            id={r.id}
            name={`${r.employeeName} overtime`}
            editActionId="create-overtime"
            approveStatus="approved"
            rejectStatus="rejected"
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
        description="When employees submit overtime requests, they'll appear here for approval."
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
        {
          label: "Approve",
          icon: CheckCircle2,
          onClick: async (sel) => {
            await Promise.all(sel.map((r) => performStatusChange("overtime", r.id, "approved")));
            toast.success(`${sel.length} approved`);
          },
        },
        {
          label: "Reject",
          icon: XCircle,
          onClick: (sel) => openConfirm({ title: `Reject ${sel.length} overtime request${sel.length > 1 ? "s" : ""}?`, tone: "destructive", onConfirm: async () => {
            await Promise.all(sel.map((r) => performStatusChange("overtime", r.id, "rejected")));
            toast.success("Rejected");
          } }),
          variant: "destructive",
        },
        { label: "Export", icon: Download, onClick: () => quickExport("overtime-requests"), variant: "outline" },
        {
          label: "Delete",
          variant: "destructive",
          onClick: async (sel) => {
            await performBulkDelete("overtime", sel.map((r) => r.id));
          },
        },
      ]}
    />
  );
}

function SummaryTable() {
  const columns: Column<SummaryRow>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" />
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
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{r.totalHours}h</span>,
    },
    {
      key: "weekdayHours",
      header: "Weekday",
      width: "w-[110px]",
      align: "right",
      sortValue: (r) => r.weekdayHours,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{r.weekdayHours}h</span>,
    },
    {
      key: "weekendHours",
      header: "Weekend",
      width: "w-[110px]",
      align: "right",
      sortValue: (r) => r.weekendHours,
      cell: (r) => (
        <span className={cn("text-[13px] tabular-nums", r.weekendHours > 0 ? "text-warning font-medium" : "text-muted-foreground")}>
          {r.weekendHours}h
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
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{money(r.totalCost)}</span>,
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={SUMMARY_ROWS}
      getRowId={(r) => r.id}
      searchKeys={["name", "department"]}
      searchPlaceholder="Search employees..."
      defaultSort={{ key: "totalHours", dir: "desc" }}
      pageSize={8}
      bulkActions={[
        { label: "Export", icon: Download, onClick: () => quickExport("overtime-summary"), variant: "outline" },
      ]}
    />
  );
}
