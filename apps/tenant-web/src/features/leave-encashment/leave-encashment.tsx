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
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete, performStatusChange } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import { useLeaveEncashment, useEmployeeLeaveBalances } from "@/hooks/use-entities";
import { useAuthStore } from "@/lib/stores/auth-store";
import type { LeaveEncashment, EmployeeLeaveBalance } from "@/types";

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

const COLOR_TONE: Record<string, "default" | "destructive" | "warning" | "info" | "success" | "secondary"> = {
  blue: "default",
  red: "destructive",
  amber: "warning",
  orange: "warning",
  purple: "info",
  green: "success",
  teal: "success",
  gray: "secondary",
};
const colorTone = (color: string) => COLOR_TONE[color?.toLowerCase()] ?? "secondary";

const statusVariant: Record<string, "warning" | "info" | "destructive" | "success"> = {
  pending: "warning",
  approved: "success",
  rejected: "destructive",
};

/* ------------------------------------------------------------------ */
/*  Static reference data — encashment policy has no schema model yet;   */
/*  these cards describe the program in general terms.                  */
/* ------------------------------------------------------------------ */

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
  { id: "r2", name: "Eligibility", icon: Shield, tone: "success", value: "12 months", detail: "Min tenure", description: "Must have completed 12 months of continuous service before first encashment request." },
  { id: "r3", name: "Payout formula", icon: Calculator, tone: "info", value: "Days × Daily rate", detail: "Set per request", description: "The requester (or HR on their behalf) sets the daily rate when submitting the request." },
  { id: "r4", name: "Schedule", icon: CalendarClock, tone: "warning", value: "Payroll cycle", detail: "Next scheduled run", description: "Approved encashments are paid in the next scheduled monthly payroll run, not as off-cycle payments." },
  { id: "r5", name: "Tax treatment", icon: Percent, tone: "destructive", value: "Taxable", detail: "Added to gross", description: "Encashment amounts are fully taxable and added to the employee's gross for that payroll period." },
  { id: "r6", name: "Approval SLA", icon: Clock, tone: "secondary", value: "5 business days", detail: "Manager + HR", description: "Managers must respond within 5 business days; HR completes final review before payroll cut-off." },
];

/* ------------------------------------------------------------------ */
/*  Module                                                              */
/* ------------------------------------------------------------------ */

export function LeaveEncashmentModule() {
  const user = useAuthStore((s) => s.user);
  const employeeId = user?.employeeId ?? undefined;

  // ─── TanStack Query data ────────────────────────────────────
  const { items: encashments, isLoading } = useLeaveEncashment();
  const { items: myBalances } = useEmployeeLeaveBalances(employeeId ? { employeeId } : undefined);

  // ─── KPI stats (computed from live data) ─────────────────────
  const pendingCount = encashments.filter((e) => e.status === "pending").length;
  const approvedAmount = encashments.filter((e) => e.status === "approved").reduce((s, e) => s + e.amount, 0);
  const avgRate = encashments.length > 0 ? Math.round(encashments.reduce((s, e) => s + e.ratePerDay, 0) / encashments.length) : 0;
  const totalDays = encashments.reduce((s, e) => s + e.days, 0);

  // ─── Split live items into active vs history ─────────────────
  const requests = React.useMemo(() => encashments.filter((e) => e.status === "pending"), [encashments]);
  const history = React.useMemo(() => encashments.filter((e) => e.status === "approved" || e.status === "rejected"), [encashments]);
  const availableBalance = (myBalances as EmployeeLeaveBalance[]).reduce((s, b) => s + b.remaining, 0);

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
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Awaiting approval</span>
            </div>
          }
        />
        <StatCard label="Approved" value={money(approvedAmount)} icon={DollarSign} tone="success" />
        <StatCard label="Avg Rate" value={avgRate > 0 ? `${money(avgRate)}/d` : "—"} icon={Coins} tone="primary" />
        <StatCard label="Total Encashed" value={`${totalDays}d`} icon={History} tone="info" />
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
          <PolicyView availableBalance={availableBalance} />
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
      cell: (r) => <Badge variant={colorTone(r.leaveTypeColor)}>{r.leaveType}</Badge>,
      width: "140px",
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
      key: "ratePerDay",
      header: "Rate / day",
      align: "right",
      sortValue: (r) => r.ratePerDay,
      cell: (r) => <span className="tabular-nums text-foreground">{money(r.ratePerDay)}</span>,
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
              <Button variant="ghost" size="icon-sm" aria-label="Reject" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => openConfirm({ title: `Reject ${r.employeeName}'s encashment request?`, tone: "destructive", onConfirm: () => { void performStatusChange("leave-encashment", r.id, "rejected"); } })}>
                <X className="h-4 w-4" />
              </Button>
            </>
          )}
          <EntityRowActions
            entity="leave-encashment" module="leave-encashment"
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
      searchKeys={["employeeName", "id", "leaveType", "status"]}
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
      cell: (r) => <Badge variant={colorTone(r.leaveTypeColor)}>{r.leaveType}</Badge>,
      width: "140px",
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
      key: "ratePerDay",
      header: "Rate / day",
      align: "right",
      sortValue: (r) => r.ratePerDay,
      cell: (r) => <span className="tabular-nums text-foreground">{money(r.ratePerDay)}</span>,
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
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="leave-encashment" module="leave-encashment"
            id={r.id}
            name={`${r.employeeName} encashment`}
            editActionId="create-encashment"
          />
        </div>
      ),
      width: "60px",
    },
  ];

  // Real 6-month trend, aggregated client-side from the fetched history rows.
  const trend = React.useMemo(() => {
    const now = new Date();
    const months: { key: string; m: string; days: number; amount: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, m: d.toLocaleDateString("en-US", { month: "short" }), days: 0, amount: 0 });
    }
    const byKey = new Map(months.map((m) => [m.key, m]));
    for (const r of items) {
      const d = new Date(r.requestedDate);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const bucket = byKey.get(key);
      if (bucket) {
        bucket.days += r.days;
        bucket.amount += r.amount;
      }
    }
    return months;
  }, [items]);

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
              <AreaChart data={trend} margin={{ left: -16, right: 8, top: 8 }}>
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
          description="Approved or rejected encashment records will appear here."
        />
      ) : (
        <DataTable
          columns={columns}
          data={items}
          getRowId={(r) => r.id}
          searchPlaceholder="Search history..."
          searchKeys={["employeeName", "id", "leaveType"]}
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

function PolicyView({ availableBalance }: { availableBalance: number }) {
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
              <p className="text-sm font-semibold text-foreground">Leave Encashment Policy</p>
              <p className="text-[13px] text-muted-foreground">Owned by People Ops & Finance</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("encashment-policy")}>
              <Download className="h-4 w-4" /> Download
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
          </Card>
        ))}
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-primary" /> Your Available Balance
          </CardTitle>
          <CardDescription>Leave days you could request to encash, across all leave types</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
            <p className="text-[12px] text-primary">Available balance</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{availableBalance.toFixed(1)} days</p>
          </div>
          <p className="mt-3 text-[12px] text-muted-foreground">
            Set your rate per day and days to encash in the request form — the payout is computed from what you enter.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
