"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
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
} from "recharts";
import {
  Banknote,
  Plus,
  Download,
  Check,
  X,
  Clock,
  CalendarDays,
  DollarSign,
  Coins,
  History,
  Shield,
  Calculator,
  CalendarClock,
  Percent,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete, performStatusChange } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import { useLeaveEncashment } from "@/hooks/use-entities";
import type { LeaveEncashment } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                     */
/* ------------------------------------------------------------------ */

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

const leaveTypeVariant: Record<string, "info" | "warning"> = {
  annual: "info",
  carryover: "warning",
};

const statusVariant: Record<string, "warning" | "info" | "destructive" | "success"> = {
  pending: "warning",
  approved: "info",
  rejected: "destructive",
  paid: "success",
};

/* ------------------------------------------------------------------ */
/*  Static reference data                                               */
/* ------------------------------------------------------------------ */

const ENCASH_TREND = [
  { m: "Nov", days: 38, amount: 9820 },
  { m: "Dec", days: 62, amount: 16480 },
  { m: "Jan", days: 22, amount: 5980 },
  { m: "Feb", days: 48, amount: 13250 },
  { m: "Mar", days: 54, amount: 14920 },
  { m: "Apr", days: 36, amount: 8420 },
];

interface PolicyRule {
  id: string;
  name: string;
  icon: LucideIcon;
  tone: "default" | "success" | "warning" | "info" | "destructive" | "secondary";
  value: string;
  detail: string;
  description: string;
}

const POLICY_RULES: PolicyRule[] = [
  { id: "r1", name: "Max days / year", icon: CalendarDays, tone: "default", value: "15 days", detail: "Annual + Carryover", description: "Employees may encash up to 15 leave days per calendar year, drawn from annual or carryover balances." },
  { id: "r2", name: "Eligibility", icon: Shield, tone: "success", value: "12 months", detail: "Min tenure", description: "Must have completed 12 months of continuous service at OrbitaHR before first encashment request." },
  { id: "r3", name: "Payout formula", icon: Calculator, tone: "info", value: "Days × Daily rate", detail: "(Base + allowances) / 22", description: "Daily rate is computed as (Base + fixed allowances) divided by 22 working days in the month." },
  { id: "r4", name: "Schedule", icon: CalendarClock, tone: "warning", value: "Payroll cycle", detail: "Next run: Apr 28", description: "Approved encashments are paid in the next scheduled monthly payroll run, not as off-cycle payments." },
  { id: "r5", name: "Tax treatment", icon: Percent, tone: "destructive", value: "Taxable", detail: "Added to gross", description: "Encashment amounts are fully taxable and added to the employee's gross for that payroll period." },
  { id: "r6", name: "Approval SLA", icon: Clock, tone: "secondary", value: "5 business days", detail: "Manager + HR", description: "Managers must respond within 5 business days; HR completes final review before payroll cut-off." },
];

/* ------------------------------------------------------------------ */
/*  Module                                                              */
/* ------------------------------------------------------------------ */

