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
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete, performStatusChange } from "@/services/crud-dispatcher";
import { useCan } from "@/hooks/use-permission";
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
  Banknote,
  Clock,
  CheckCircle2,
  XCircle,
  Plane,
  Utensils,
  Laptop,
  GraduationCap,
  HeartPulse,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useExpenses } from "@/hooks/use-entities";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import { formatCurrency } from "@/lib/format-currency";
import { expensesApi, type ExpenseCategoryOption } from "@/lib/api/expenses";
import { useAuthStore } from "@/lib/stores/auth-store";
import type { Expense } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                     */
/* ------------------------------------------------------------------ */

const money = (n: number, symbol = "$") => formatCurrency(n, symbol);

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

// Category natural keys are the codes seeded in tenant-api/src/utils/seed.ts
// (travel/meals/equipment/software/training/other) — any code outside this
// set falls back to the "other" look.
const CATEGORY_VARIANT: Record<string, "default" | "info" | "warning" | "success" | "destructive" | "secondary"> = {
  travel: "info",
  meals: "warning",
  equipment: "success",
  training: "default",
  software: "destructive",
  other: "secondary",
};
const CATEGORY_ICON: Record<string, LucideIcon> = {
  travel: Plane,
  meals: Utensils,
  equipment: Laptop,
  training: GraduationCap,
  software: HeartPulse,
  other: Receipt,
};
const categoryVariant = (code: string) => CATEGORY_VARIANT[code] ?? "secondary";
const categoryIcon = (code: string) => CATEGORY_ICON[code] ?? Receipt;

const statusVariant: Record<string, "warning" | "info" | "destructive" | "success"> = {
  pending: "warning",
  approved: "info",
  rejected: "destructive",
  reimbursed: "success",
};

/* ------------------------------------------------------------------ */
/*  Module                                                              */
/* ------------------------------------------------------------------ */

