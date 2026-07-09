"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { Column } from "@/components/shared/data-table";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete, performStatusChange } from "@/services/crud-dispatcher";
import { toast } from "sonner";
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
  Receipt,
  Plus,
  Download,
  FileText,
  Check,
  X,
  Eye,
  Clock,
  CheckCircle2,
  XCircle,
  Plane,
  Utensils,
  Laptop,
  GraduationCap,
  HeartPulse,
  FileCheck,
  Wallet,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { useExpenses } from "@/hooks/use-entities";
import type { Expense, ExpenseCategory } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                     */
/* ------------------------------------------------------------------ */

const money = (n: number, cur = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: cur, maximumFractionDigits: n % 1 === 0 ? 0 : 2 }).format(n);

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

const categoryVariant: Record<ExpenseCategory, "default" | "info" | "warning" | "success" | "destructive" | "secondary"> = {
  travel: "info",
  meals: "warning",
  equipment: "success",
  training: "default",
  software: "destructive",
  other: "secondary",
};

const categoryIcon: Record<ExpenseCategory, LucideIcon> = {
  travel: Plane,
  meals: Utensils,
  equipment: Laptop,
  training: GraduationCap,
  software: HeartPulse,
  other: Receipt,
};

const statusVariant: Record<string, "warning" | "success" | "destructive" | "info"> = {
  pending: "warning",
  approved: "info",
  rejected: "destructive",
  reimbursed: "success",
};

const MONTHLY_TREND = [
  { m: "Nov", v: 12840 },
  { m: "Dec", v: 14200 },
  { m: "Jan", v: 15680 },
  { m: "Feb", v: 13420 },
  { m: "Mar", v: 17120 },
  { m: "Apr", v: 18240 },
];

interface Policy {
  id: string;
  name: string;
  icon: LucideIcon;
  tone: "default" | "success" | "warning" | "info" | "destructive";
  limit: string;
  cycle: string;
  description: string;
  approvers: string[];
}

const POLICIES: Policy[] = [
  { id: "p1", name: "Travel & Lodging", icon: Plane, tone: "default", limit: "$3,500 / trip", cycle: "Per trip", description: "Economy flights up to 6h, business for longer. Hotel up to $280/night in tier-1 cities.", approvers: ["Sarah Chen", "James Okafor"] },
  { id: "p2", name: "Client Meals", icon: Utensils, tone: "info", limit: "$80 / person", cycle: "Per meal", description: "Client-facing meals reimbursed at $80/guest + $40/self. Itemized receipt required.", approvers: ["Alex Morgan"] },
  { id: "p3", name: "Equipment", icon: Laptop, tone: "success", limit: "$1,500 / yr", cycle: "Annual", description: "Workstation peripherals and accessories. Pre-approval required above $500.", approvers: ["Alex Morgan", "Sarah Chen"] },
  { id: "p4", name: "Training & Certs", icon: GraduationCap, tone: "warning", limit: "$2,500 / yr", cycle: "Annual", description: "Professional development courses and certifications tied to role growth.", approvers: ["Priya Patel"] },
  { id: "p5", name: "Wellness", icon: HeartPulse, tone: "destructive", limit: "$600 / yr", cycle: "Annual", description: "Gym memberships, mental health apps and wellness program fees.", approvers: ["Sophie Laurent"] },
  { id: "p6", name: "Home Office", icon: FileText, tone: "info", limit: "$1,000 / setup", cycle: "One-time", description: "Remote-first employees may claim ergonomic desk setup once on joining.", approvers: ["Alex Morgan"] },
];

/* ------------------------------------------------------------------ */
/*  Module                                                              */
/* ------------------------------------------------------------------ */