export function LeaveEncashmentModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: encashments, isLoading } = useLeaveEncashment();

  // ─── KPI stats (computed from live data) ─────────────────────
  const pendingCount = encashments.filter((e) => e.status === "pending").length;
  const approvedAmount = encashments.filter((e) => e.status === "approved" || e.status === "paid").reduce((s, e) => s + e.amount, 0);
  const avgRate = encashments.length > 0 ? Math.round(encashments.reduce((s, e) => s + e.rate, 0) / encashments.length) : 0;
  const totalDays = encashments.reduce((s, e) => s + e.days, 0);

  // ─── Split live items into active vs history ─────────────────
  const requests = React.useMemo(() => encashments.filter((e) => e.status === "pending" || e.status === "approved" || e.status === "rejected"), [encashments]);
  const history = React.useMemo(() => encashments.filter((e) => e.status === "paid" || e.status === "approved"), [encashments]);

  return (
    <ModuleScaffold>
      <PageHeader
        title="Leave Encashment"
        description="Convert unused leave to payout"
        icon={<Banknote className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compensation" }, { label: "Leave Encashment" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("leave-encashment")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-encashment")}>
              <Plus className="h-4 w-4" /> New request
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pending"
          value={pendingCount}
          icon={Clock}
          tone="warning"
          change={1}
          changeLabel="vs last wk"
          trend={[2, 1, 2, 3, 3, 3]}
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Awaiting approval</span>
              <button className="font-medium text-primary hover:underline">Review →</button>
            </div>
          }
        />
        <StatCard
          label="Approved (mo)"
          value={money(approvedAmount)}
          icon={DollarSign}
          tone="success"
          change={4.2}
          changeLabel="vs Mar"
          trend={[4920, 5180, 6240, 7010, 8420]}
        />
        <StatCard
          label="Avg Rate"
          value={avgRate > 0 ? `${money(avgRate)}/d` : "—"}
          icon={Coins}
          tone="primary"
          change={2.1}
          changeLabel="vs last qtr"
          trend={[268, 272, 275, 280, 285]}
        />
        <StatCard
          label="Total Encashed"
          value={`${totalDays}d`}
          icon={History}
          tone="info"
          change={8}
          changeLabel="this year"
          trend={[38, 62, 22, 48, 54, 36]}
        />
      </div>

      <Tabs defaultValue="requests" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="requests">Requests</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="policy">Policy</TabsTrigger>
        </TabsList>

        <TabsContent value="requests" className="space-y-4">
          <RequestsTable items={requests} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <HistoryTable items={history} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="policy" className="space-y-4">
          <PolicyView />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Requests table                                                      */
/* ------------------------------------------------------------------ */

