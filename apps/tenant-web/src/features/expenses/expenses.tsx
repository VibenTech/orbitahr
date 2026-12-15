"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { Column } from "@/components/shared/data-table";
import { openActionById, openEditSheet, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete } from "@/services/crud-dispatcher";
import { settleAll, stillToDecide } from "@/lib/orbita/change-status";
import { useCan, useCanExport } from "@/hooks/use-permission";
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
  ExternalLink,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Pencil,
  type LucideIcon,
} from "lucide-react";
import { useExpenses } from "@/hooks/use-entities";
import { cn } from "@/lib/utils";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import { formatCurrency } from "@/lib/format-currency";
import { expensesApi, type ExpenseCategoryOption } from "@/lib/api/expenses";
import { expenseCategoryService } from "@/services/crud";
import { useActiveWorkspaceId, useAuthStore } from "@/lib/stores/auth-store";
import { useCanDecide } from "@/hooks/use-can-decide";
import type { Expense } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                     */
/* ------------------------------------------------------------------ */

const money = (n: number, symbol = "$") => formatCurrency(n, symbol);

/**
 * Claims can be in different currencies and the workspace keeps no live
 * exchange rates, so totals are kept per currency ("$2,495.50 + ₨4,500")
 * rather than added up as if every amount were in the base currency.
 */
/** A stored receipt is kept as an object key; it is served through the authenticated file proxy. */
function receiptHref(key: string): string {
  return /^(https?:)?\/\//.test(key) || key.startsWith("/") ? key : `/api/uploads/${key}`;
}

function moneyByCurrency(rows: Expense[], base: { symbol: string; code: string }): string {
  const byCode = new Map<string, { symbol: string; sum: number }>();
  for (const r of rows) {
    const code = r.currency || base.code;
    const entry = byCode.get(code) ?? { symbol: r.currencySymbol || (code === base.code ? base.symbol : `${code} `), sum: 0 };
    entry.sum += r.amount ?? 0;
    byCode.set(code, entry);
  }
  if (byCode.size === 0) return money(0, base.symbol);
  return [...byCode.entries()]
    .sort(([a], [b]) => (a === base.code ? -1 : b === base.code ? 1 : a.localeCompare(b)))
    .map(([, v]) => money(v.sum, v.symbol))
    .join(" + ");
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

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
  const canExport = useCanExport("expense");
  const user = useAuthStore((s) => s.user);
  const workspaceId = useActiveWorkspaceId();
  const baseCurrency = useBaseCurrency();

  // ─── TanStack Query data ────────────────────────────────────
  const { items: expenses, isLoading, error: expenseError, refetch: refetchExpenses } = useExpenses();
  const { data: categories = [], refetch: refetchCategories } = useQuery<ExpenseCategoryOption[]>({
    queryKey: ["expense-categories", workspaceId],
    queryFn: async () => {
      const response = await expensesApi.listCategories();
      if (!response.success || !response.data) {
        throw new Error(response.error || response.message || "Failed to load expense categories");
      }
      return response.data;
    },
    enabled: Boolean(workspaceId),
  });

  // ─── KPI stats (computed from live data) ─────────────────────
  const pendingCount = expenses.filter((e) => e.status === "pending").length;
  const approvedCount = expenses.filter((e) => e.status === "approved" || e.status === "reimbursed").length;
  const rejectedCount = expenses.filter((e) => e.status === "rejected").length;

  // Rejected claims were never spent, so they stay out of the totals.
  const countedExpenses = React.useMemo(() => (expenses as Expense[]).filter((e) => e.status !== "rejected"), [expenses]);

  // ─── Derived: category distribution from live data ───────────
  const categoryDist = React.useMemo(() => {
    // One row per category and currency: amounts in different currencies never add up.
    const map = new Map<string, { name: string; value: number; code: string; currency: string; symbol: string }>();
    for (const e of countedExpenses) {
      const code = e.categoryCode ?? "other";
      const currency = e.currency || baseCurrency.code;
      const key = `${code}|${currency}`;
      map.set(key, {
        name: e.category ?? capitalize(code),
        value: (map.get(key)?.value ?? 0) + (e.amount ?? 0),
        code,
        currency,
        symbol: e.currencySymbol || (currency === baseCurrency.code ? baseCurrency.symbol : `${currency} `),
      });
    }
    const fills: Record<string, string> = {
      travel: "var(--info)",
      meals: "var(--warning)",
      equipment: "var(--success)",
      training: "var(--primary)",
      software: "var(--destructive)",
      other: "var(--muted-foreground)",
    };
    return Array.from(map.values()).map((d) => ({ ...d, fill: fills[d.code] ?? fills.other }));
  }, [countedExpenses, baseCurrency.code, baseCurrency.symbol]);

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
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("expenses", expenses)}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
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
        <StatCard label="Total spend" value={moneyByCurrency(countedExpenses, baseCurrency)} icon={Wallet} tone="primary" />
      </div>

      <Tabs defaultValue="claims" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="claims">Claims</TabsTrigger>
          <TabsTrigger value="mine">My Expenses</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="policies">Categories</TabsTrigger>
        </TabsList>

        <TabsContent value="claims" className="space-y-4">
          <ClaimsTable items={expenses as Expense[]} isLoading={isLoading} isError={!!expenseError} onRetry={refetchExpenses} />
        </TabsContent>

        <TabsContent value="mine" className="space-y-4">
          <MyExpenses items={myClaims} isLoading={isLoading} />
        </TabsContent>

        <TabsContent value="reports" className="space-y-4">
          <Reports categoryDist={categoryDist} totalLabel={moneyByCurrency(countedExpenses, baseCurrency)} />
        </TabsContent>

        <TabsContent value="policies" className="space-y-4">
          <Categories categories={categories} onRefresh={() => { void refetchCategories(); }} />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Claims table                                                        */