export function ExpensesModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: expenses, isLoading } = useExpenses();

  // ─── KPI stats (computed from live data) ─────────────────────
  const pendingCount = expenses.filter((e) => e.status === "pending").length;
  const approvedCount = expenses.filter((e) => e.status === "approved").length;
  const rejectedCount = expenses.filter((e) => e.status === "rejected").length;
  const totalAmount = expenses.reduce((s, e) => s + e.amount, 0);

  // ─── Derived: category distribution from live data ───────────
  const categoryDist = React.useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const e of expenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    }
    const fills: Record<ExpenseCategory, string> = {
      travel: "oklch(0.55 0.18 255)",
      meals: "oklch(0.6 0.14 240)",
      equipment: "oklch(0.62 0.15 150)",
      training: "oklch(0.74 0.16 75)",
      software: "oklch(0.6 0.14 280)",
      other: "oklch(0.7 0.15 200)",
    };
    return Array.from(map.entries()).map(([name, value]) => ({ name, value, fill: fills[name] }));
  }, [expenses]);

  // ─── Derived: "My Expenses" subset ───────────────────────────
  const myClaims = React.useMemo(() => expenses.slice(0, 6), [expenses]);

  return (
    <ModuleScaffold>
      <PageHeader
        title="Expenses"
        description="Claims and reimbursements"
        icon={<Receipt className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compensation" }, { label: "Expenses" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Expense policies opened")}>
              <FileText className="h-4 w-4" /> Policies
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("expenses")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-expense")}>
              <Plus className="h-4 w-4" /> New claim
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
          change={2}
          changeLabel="vs last wk"
          trend={[5, 6, 7, 6, 8, 8]}
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Awaiting approval</span>
              <button className="font-medium text-primary hover:underline">Review →</button>
            </div>
          }
        />
        <StatCard
          label="Approved (mo)"
          value={approvedCount}
          icon={CheckCircle2}
          tone="success"
          change={12}
          changeLabel="vs Mar"
          trend={[28, 32, 36, 38, 42]}
        />
        <StatCard
          label="Rejected"
          value={rejectedCount}
          icon={XCircle}
          tone="destructive"
          change={-1}
          changeLabel="vs last mo"
          trend={[5, 4, 4, 3, 3]}
        />
        <StatCard
          label="Total this month"
          value={money(totalAmount)}
          icon={Wallet}
          tone="primary"
          change={6.5}
          changeLabel="vs Mar"
          trend={[12840, 14200, 15680, 13420, 17120, 18240]}
        />
      </div>

      <Tabs defaultValue="claims" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="claims">Claims</TabsTrigger>
          <TabsTrigger value="mine">My Expenses</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="policies">Policies</TabsTrigger>
        </TabsList>

        <TabsContent value="claims" className="space-y-4">
          <ClaimsTable items={expenses} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="mine" className="space-y-4">
          <MyExpenses items={myClaims} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="reports" className="space-y-4">
          <Reports categoryDist={categoryDist} />
        </TabsContent>

        <TabsContent value="policies" className="space-y-4">
          <Policies />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Claims table                                                        */
/* ------------------------------------------------------------------ */