function RequestsTable({ items, isLoading }: { items: LeaveEncashment[]; isLoading: boolean }) {
  const columns: Column<LeaveEncashment>[] = [
    {
      key: "employeeName",
      header: "Employee",
      sticky: true,
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.employeeName} size="sm" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground">{r.employeeName}</span>
            <span className="font-mono text-[11px] text-muted-foreground">{r.id}</span>
          </div>
        </div>
      ),
      width: "minmax(220px, 1fr)",
    },
    {
      key: "leaveType",
      header: "Leave Type",
      sortValue: (r) => r.leaveType,
      cell: (r) => (
        <Badge variant={leaveTypeVariant[r.leaveType] ?? "secondary"}>{capitalize(r.leaveType)}</Badge>
      ),
      width: "120px",
    },
    {
      key: "days",
      header: "Days",
      align: "right",
      sortValue: (r) => r.days,
      cell: (r) => <span className="tabular-nums font-medium text-foreground">{r.days}d</span>,
      width: "80px",
    },
    {
      key: "rate",
      header: "Rate / day",
      align: "right",
      sortValue: (r) => r.rate,
      cell: (r) => <span className="tabular-nums text-foreground">{money(r.rate)}</span>,
      width: "110px",
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sortValue: (r) => r.amount,
      cell: (r) => (
        <span className="tabular-nums font-semibold text-foreground">{money(r.amount)}</span>
      ),
      width: "120px",
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={statusVariant[r.status] ?? "secondary"} dot>{capitalize(r.status)}</Badge>,
      width: "120px",
    },
    {
      key: "approver",
      header: "Approver",
      sortValue: (r) => r.approver,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Avatar name={r.approver} size="xs" />
          <span className="text-[13px] text-foreground">{r.approver}</span>
        </div>
      ),
      width: "150px",
    },
    {
      key: "requestedDate",
      header: "Requested",
      sortValue: (r) => r.requestedDate,
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.requestedDate)}</span>,
      width: "130px",
    },
    {
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {r.status === "pending" && (
            <>
              <Button variant="ghost" size="icon-sm" aria-label="Approve" className="text-success hover:text-success hover:bg-success/10" onClick={() => performStatusChange("leave-encashment", r.id, "approved").then(() => toast.success("Approved ✓"))}>
                <Check className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Reject" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => openConfirm({ title: `Reject ${r.employeeName}'s encashment request?`, tone: "destructive", onConfirm: () => performStatusChange("leave-encashment", r.id, "rejected") })}>
                <X className="h-4 w-4" />
              </Button>
            </>
          )}
          <EntityRowActions
            entity="leave-encashment"
            id={r.id}
            name={`${r.employeeName} encashment`}
            editActionId="create-encashment"
            approveStatus="approved"
            rejectStatus="rejected"
          />
        </div>
      ),
      width: "100px",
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
        icon={Banknote}
        title="No encashment requests"
        description="When employees submit leave encashment requests, they'll appear here for approval."
        primaryLabel="New request"
        primaryAction={() => openActionById("create-encashment")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={items}
      getRowId={(r) => r.id}
      searchPlaceholder="Search by employee, ID, status..."
      searchKeys={["employeeName", "id", "leaveType", "status", "approver"]}
      defaultSort={{ key: "requestedDate", dir: "desc" }}
      pageSize={8}
      bulkActions={[
        {
          label: "Approve",
          icon: Check,
          variant: "default",
          onClick: async (sel) => {
            await Promise.all(sel.map((r) => performStatusChange("leave-encashment", r.id, "approved")));
            toast.success(`${sel.length} approved`);
          },
        },
        {
          label: "Reject",
          icon: X,
          variant: "destructive",
          onClick: (sel) => openConfirm({
            title: `Reject ${sel.length} request${sel.length > 1 ? "s" : ""}?`,
            tone: "destructive",
            onConfirm: async () => {
              await Promise.all(sel.map((r) => performStatusChange("leave-encashment", r.id, "rejected")));
              toast.success("Rejected");
            },
          }),
        },
        { label: "Export", icon: Download, variant: "outline", onClick: () => quickExport("encashment-requests") },
        {
          label: "Delete",
          variant: "destructive",
          onClick: async (sel) => {
            await performBulkDelete("leave-encashment", sel.map((r) => r.id));
          },
        },
      ]}
      caption="Leave encashment requests"
    />
  );
}

/* ------------------------------------------------------------------ */
/*  History table                                                       */
/* ------------------------------------------------------------------ */