export function ExpensesModule() {
  const user = useAuthStore((s) => s.user);
  const baseCurrency = useBaseCurrency();

  // ─── TanStack Query data ────────────────────────────────────
  const { items: expenses, isLoading } = useExpenses();
  const [categories, setCategories] = React.useState<ExpenseCategoryOption[]>([]);

  React.useEffect(() => {
    expensesApi.listCategories().then((res) => {
      if (res.success && res.data) setCategories(res.data);
    });
  }, []);

  // ─── KPI stats (computed from live data) ─────────────────────
  const pendingCount = expenses.filter((e) => e.status === "pending").length;
  const approvedCount = expenses.filter((e) => e.status === "approved" || e.status === "reimbursed").length;
  const rejectedCount = expenses.filter((e) => e.status === "rejected").length;
  const totalAmount = expenses.reduce((s, e) => s + (e.amount ?? 0), 0);

  // ─── Derived: category distribution from live data ───────────
  const categoryDist = React.useMemo(() => {
    const map = new Map<string, { name: string; value: number; code: string }>();
    for (const e of expenses as Expense[]) {
      const code = e.categoryCode ?? "other";
      const existing = map.get(code);
      map.set(code, { name: e.category ?? capitalize(code), value: (existing?.value ?? 0) + (e.amount ?? 0), code });
    }
    const fills: Record<string, string> = {
      travel: "oklch(0.55 0.18 255)",
      meals: "oklch(0.6 0.14 240)",
      equipment: "oklch(0.62 0.15 150)",
      training: "oklch(0.74 0.16 75)",
      software: "oklch(0.6 0.14 280)",
      other: "oklch(0.7 0.15 200)",
    };
    return Array.from(map.values()).map((d) => ({ ...d, fill: fills[d.code] ?? fills.other }));
  }, [expenses]);

  // ─── Derived: "My Expenses" — the signed-in employee's own claims ────
  const myClaims = React.useMemo(
    () => (expenses as Expense[]).filter((e) => e.employeeId === user?.employeeId),
    [expenses, user?.employeeId],
  );

  return (
    <ModuleScaffold>
      <PageHeader
        title="Expenses"
        description="Claims and reimbursements"
        icon={<Receipt className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compensation" }, { label: "Expenses" }]}
        actions={
          <React.Fragment>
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
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Awaiting approval</span>
            </div>
          }
        />
        <StatCard label="Approved" value={approvedCount} icon={CheckCircle2} tone="success" />
        <StatCard label="Rejected" value={rejectedCount} icon={XCircle} tone="destructive" />
        <StatCard label="Total spend" value={money(totalAmount, baseCurrency.symbol)} icon={Wallet} tone="primary" />
      </div>

      <Tabs defaultValue="claims" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="claims">Claims</TabsTrigger>
          <TabsTrigger value="mine">My Expenses</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="policies">Categories</TabsTrigger>
        </TabsList>

        <TabsContent value="claims" className="space-y-4">
          <ClaimsTable items={expenses as Expense[]} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="mine" className="space-y-4">
          <MyExpenses items={myClaims} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="reports" className="space-y-4">
          <Reports categoryDist={categoryDist} />
        </TabsContent>

        <TabsContent value="policies" className="space-y-4">
          <Categories categories={categories} />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Claims table                                                        */
/* ------------------------------------------------------------------ */

function ClaimsTable({ items, isLoading }: { items: Expense[]; isLoading: boolean }) {
  const baseCurrency = useBaseCurrency();
  const canApproveExpense = useCan("expense", "approve");
  const canEditExpense = useCan("expense", "edit");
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
      key: "merchant",
      header: "Merchant",
      sortValue: (r) => r.merchant ?? "",
      cell: (r) => (
        <div className="flex flex-col gap-0.5">
          <span className="truncate text-[13px] font-medium text-foreground">{r.merchant ?? "—"}</span>
          {r.description && <span className="truncate text-[11px] text-muted-foreground max-w-[200px]">{r.description}</span>}
        </div>
      ),
      width: "minmax(180px, 1.2fr)",
    },
    {
      key: "category",
      header: "Category",
      sortValue: (r) => r.category,
      cell: (r) => {
        const Icon = categoryIcon(r.categoryCode);
        return (
          <Badge variant={categoryVariant(r.categoryCode)}>
            <Icon className="h-3 w-3" /> {r.category}
          </Badge>
        );
      },
      width: "150px",
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sortValue: (r) => r.amount,
      cell: (r) => <span className="tabular-nums font-semibold text-foreground">{money(r.amount ?? 0, r.currencySymbol ?? baseCurrency.symbol)}</span>,
      width: "120px",
    },
    {
      key: "date",
      header: "Date",
      sortValue: (r) => r.date,
      cell: (r) => <span className="tabular-nums text-[13px] text-foreground">{fmtDate(r.date)}</span>,
      width: "130px",
    },
    {
      key: "project",
      header: "Project",
      sortValue: (r) => r.project ?? "",
      cell: (r) => <span className="text-[13px] text-muted-foreground">{r.project ?? "—"}</span>,
      width: "minmax(120px, 1fr)",
    },
    {
      key: "hasReceipt",
      header: "Receipt",
      align: "center",
      sortValue: (r) => (r.hasReceipt ? 1 : 0),
      cell: (r) =>
        r.hasReceipt ? (
          <span className="inline-flex items-center justify-center rounded-md bg-success/10 px-1.5 py-0.5 text-success">
            <FileText className="h-3.5 w-3.5" />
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
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {r.status === "pending" && canApproveExpense && (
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
                    description: `${r.employeeName} will be notified. Amount: ${money(r.amount ?? 0, r.currencySymbol ?? baseCurrency.symbol)}.`,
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
          {r.status === "approved" && canEditExpense && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Mark reimbursed"
              className="text-primary hover:text-primary hover:bg-primary/10"
              onClick={() => performStatusChange("expenses", r.id, "reimbursed").then(() => toast.success("Marked reimbursed"))}
            >
              <Banknote className="h-4 w-4" />
            </Button>
          )}
          <EntityRowActions
            entity="expenses" module="expense"
            id={r.id}
            name={`${r.employeeName} ${r.category} claim`}
            editActionId="create-expense"
            approveStatus="approved"
            rejectStatus="rejected"
          />
        </div>
      ),
      width: "110px",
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
  const baseCurrency = useBaseCurrency();
  const total = items.reduce((s, c) => s + (c.amount ?? 0), 0);
  const approved = items.filter((c) => c.status === "approved" || c.status === "reimbursed").reduce((s, c) => s + (c.amount ?? 0), 0);
  const pending = items.filter((c) => c.status === "pending").reduce((s, c) => s + (c.amount ?? 0), 0);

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
              <p className="text-sm font-semibold text-foreground">My claims · {items.length} total</p>
              <p className="text-[13px] text-muted-foreground">
                Approved{" "}
                <span className="tabular-nums font-medium text-success">{money(approved, baseCurrency.symbol)}</span> · Pending{" "}
                <span className="tabular-nums font-medium text-warning">{money(pending, baseCurrency.symbol)}</span> · Total{" "}
                <span className="tabular-nums font-medium text-foreground">{money(total, baseCurrency.symbol)}</span>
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
          const Icon = categoryIcon(c.categoryCode);
          return (
            <Card key={c.id} interactive>
              <CardHeader className="flex-row items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle className="text-[14px]">{c.merchant ?? c.category}</CardTitle>
                    <CardDescription className="text-[12px]">{fmtDate(c.date)}</CardDescription>
                  </div>
                </div>
                <Badge variant={statusVariant[c.status] ?? "secondary"} dot size="sm">{capitalize(c.status)}</Badge>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {c.description && <p className="text-[13px] leading-snug text-muted-foreground">{c.description}</p>}

                <div className="relative flex h-20 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted/40">
                  {c.hasReceipt ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-success/10 px-2 py-1 text-[11px] font-medium text-success">
                      <FileText className="h-3.5 w-3.5" /> Receipt attached
                    </span>
                  ) : (
                    <div className="flex flex-col items-center gap-1 text-muted-foreground">
                      <FileText className="h-5 w-5" />
                      <span className="text-[11px]">No receipt attached</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <Badge variant={categoryVariant(c.categoryCode)} size="sm">{c.category}</Badge>
                  <span className="tabular-nums text-lg font-semibold text-foreground">{money(c.amount ?? 0, c.currencySymbol ?? baseCurrency.symbol)}</span>
                </div>
              </CardContent>
              <CardFooter className="justify-end">
                <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => openActionById("create-expense")}>
                  View details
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
  const baseCurrency = useBaseCurrency();
  const breakdownColumns: Column<{ name: string; value: number; fill: string }>[] = [
    {
      key: "name",
      header: "Category",
      sticky: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.fill }} />
          <span className="font-medium text-foreground">{r.name}</span>
        </div>
      ),
      width: "minmax(180px, 1fr)",
    },
    {
      key: "value",
      header: "Spend",
      align: "right",
      sortValue: (r) => r.value,
      cell: (r) => <span className="tabular-nums font-medium text-foreground">{money(r.value, baseCurrency.symbol)}</span>,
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

  if (categoryDist.length === 0) {
    return <EmptyState icon={Receipt} title="No spend data yet" description="Submit expense claims to see category breakdowns here." />;
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-3">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Spend by Category</CardTitle>
            <CardDescription>Live data · all employees</CardDescription>
          </div>
          <Badge variant="info" dot>{money(totalSpend, baseCurrency.symbol)} total</Badge>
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
                  formatter={(v: number) => [money(v, baseCurrency.symbol), "Spend"]}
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
/*  Categories — real ExpenseCategory master data.                     */
/*  Per-category limits/enforcement are not modeled in this schema —   */
/*  this tab is informational, listing the categories claims can use.  */
/* ------------------------------------------------------------------ */

function Categories({ categories }: { categories: ExpenseCategoryOption[] }) {
  if (categories.length === 0) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  return (
    <>
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
        <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Expense categories</p>
              <p className="text-[13px] text-muted-foreground">Claims are filed against one of these categories</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((c) => {
          const Icon = categoryIcon(c.code);
          return (
            <Card key={c.id}>
              <CardHeader className="flex-row items-center gap-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${categoryVariant(c.code) === "secondary" ? "bg-secondary text-foreground ring-border" : "bg-primary/10 text-primary ring-primary/15"}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-[15px]">{c.name}</CardTitle>
                  <CardDescription className="text-xs">{c.isActive ? "Active" : "Inactive"}</CardDescription>
                </div>
              </CardHeader>
            </Card>
          );
        })}
      </div>
    </>
  );
}