function ClaimsTable({ items, isLoading }: { items: Expense[]; isLoading: boolean }) {
  const columns: Column<Expense>[] = [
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
      key: "title",
      header: "Title",
      sortValue: (r) => r.title ?? "",
      cell: (r) => (
        <div className="flex flex-col gap-0.5">
          <span className="truncate text-[13px] font-medium text-foreground">{r.title ?? "—"}</span>
          <span className="truncate text-[11px] text-muted-foreground max-w-[200px]">{r.description}</span>
        </div>
      ),
      width: "minmax(200px, 1.2fr)",
    },
    {
      key: "category",
      header: "Category",
      sortValue: (r) => r.category,
      cell: (r) => {
        const Icon = categoryIcon[r.category];
        return (
          <Badge variant={categoryVariant[r.category]}>
            <Icon className="h-3 w-3" /> {capitalize(r.category)}
          </Badge>
        );
      },
      width: "140px",
    },
    {
      key: "totalAmount",
      header: "Total Amount",
      align: "right",
      sortValue: (r) => r.totalAmount ?? r.amount ?? 0,
      cell: (r) => (
        <span className="tabular-nums font-semibold text-foreground">
          {money(r.totalAmount ?? r.amount ?? 0, r.currency ?? "USD")}
        </span>
      ),
      width: "140px",
    },
    {
      key: "currency",
      header: "Currency",
      sortValue: (r) => r.currency ?? "USD",
      cell: (r) => (
        <Badge variant="secondary" size="sm">{r.currency ?? "USD"}</Badge>
      ),
      width: "100px",
    },
    {
      key: "date",
      header: "Date",
      sortValue: (r) => r.date,
      cell: (r) => <span className="tabular-nums text-[13px] text-foreground">{fmtDate(r.date)}</span>,
      width: "130px",
    },
    {
      key: "submittedAt",
      header: "Submitted",
      sortValue: (r) => r.submittedAt ?? r.date ?? "",
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.submittedAt ?? r.date ?? "")}</span>,
      width: "130px",
    },
    {
      key: "merchant",
      header: "Merchant",
      sortValue: (r) => r.merchant,
      cell: (r) => (
        <span className="text-[13px] text-foreground">{r.merchant}</span>
      ),
      width: "minmax(140px, 1fr)",
    },
    {
      key: "hasReceipt",
      header: "Receipt",
      align: "center",
      sortValue: (r) => (r.hasReceipt ? 1 : 0),
      cell: (r) =>
        r.hasReceipt ? (
          <span className="inline-flex items-center justify-center rounded-md bg-success/10 px-1.5 py-0.5 text-success">
            <FileCheck className="h-3.5 w-3.5" />
          </span>
        ) : (
          <span className="inline-flex items-center justify-center rounded-md bg-muted px-1.5 py-0.5 text-muted-foreground">
            <X className="h-3.5 w-3.5" />
          </span>
        ),
      width: "90px",
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={statusVariant[r.status] ?? "secondary"} dot>{capitalize(r.status)}</Badge>,
      width: "120px",
    },
    {
      key: "reviewedById",
      header: "Reviewed By",
      sortValue: (r) => r.reviewedById ?? "",
      cell: (r) =>
        r.reviewedById ? (
          <div className="flex flex-col gap-0.5">
            <span className="text-[12px] font-medium text-foreground">{r.reviewedById}</span>
            {r.reviewedAt && (
              <span className="text-[11px] tabular-nums text-muted-foreground">{fmtDate(r.reviewedAt)}</span>
            )}
          </div>
        ) : (
          <span className="text-[12px] text-muted-foreground">— pending —</span>
        ),
      width: "150px",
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
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {r.status === "pending" && (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Approve"
                className="text-success hover:text-success hover:bg-success/10"
                onClick={() => performStatusChange("expenses", r.id, "approved").then(() => toast.success("Approved ✓"))}
              >
                <Check className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Reject"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() =>
                  openConfirm({
                    title: "Reject this expense claim?",
                    description: `${r.employeeName} will be notified. Amount: ${money(r.totalAmount ?? r.amount ?? 0, r.currency ?? "USD")}.`,
                    tone: "destructive",
                    confirmLabel: "Reject",
                    onConfirm: () => performStatusChange("expenses", r.id, "rejected"),
                  })
                }
              >
                <X className="h-4 w-4" />
              </Button>
            </>
          )}
          <EntityRowActions
            entity="expenses"
            id={r.id}
            name={`${r.employeeName} ${r.category} claim`}
            editActionId="create-expense"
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
        icon={Receipt}
        title="No expense claims"
        description="When employees submit expense claims, they'll appear here for approval."
        primaryLabel="New claim"
        primaryAction={() => openActionById("create-expense")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={items}
      getRowId={(r) => r.id}
      searchPlaceholder="Search by employee, merchant, ID..."
      searchKeys={["employeeName", "merchant", "id", "category", "status"]}
      defaultSort={{ key: "date", dir: "desc" }}
      pageSize={12}
      bulkActions={[
        {
          label: "Approve",
          icon: Check,
          variant: "default",
          onClick: async (sel) => {
            await Promise.all(sel.map((r) => performStatusChange("expenses", r.id, "approved")));
            toast.success(`${sel.length} approved`);
          },
        },
        {
          label: "Reject",
          icon: X,
          variant: "destructive",
          onClick: (sel) =>
            openConfirm({
              title: `Reject ${sel.length} expense claim${sel.length > 1 ? "s" : ""}?`,
              description: "Employees will be notified.",
              tone: "destructive",
              confirmLabel: "Reject",
              onConfirm: async () => {
                await Promise.all(sel.map((r) => performStatusChange("expenses", r.id, "rejected")));
                toast.success("Rejected");
              },
            }),
        },
        { label: "Export", icon: Download, variant: "outline", onClick: () => quickExport("expenses") },
        {
          label: "Delete",
          variant: "destructive",
          onClick: async (sel) => {
            await performBulkDelete("expenses", sel.map((r) => r.id));
          },
        },
      ]}
      caption="Expense claims"
    />
  );
}