function HistoryTable({ items, isLoading }: { items: LeaveEncashment[]; isLoading: boolean }) {
  const columns: Column<LeaveEncashment>[] = [
    {
      key: "employeeName",
      header: "Employee",
      sticky: true,
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.employeeName} size="sm" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground">{r.employeeName}</span>
            <span className="font-mono text-[11px] text-muted-foreground">{r.id}</span>
          </div>
        </div>
      ),
      width: "minmax(220px, 1fr)",
    },
    {
      key: "leaveType",
      header: "Leave Type",
      sortValue: (r) => r.leaveType,
      cell: (r) => <Badge variant={leaveTypeVariant[r.leaveType] ?? "secondary"}>{capitalize(r.leaveType)}</Badge>,
      width: "120px",
    },
    {
      key: "days",
      header: "Days",
      align: "right",
      sortValue: (r) => r.days,
      cell: (r) => <span className="tabular-nums font-medium text-foreground">{r.days}d</span>,
      width: "80px",
    },
    {
      key: "rate",
      header: "Rate / day",
      align: "right",
      sortValue: (r) => r.rate,
      cell: (r) => <span className="tabular-nums text-foreground">{money(r.rate)}</span>,
      width: "110px",
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sortValue: (r) => r.amount,
      cell: (r) => <span className="tabular-nums font-semibold text-foreground">{money(r.amount)}</span>,
      width: "120px",
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={statusVariant[r.status] ?? "secondary"} dot>{capitalize(r.status)}</Badge>,
      width: "120px",
    },
    {
      key: "requestedDate",
      header: "Paid On",
      sortValue: (r) => r.requestedDate,
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.requestedDate)}</span>,
      width: "130px",
    },
    {
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="leave-encashment"
            id={r.id}
            name={`${r.employeeName} encashment`}
            editActionId="create-encashment"
          />
        </div>
      ),
      width: "60px",
    },
  ];

  const totalDays = items.reduce((s, r) => s + r.days, 0);
  const totalAmount = items.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Encashment Volume — 6 months</CardTitle>
          <CardDescription>Days encashed and total payout per month</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ENCASH_TREND} margin={{ left: -16, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="daysG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="amtG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.62 0.15 150)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="oklch(0.62 0.15 150)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    fontSize: 13,
                  }}
                />
                <Area type="monotone" dataKey="days" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} fill="url(#daysG)" name="Days" />
                <Area type="monotone" dataKey="amount" stroke="oklch(0.62 0.15 150)" strokeWidth={2.5} fill="url(#amtG)" name="Payout $" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-4 border-t border-border pt-4">
            <div>
              <p className="text-[13px] text-muted-foreground">Total days</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">{totalDays}d</p>
            </div>
            <div>
              <p className="text-[13px] text-muted-foreground">Total payout</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">{money(totalAmount)}</p>
            </div>
            <div>
              <p className="text-[13px] text-muted-foreground">Avg / record</p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">
                {items.length > 0 ? money(Math.round(totalAmount / items.length)) : "—"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={History}
          title="No history yet"
          description="Completed encashment records will appear here once approved and paid."
        />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          getRowId={(r) => r.id}
          searchPlaceholder="Search history..."
          searchKeys={["employeeName", "id", "leaveType", "approver"]}
          defaultSort={{ key: "requestedDate", dir: "desc" }}
          pageSize={8}
          caption="Past encashment records"
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Policy view                                                         */
/* ------------------------------------------------------------------ */

function PolicyView() {
  const toneMap: Record<PolicyRule["tone"], string> = {
    default: "bg-primary/10 text-primary ring-primary/15",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    info: "bg-info/10 text-info ring-info/20",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
    secondary: "bg-secondary text-foreground ring-border",
  };
  return (
    <>
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
        <CardContent className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Banknote className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Leave Encashment Policy · 2026</p>
              <p className="text-[13px] text-muted-foreground">Effective Jan 1, 2026 · Owned by People Ops & Finance</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("encashment-policy")}>
              <Download className="h-4 w-4" /> Download
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => toast.success("Encashment calculator opened")}>
              <Calculator className="h-4 w-4" /> Calculator
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {POLICY_RULES.map((r) => (
          <Card key={r.id} interactive>
            <CardHeader className="flex-row items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", toneMap[r.tone])}>
                  <r.icon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-[14px]">{r.name}</CardTitle>
                  <CardDescription className="text-xs">{r.detail}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              <div className="rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                <p className="text-lg font-semibold tabular-nums text-foreground">{r.value}</p>
              </div>
              <p className="text-[13px] leading-snug text-muted-foreground">{r.description}</p>
            </CardContent>
            <CardFooter>
              <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success(`Viewing ${r.name} detail`)}>
                View detail <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-primary" /> Encashment Calculator
          </CardTitle>
          <CardDescription>Estimate payout for a hypothetical request</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-[12px] text-muted-foreground">Available balance</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">14 days</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-[12px] text-muted-foreground">Daily rate</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">$285</p>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <p className="text-[12px] text-muted-foreground">Max encashable</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">14 days</p>
            </div>
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
              <p className="text-[12px] text-primary">Estimated payout</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{money(3990)}</p>
            </div>
          </div>
          <p className="mt-3 text-[12px] text-muted-foreground">
            * Estimate uses current daily rate and full available balance. Final amount is calculated at next payroll run.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