/* ------------------------------------------------------------------ */

function ClaimsTable({ items, isLoading, isError, onRetry }: { items: Expense[]; isLoading: boolean; isError?: boolean; onRetry?: () => void }) {
  const canExport = useCanExport("expense");
  const queryClient = useQueryClient();
  const baseCurrency = useBaseCurrency();
  const canApproveExpense = useCan("expense", "approve");
  const canDeleteExpense = useCan("expense", "delete");
  const canDecide = useCanDecide();
  const canEditExpense = useCan("expense", "edit");
  const decide = async (ids: string[], decision: "approved" | "rejected" | "reimbursed") => {
    const call = { approved: expensesApi.approve, rejected: expensesApi.reject, reimbursed: expensesApi.reimburse }[decision];
    await settleAll(ids, call, decision);
    for (const key of ["expenses", "dashboard"]) queryClient.invalidateQueries({ queryKey: [key] });
  };
  const myEmployeeId = useAuthStore((s) => s.user?.employeeId);
  const [selectedClaim, setSelectedClaim] = React.useState<Expense | null>(null);

  const columns: Column<Expense>[] = [
    {
      key: "employeeName",
      header: "Employee",
      sticky: true,
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.employeeName} size="sm" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground">{r.employeeName}</span>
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
          {r.status === "pending" && canApproveExpense && canDecide(r.employeeId) && (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Approve"
                className="text-success hover:text-success hover:bg-success/10"
                onClick={() => decide([r.id], "approved")}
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
                    onConfirm: () => decide([r.id], "rejected"),
                  })
                }
              >
                <X className="h-4 w-4" />
              </Button>
            </>
          )}
          {r.status === "approved" && canApproveExpense && canDecide(r.employeeId) && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Mark reimbursed"
              className="text-primary hover:text-primary hover:bg-primary/10"
              onClick={() => decide([r.id], "reimbursed")}
            >
              <Banknote className="h-4 w-4" />
            </Button>
          )}
          <EntityRowActions
            entity="expenses" module="expense"
            id={r.id}
            name={`${r.employeeName} ${r.category} claim`}
            editActionId={r.status === "pending" ? "create-expense" : undefined}
            ownOpenRequest={r.status === "pending" && !!myEmployeeId && r.employeeId === myEmployeeId}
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
        description="Expense claims appear here as soon as they are submitted."
        primaryLabel="New claim"
        primaryAction={() => openActionById("create-expense")}
      />
    );
  }

  return (
    <>
      <DataTable
        columns={columns}
        data={items}
        isError={isError}
        onRetry={onRetry}
        getRowId={(r) => r.id}
        onRowClick={(r) => setSelectedClaim(r)}
        searchPlaceholder="Search by employee, merchant, ID..."
        searchKeys={["employeeName", "merchant", "id", "category", "status"]}
        defaultSort={{ key: "date", dir: "desc" }}
        pageSize={12}
        bulkActions={[
          ...(canApproveExpense
            ? [
                {
                  label: "Approve",
                  icon: Check,
                  variant: "default" as const,
                  onClick: (sel: Expense[]) => decide(stillToDecide(sel, canDecide).map((r) => r.id), "approved"),
                },
                {
                  label: "Reject",
                  icon: X,
                  variant: "destructive" as const,
                  onClick: (sel: Expense[]) => {
                    const open = stillToDecide(sel, canDecide);
                    if (open.length === 0) return;
                    openConfirm({
                      title: `Reject ${open.length} expense claim${open.length > 1 ? "s" : ""}?`,
                      description: "Employees will be notified.",
                      tone: "destructive",
                      confirmLabel: "Reject",
                      onConfirm: () => decide(open.map((r) => r.id), "rejected"),
                    });
                  },
                },
              ]
            : []),
          ...(canExport ? [{ label: "Export", icon: Download, variant: "outline" as const, onClick: (sel: Expense[]) => quickExport("expenses", sel) }] : []),
          ...(canDeleteExpense
            ? [
                {
                  label: "Delete",
                  variant: "destructive" as const,
                  onClick: (sel: Expense[]) => performBulkDelete("expenses", sel.map((r) => r.id)),
                },
              ]
            : []),
        ]}
        caption="Expense claims"
      />

      <ExpenseDetailModal claim={selectedClaim} onClose={() => setSelectedClaim(null)} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  My expenses                                                         */
/* ------------------------------------------------------------------ */

function MyExpenses({ items, isLoading }: { items: Expense[]; isLoading: boolean }) {
  const baseCurrency = useBaseCurrency();
  const [selectedClaim, setSelectedClaim] = React.useState<Expense | null>(null);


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
                <span className="tabular-nums font-medium text-success">{moneyByCurrency(items.filter((c) => c.status === "approved" || c.status === "reimbursed"), baseCurrency)}</span> · Pending{" "}
                <span className="tabular-nums font-medium text-warning">{moneyByCurrency(items.filter((c) => c.status === "pending"), baseCurrency)}</span> · Total{" "}
                <span className="tabular-nums font-medium text-foreground">{moneyByCurrency(items, baseCurrency)}</span>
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
            <Card key={c.id} interactive onClick={() => setSelectedClaim(c)}>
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
                <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={(e) => { e.stopPropagation(); setSelectedClaim(c); }}>
                  View details
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <ExpenseDetailModal claim={selectedClaim} onClose={() => setSelectedClaim(null)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Expense detail modal                                                */
/* ------------------------------------------------------------------ */

function ExpenseDetailModal({ claim, onClose }: { claim: Expense | null; onClose: () => void }) {
  const baseCurrency = useBaseCurrency();
  if (!claim) return null;

  const categoryGlyph = React.createElement(categoryIcon(claim.categoryCode), { className: "h-5 w-5" });

  return (
    <Dialog open={!!claim} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              {categoryGlyph}
            </div>
            <div>
              <DialogTitle className="text-lg">{claim.merchant ?? claim.category}</DialogTitle>
              <DialogDescription className="text-xs">Filed on {fmtDate(claim.date)} by {claim.employeeName}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4 rounded-lg bg-muted/40 p-4 border border-border">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Claim Amount</span>
              <p className="tabular-nums text-xl font-semibold text-foreground mt-0.5">
                {money(claim.amount ?? 0, claim.currencySymbol ?? baseCurrency.symbol)}
              </p>
            </div>
            <div>
              <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Status</span>
              <div className="mt-1">
                <Badge variant={statusVariant[claim.status] ?? "secondary"} dot>
                  {capitalize(claim.status)}
                </Badge>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-xs text-muted-foreground">Category</span>
              <p className="font-medium text-foreground">{claim.category}</p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Project</span>
              <p className="font-medium text-foreground">{claim.project ?? "General / Unassigned"}</p>
            </div>
          </div>

          {claim.description && (
            <div>
              <span className="text-xs text-muted-foreground">Business Purpose / Description</span>
              <p className="mt-1 rounded-md bg-muted/30 p-3 text-xs leading-relaxed text-foreground border border-border/60">
                {claim.description}
              </p>
            </div>
          )}

          <div>
            <span className="text-xs text-muted-foreground">Receipt File</span>
            <div className="mt-1 flex items-center justify-between rounded-lg border border-border p-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                <span className="text-xs font-medium text-foreground">
                  {claim.hasReceipt ? "Receipt Attached" : "No receipt attached"}
                </span>
              </div>
              {claim.receiptUrl ? (
                <Button variant="outline" size="sm" className="gap-1 text-xs" asChild>
                  <a href={receiptHref(claim.receiptUrl)} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" /> View Receipt
                  </a>
                </Button>
              ) : claim.hasReceipt ? (
                <Badge variant="success" size="sm">Confirmed</Badge>
              ) : null}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/*  Reports                                                             */
/* ------------------------------------------------------------------ */

type CategorySpend = { name: string; value: number; fill: string; currency: string; symbol: string };

function Reports({ categoryDist, totalLabel }: { categoryDist: CategorySpend[]; totalLabel: string }) {
  const baseCurrency = useBaseCurrency();
  // The workspace currency leads, then the rest by code.
  const currencies = [...new Set(categoryDist.map((d) => d.currency))].sort((a, b) =>
    a === baseCurrency.code ? -1 : b === baseCurrency.code ? 1 : a.localeCompare(b),
  );
  const breakdownColumns: Column<CategorySpend>[] = [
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
      cell: (r) => <span className="tabular-nums font-medium text-foreground">{money(r.value, r.symbol)}</span>,
      width: "130px",
    },
    {
      key: "share",
      header: "Share",
      align: "right",
      cell: (r) => {
        const total = categoryDist.reduce((s, d) => (d.currency === r.currency ? s + d.value : s), 0);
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


  if (categoryDist.length === 0) {
    return <EmptyState icon={Receipt} title="No spend data yet" description="Submit expense claims to see category breakdowns here." />;
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-3">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Spend by Category</CardTitle>
            <CardDescription>{currencies.length > 1 ? "Every claim you can see, one chart per currency" : "Every claim you can see"}</CardDescription>
          </div>
          <Badge variant="info" dot>{totalLabel} total</Badge>
        </CardHeader>
        <CardContent>
          <div className={cn("grid grid-cols-1 gap-6", currencies.length > 1 && "lg:grid-cols-2")}>
            {currencies.map((currency) => {
              const rows = categoryDist.filter((d) => d.currency === currency);
              return (
                <div key={currency}>
                  {currencies.length > 1 && <p className="mb-2 text-[13px] font-medium text-muted-foreground">{currency}</p>}
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={rows} margin={{ left: -16, right: 8, top: 8 }}>
                        <defs>
                          {rows.map((d, i) => (
                            <linearGradient key={i} id={`bar-${currency}-${i}`} x1="0" y1="0" x2="0" y2="1">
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
                          formatter={(v: number) => [money(v, rows[0]?.symbol ?? baseCurrency.symbol), "Spend"]}
                        />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={56}>
                          {rows.map((d, i) => (
                            <Cell key={i} fill={`url(#bar-${currency}-${i})`} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="lg:col-span-3">
        <DataTable
          columns={breakdownColumns}
          data={[...categoryDist].sort((a, b) => b.value - a.value)}
          getRowId={(r) => `${r.name}|${r.currency}`}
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
/*  Categories — master expense categories management                   */
/* ------------------------------------------------------------------ */

function Categories({ categories, onRefresh }: { categories: ExpenseCategoryOption[]; onRefresh: () => void }) {
  const canEditSettings = useCan("settings", "edit");

  const handleToggleActive = async (c: ExpenseCategoryOption) => {
    try {
      await expenseCategoryService.update(c.id, { isActive: !c.isActive });
      toast.success(`Category "${c.name}" ${!c.isActive ? "activated" : "deactivated"}`);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update category");
    }
  };

  const handleDeleteCategory = (c: ExpenseCategoryOption) => {
    openConfirm({
      title: `Delete category "${c.name}"?`,
      description: "Employees will no longer be able to file new claims under this category.",
      tone: "destructive",
      confirmLabel: "Delete category",
      onConfirm: async () => {
        try {
          await expenseCategoryService.remove(c.id);
          toast.success(`Category "${c.name}" deleted`);
          onRefresh();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Failed to delete category");
        }
      },
    });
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
              <p className="text-sm font-semibold text-foreground">Expense categories</p>
              <p className="text-[13px] text-muted-foreground">Manage category codes and active status for claim submissions</p>
            </div>
          </div>
          {canEditSettings && (
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-expense-category")}>
              <Plus className="h-4 w-4" /> New category
            </Button>
          )}
        </CardContent>
      </Card>

      {categories.length === 0 ? (
        <p className="py-16 text-center text-[13px] text-muted-foreground">
          No categories yet. Employees need at least one to submit a claim.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((c) => {
            const Icon = categoryIcon(c.code);
            return (
              <Card key={c.id}>
                <CardHeader className="flex-row items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${categoryVariant(c.code) === "secondary" ? "bg-secondary text-foreground ring-border" : "bg-primary/10 text-primary ring-primary/15"}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-[15px]">{c.name}</CardTitle>
                      <CardDescription className="text-xs font-mono">code: {c.code}</CardDescription>
                    </div>
                  </div>
                  <Badge variant={c.isActive ? "success" : "secondary"} dot size="sm">
                    {c.isActive ? "Active" : "Inactive"}
                  </Badge>
                </CardHeader>
                {canEditSettings && (
                  <CardFooter className="justify-end gap-1 border-t pt-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1 text-xs"
                      onClick={() => openEditSheet("create-expense-category", c.id, "expenseCategories", { title: `Edit ${c.name}` })}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button variant="ghost" size="sm" className="gap-1 text-xs" onClick={() => handleToggleActive(c)}>
                      {c.isActive ? <ToggleRight className="h-4 w-4 text-success" /> : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                      {c.isActive ? "Deactivate" : "Activate"}
                    </Button>
                    <Button variant="ghost" size="icon-sm" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDeleteCategory(c)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardFooter>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