/* ------------------------------------------------------------------ */
/*  My expenses                                                         */
/* ------------------------------------------------------------------ */

function MyExpenses({ items, isLoading }: { items: Expense[]; isLoading: boolean }) {
  const total = items.reduce((s, c) => s + c.amount, 0);
  const approved = items.filter((c) => c.status === "approved" || c.status === "reimbursed").reduce((s, c) => s + c.amount, 0);
  const pending = items.filter((c) => c.status === "pending").reduce((s, c) => s + c.amount, 0);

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
        icon={Wallet}
        title="No recent claims"
        description="Submit your first expense claim to see it here."
        primaryLabel="New claim"
        primaryAction={() => openActionById("create-expense")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-6 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">My claims · {items.length} this month</p>
              <p className="text-[13px] text-muted-foreground">
                Approved{" "}
                <span className="tabular-nums font-medium text-success">{money(approved)}</span> · Pending{" "}
                <span className="tabular-nums font-medium text-warning">{money(pending)}</span> · Total{" "}
                <span className="tabular-nums font-medium text-foreground">{money(total)}</span>
              </p>
            </div>
          </div>
          <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-expense")}>
            <Plus className="h-4 w-4" /> New claim
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((c) => {
          const Icon = categoryIcon[c.category];
          return (
            <Card key={c.id} interactive>
              <CardHeader className="flex-row items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-[14px]">{c.merchant}</CardTitle>
                    <CardDescription className="text-[12px]">{fmtDate(c.date)}</CardDescription>
                  </div>
                </div>
                <Badge variant={statusVariant[c.status] ?? "secondary"} dot size="sm">{capitalize(c.status)}</Badge>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                <p className="text-[13px] leading-snug text-muted-foreground">{c.description}</p>

                {/* Receipt placeholder */}
                <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted/40">
                  {c.hasReceipt ? (
                    <>
                      <div className="absolute inset-0 bg-[linear-gradient(135deg,var(--muted)_0%,var(--card)_100%)] opacity-60" />
                      <div className="absolute inset-y-2 left-3 right-3 flex flex-col gap-1.5">
                        <div className="h-1.5 w-2/3 rounded-full bg-foreground/15" />
                        <div className="h-1.5 w-1/2 rounded-full bg-foreground/10" />
                        <div className="mt-2 h-1.5 w-full rounded-full bg-foreground/10" />
                        <div className="h-1.5 w-3/4 rounded-full bg-foreground/10" />
                      </div>
                      <span className="absolute bottom-1.5 right-2 inline-flex items-center gap-1 rounded-md bg-success/10 px-1.5 py-0.5 text-[10px] font-medium text-success">
                        <FileCheck className="h-3 w-3" /> Receipt
                      </span>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-muted-foreground">
                      <FileText className="h-5 w-5" />
                      <span className="text-[11px]">No receipt attached</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <Badge variant={categoryVariant[c.category]} size="sm">{capitalize(c.category)}</Badge>
                  <span className="tabular-nums text-lg font-semibold text-foreground">{money(c.amount)}</span>
                </div>
              </CardContent>
              <CardFooter className="justify-between">
                <span className="text-[12px] text-muted-foreground">
                  Approver · <span className="text-foreground">{c.approver}</span>
                </span>
                <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success("Opening claim details...")}>
                  View <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Reports                                                             */
/* ------------------------------------------------------------------ */

function Reports({ categoryDist }: { categoryDist: { name: string; value: number; fill: string }[] }) {
  const breakdownColumns: Column<{ name: string; value: number; fill: string }>[] = [
    {
      key: "name",
      header: "Category",
      sticky: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.fill }} />
          <span className="font-medium text-foreground">{capitalize(r.name)}</span>
        </div>
      ),
      width: "minmax(180px, 1fr)",
    },
    {
      key: "value",
      header: "Spend",
      align: "right",
      sortValue: (r) => r.value,
      cell: (r) => <span className="tabular-nums font-medium text-foreground">{money(r.value)}</span>,
      width: "130px",
    },
    {
      key: "share",
      header: "Share",
      align: "right",
      cell: (r) => {
        const total = categoryDist.reduce((s, d) => s + d.value, 0);
        const pct = total > 0 ? (r.value / total) * 100 : 0;
        return (
          <div className="flex items-center justify-end gap-2">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: r.fill }} />
            </div>
            <span className="tabular-nums text-[12px] text-muted-foreground w-10 text-right">{pct.toFixed(1)}%</span>
          </div>
        );
      },
      width: "180px",
    },
  ];

  const totalSpend = categoryDist.reduce((s, d) => s + d.value, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Spend by Category</CardTitle>
            <CardDescription>Live data · all employees</CardDescription>
          </div>
          <Badge variant="info" dot>{money(totalSpend)} total</Badge>
        </CardHeader>
        <CardContent>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryDist} margin={{ left: -16, right: 8, top: 8 }}>
                <defs>
                  {categoryDist.map((d, i) => (
                    <linearGradient key={i} id={`bar-${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={d.fill} stopOpacity={0.95} />
                      <stop offset="100%" stopColor={d.fill} stopOpacity={0.55} />
                    </linearGradient>
                  ))}
                </defs>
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
                  formatter={(v: number) => [money(v), "Spend"]}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {categoryDist.map((d, i) => (
                    <Cell key={i} fill={`url(#bar-${i})`} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle>Six-Month Trend</CardTitle>
          <CardDescription>Total monthly claim volume</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MONTHLY_TREND} margin={{ left: -16, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    fontSize: 13,
                  }}
                  formatter={(v: number) => [money(v), "Spend"]}
                />
                <Bar dataKey="v" radius={[6, 6, 0, 0]} fill="oklch(0.55 0.18 255)" maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4">
            <div>
              <p className="text-[12px] text-muted-foreground">Avg / month</p>
              <p className="tabular-nums text-lg font-semibold text-foreground">$14.2K</p>
            </div>
            <div>
              <p className="text-[12px] text-muted-foreground">YoY change</p>
              <p className="tabular-nums text-lg font-semibold text-success">+18%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="lg:col-span-3">
        <DataTable
          columns={breakdownColumns}
          data={[...categoryDist].sort((a, b) => b.value - a.value)}
          getRowId={(r) => r.name}
          searchPlaceholder="Search categories..."
          searchKeys={[(r) => r.name]}
          defaultSort={{ key: "value", dir: "desc" }}
          pageSize={8}
          exportable
          caption="Category breakdown"
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Policies                                                            */
/* ------------------------------------------------------------------ */

function Policies() {
  const toneMap: Record<Policy["tone"], string> = {
    default: "bg-primary/10 text-primary ring-primary/15",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    info: "bg-info/10 text-info ring-info/20",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  };
  return (
    <>
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
        <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Expense policies & limits</p>
              <p className="text-[13px] text-muted-foreground">Updated Mar 2026 · Owned by Finance & People Ops</p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Full policy document opened")}>
            <FileText className="h-4 w-4" /> Full policy doc
          </Button>
        </CardContent>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {POLICIES.map((p) => (
          <Card key={p.id} interactive>
            <CardHeader className="flex-row items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", toneMap[p.tone])}>
                  <p.icon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-[15px]">{p.name}</CardTitle>
                  <CardDescription className="text-xs">{p.cycle}</CardDescription>
                </div>
              </div>
              <Badge variant="outline">{p.limit}</Badge>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              <p className="text-[13px] leading-snug text-muted-foreground">{p.description}</p>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Approvers</p>
                <div className="mt-2 flex items-center gap-2">
                  <AvatarGroup names={p.approvers.map((a) => ({ name: a }))} max={3} size="xs" />
                  <span className="text-[12px] text-muted-foreground">
                    {p.approvers.join(", ")}
                  </span>
                </div>
              </div>
            </CardContent>
            <CardFooter className="justify-between">
              <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success("Policy editor opened")}>
                Edit policy <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Opening claims for this policy...")}>
                <Eye className="h-4 w-4" /> Claims
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </>
  );
}
