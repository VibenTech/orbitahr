"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { Column } from "@/components/shared/data-table";
import { cn } from "@/lib/utils";
import { openActionById, openEditSheet } from "@/lib/orbita/action-registry";
import { TaxBracketsDialog } from "@/features/payroll/tax-brackets-dialog";
import { StructuresTab } from "./structures-tab";
import { RunPayslipsDialog } from "./payslip-dialog";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performStatusChange } from "@/services/crud-dispatcher";
import { useCan } from "@/hooks/use-permission";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useDepartments, usePayroll, usePayrollComponents, useEmployeeCompensation, useTaxSchemes } from "@/hooks/use-entities";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import { formatCurrency, formatCurrencyCompact } from "@/lib/format-currency";
import { payrollApi } from "@/lib/api/payroll";
import type { PayrollRun, PayrollComponent, EmployeeCompensation, TaxScheme } from "@/types";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import {
  Wallet,
  Plus,
  Pencil,
  Download,
  CalendarDays,
  DollarSign,
  Users,
  TrendingUp,
  Check,
  XCircle,
  PlayCircle,
  Banknote,
  Percent,
  Sparkles,
  FileText,
  type LucideIcon,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

const money = (n: number, symbol = "$") => formatCurrency(n, symbol);

const compact = (n: number, symbol = "$") => formatCurrencyCompact(n, symbol);

const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const runStatusVariant: Record<string, "default" | "info" | "warning" | "success"> = {
  draft: "default",
  processing: "warning",
  approved: "info",
  paid: "success",
};
const runStatusLabels: Record<string, string> = { draft: "Draft", processing: "Processing", approved: "Approved", paid: "Paid" };

// PayrollRunType enum values are MONTHLY / OFF_CYCLE — lowercased by the API to "monthly" / "off_cycle".
const runTypeVariant: Record<string, "default" | "info"> = { monthly: "default", off_cycle: "info" };
const runTypeLabels: Record<string, string> = { monthly: "Monthly", off_cycle: "Off-cycle" };

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

/* ------------------------------------------------------------------ */
/*  Module                                                              */
/* ------------------------------------------------------------------ */

export function PayrollModule() {
  const baseCurrency = useBaseCurrency();
  const { items: runs, isLoading } = usePayroll();
  const rows = runs as PayrollRun[];
  const canExport = useCan("payroll", "export");
  const canCreate = useCan("payroll", "create");

  // Export acts on the most recent run — that's what the page's headline
  // figures describe, so exporting anything else would surprise the user. A
  // draft has no payslips yet, so there is nothing in it to export.
  const latestRun = rows.find((r) => r.status !== "draft");
  const [exporting, setExporting] = React.useState(false);
  const exportLatest = async () => {
    if (!latestRun) {
      toast.error("No payroll run to export");
      return;
    }
    setExporting(true);
    try {
      await payrollApi.exportRun(latestRun.id, latestRun.period);
      toast.success(`${latestRun.period} exported`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExporting(false);
    }
  };

  // The run still being worked on: one under way, else a draft waiting to start.
  const nextRun = rows.find((r) => r.status === "processing") ?? rows.find((r) => r.status === "draft");
  const activeNet = rows
    .filter((r) => r.status === "processing" || r.status === "approved")
    .reduce((s, r) => s + (r.netTotal || 0), 0);
  const processedEmployees = rows.length > 0 ? Math.max(...rows.map((r) => r.employeeCount || 0)) : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Payroll"
        description="Runs, salary and compensation"
        icon={<Wallet className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compensation" }, { label: "Payroll" }]}
        actions={
          <React.Fragment>
            {canExport && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={exportLatest}
                disabled={exporting || !latestRun}
              >
                <Download className="h-4 w-4" /> {exporting ? "Exporting..." : "Export"}
              </Button>
            )}
            {canCreate && <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-payroll-run")}>
              <Plus className="h-4 w-4" /> New run
            </Button>}
          </React.Fragment>
        }
      />

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Next Run"
          value={nextRun ? fmtDate(nextRun.runDate) : "—"}
          icon={CalendarDays}
          tone="primary"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{nextRun?.period ?? (canCreate ? "Schedule a run" : "None scheduled")}</span>
              <Badge variant={nextRun ? "info" : "secondary"} dot>{!nextRun ? "Idle" : nextRun.status === "draft" ? "Draft" : "Processing"}</Badge>
            </div>
          }
        />
        <StatCard label="Net to Pay" value={compact(activeNet, baseCurrency.symbol)} icon={DollarSign} tone="success" />
        <StatCard label="Processed" value={processedEmployees} icon={Users} tone="info" />
        <StatCard label="Total Runs" value={rows.length} icon={TrendingUp} tone="warning" />
      </div>

      <Tabs defaultValue="runs" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="runs">Runs</TabsTrigger>
          <TabsTrigger value="salary">Salary Details</TabsTrigger>
          <TabsTrigger value="structures">Structures</TabsTrigger>
          <TabsTrigger value="components">Components</TabsTrigger>
          <TabsTrigger value="tax">Tax</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="runs" className="space-y-4">
          <RunsTable runs={rows} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="salary" className="space-y-4">
          <SalaryTable />
        </TabsContent>
        <TabsContent value="structures" className="space-y-4">
          <StructuresTab />
        </TabsContent>
        <TabsContent value="components" className="space-y-4">
          <ComponentsGrid />
        </TabsContent>
        <TabsContent value="tax" className="space-y-4">
          <TaxView runs={rows} />
        </TabsContent>
        <TabsContent value="history" className="space-y-4">
          <HistoryView runs={rows} isLoading={isLoading} />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Runs table                                                          */
/* ------------------------------------------------------------------ */

function RunsTable({ runs, isLoading }: { runs: PayrollRun[]; isLoading: boolean }) {
  const queryClient = useQueryClient();
  const canCreate = useCan("payroll", "create");
  const baseCurrency = useBaseCurrency();
  const canEditPayroll = useCan("payroll", "edit");
  const canApprovePayroll = useCan("payroll", "approve");
  // The run whose payslips are open. `run.items` is already narrowed to what
  // the caller may see, so for an employee this is just their own slip.
  const [payslipsFor, setPayslipsFor] = React.useState<PayrollRun | null>(null);
  const generate = async (id: string, period: string) => {
    try {
      await payrollApi.generate(id);
      toast.success(`${period} generated`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to generate payroll run");
    }
    await queryClient.invalidateQueries({ queryKey: ["payroll"] });
  };

  const columns: Column<PayrollRun>[] = [
    {
      key: "period",
      header: "Period",
      sticky: true,
      sortValue: (r) => r.period ?? "",
      cell: (r) => (
        <span className="font-medium text-foreground">{r.period ?? "—"}</span>
      ),
      width: "minmax(140px, 1fr)",
    },
    {
      key: "type",
      header: "Type",
      sortValue: (r) => r.type ?? "",
      cell: (r) => <Badge variant={runTypeVariant[r.type] ?? "default"}>{runTypeLabels[r.type] ?? r.type}</Badge>,
      width: "120px",
    },
    {
      key: "employeeCount",
      header: "Employees",
      align: "right",
      sortValue: (r) => r.employeeCount ?? 0,
      cell: (r) => <span className="tabular-nums text-[13px] text-foreground">{(r.employeeCount ?? 0).toLocaleString()}</span>,
      width: "110px",
    },
    {
      key: "grossTotal",
      header: "Gross",
      align: "right",
      sortValue: (r) => r.grossTotal ?? 0,
      cell: (r) => <span className="tabular-nums text-[13px] text-foreground">{money(r.grossTotal ?? 0, r.currencySymbol ?? baseCurrency.symbol)}</span>,
      width: "130px",
    },
    {
      key: "deductionsTotal",
      header: "Deductions",
      align: "right",
      sortValue: (r) => r.deductionsTotal ?? 0,
      cell: (r) => <span className="tabular-nums text-destructive">−{money(r.deductionsTotal ?? 0, r.currencySymbol ?? baseCurrency.symbol)}</span>,
      width: "130px",
    },
    {
      key: "netTotal",
      header: "Net Pay",
      align: "right",
      sortValue: (r) => r.netTotal ?? 0,
      cell: (r) => <span className="tabular-nums font-semibold text-foreground">{money(r.netTotal ?? 0, r.currencySymbol ?? baseCurrency.symbol)}</span>,
      width: "130px",
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status ?? "",
      cell: (r) => <Badge variant={runStatusVariant[r.status] ?? "default"} dot>{runStatusLabels[r.status] ?? r.status}</Badge>,
      width: "130px",
    },
    {
      key: "runDate",
      header: "Run Date",
      sortValue: (r) => r.runDate ?? "",
      cell: (r) => <span className="tabular-nums text-[13px] text-foreground">{fmtDate(r.runDate ?? "")}</span>,
      width: "130px",
    },
    {
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {(r.items?.length ?? 0) > 0 && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="View payslips"
              onClick={() => setPayslipsFor(r)}
            >
              <FileText className="h-4 w-4" />
            </Button>
          )}
          {r.status === "draft" && canEditPayroll && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Generate payslips"
              className="text-primary hover:text-primary hover:bg-primary/10"
              onClick={() => generate(r.id, r.period)}
            >
              <PlayCircle className="h-4 w-4" />
            </Button>
          )}
          {r.status === "processing" && (
            <>
              {canApprovePayroll && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Approve run"
                  className="text-success hover:text-success hover:bg-success/10"
                  onClick={async () => {
                    try {
                      await performStatusChange("payroll", r.id, "approved");
                      toast.success(`${r.period} approved ✓`);
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Failed to approve");
                    }
                  }}
                >
                  <Check className="h-4 w-4" />
                </Button>
              )}
              {canEditPayroll && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Reopen run"
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={() =>
                    openConfirm({
                      title: `Reopen ${r.period} for edits?`,
                      description: "This reverts the run to draft, discarding generated payslips on next regeneration.",
                      tone: "destructive",
                      confirmLabel: "Reopen",
                      onConfirm: async () => {
                        try {
                          await performStatusChange("payroll", r.id, "draft");
                          toast.success(`${r.period} reopened`);
                        } catch (e) {
                          toast.error(e instanceof Error ? e.message : "Failed to reopen run");
                        }
                      },
                    })
                  }
                >
                  <XCircle className="h-4 w-4" />
                </Button>
              )}
            </>
          )}
          {r.status === "approved" && canApprovePayroll && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Mark paid"
              className="text-success hover:text-success hover:bg-success/10"
              onClick={() =>
                openConfirm({
                  title: `Mark ${r.period} as paid?`,
                  description: `${money(r.netTotal ?? 0, r.currencySymbol ?? baseCurrency.symbol)} for ${r.employeeCount ?? 0} people. A paid run is final and can't be reopened.`,
                  confirmLabel: "Mark paid",
                  onConfirm: async () => {
                    try {
                      await performStatusChange("payroll", r.id, "paid");
                      toast.success(`${r.period} marked paid`);
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Failed to mark paid");
                    }
                  },
                })
              }
            >
              <Banknote className="h-4 w-4" />
            </Button>
          )}
          <EntityRowActions entity="payroll" module="payroll" id={r.id} name={r.period ?? r.id} editActionId={r.status === "draft" ? "create-payroll-run" : undefined} />
        </div>
      ),
      width: "120px",
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }
  if (runs.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title="No payroll runs"
        description="Start a new payroll cycle to process employee payslips."
        {...(canCreate ? { primaryLabel: "New run", primaryAction: () => openActionById("create-payroll-run") } : {})}
      />
    );
  }

  return (
    <>
    <DataTable
      columns={columns}
      data={runs}
      getRowId={(r) => r.id}
      onRowClick={(r) => setPayslipsFor(r)}
      searchPlaceholder="Search by period, status..."
      searchKeys={[(r) => r.period, (r) => r.id, (r) => r.status, (r) => r.type]}
      defaultSort={{ key: "runDate", dir: "desc" }}
      pageSize={8}
      stickyFirstColumn
      bulkActions={[
        {
          label: "Export",
          icon: Download,
          variant: "outline",
          // One CSV per selected run — the API exports a run at a time, since a
          // payslip only means anything in the context of its period.
          onClick: async (selected) => {
            for (const run of selected) {
              try {
                await payrollApi.exportRun(run.id, run.period);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : `Failed to export ${run.period}`);
                return;
              }
            }
            toast.success(`Exported ${selected.length} run${selected.length === 1 ? "" : "s"}`);
          },
        },
      ]}
      caption="Payroll runs"
    />

    <RunPayslipsDialog
      run={payslipsFor}
      symbol={payslipsFor?.currencySymbol ?? baseCurrency.symbol}
      open={!!payslipsFor}
      onOpenChange={(o) => !o && setPayslipsFor(null)}
    />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Salary details — real EmployeeCompensation records                 */
/* ------------------------------------------------------------------ */

function SalaryTable() {
  const baseCurrency = useBaseCurrency();
  const canSetPay = useCan("payroll", "edit");
  const { items, isLoading } = useEmployeeCompensation();
  const current = React.useMemo(
    () => (items as EmployeeCompensation[]).filter((c) => !c.effectiveTo && c.employeeStatus !== "TERMINATED"),
    [items],
  );
  const { items: departments } = useDepartments();
  const deptName = React.useMemo(() => new Map(departments.map((d) => [d.id, d.name])), [departments]);
  const [dept, setDept] = React.useState<string>("all");

  const depts = React.useMemo(() => {
    const set = new Set(current.map((c) => c.departmentId).filter(Boolean) as string[]);
    return ["all", ...Array.from(set)];
  }, [current]);

  const filtered = dept === "all" ? current : current.filter((c) => c.departmentId === dept);

  const columns: Column<EmployeeCompensation>[] = [
    {
      key: "employeeName",
      header: "Employee",
      sticky: true,
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.employeeName} size="sm" />
          <span className="truncate font-medium text-foreground">{r.employeeName}</span>
        </div>
      ),
      width: "minmax(200px, 1.2fr)",
    },
    {
      key: "structureName",
      header: "Structure",
      sortValue: (r) => r.structureName ?? "",
      cell: (r) => (r.structureName ? <Badge variant="secondary">{r.structureName}</Badge> : <span className="text-muted-foreground">—</span>),
      width: "160px",
    },
    {
      key: "baseSalary",
      header: "Base Salary",
      align: "right",
      sortValue: (r) => r.baseSalary,
      cell: (r) => <span className="tabular-nums font-semibold text-foreground">{money(r.baseSalary, r.currencySymbol ?? baseCurrency.symbol)}</span>,
      width: "140px",
    },
    {
      key: "payFrequency",
      header: "Frequency",
      sortValue: (r) => r.payFrequency,
      cell: (r) => <span className="text-[13px] text-foreground">{capitalize((r.payFrequency as string).replace("_", " ").toLowerCase())}</span>,
      width: "130px",
    },
    {
      key: "effectiveFrom",
      header: "Effective",
      sortValue: (r) => r.effectiveFrom,
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{fmtDate(r.effectiveFrom)}</span>,
      width: "130px",
    },
    {
      key: "reason",
      header: "Reason",
      sortValue: (r) => r.reason ?? "",
      cell: (r) => <span className="text-[13px] text-muted-foreground">{r.reason ?? "—"}</span>,
      width: "minmax(140px, 1fr)",
    },
    {
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions entity="employeeCompensation" module="payroll" id={r.id} name={r.employeeName} editActionId="create-employee-compensation" />
        </div>
      ),
      width: "72px",
    },
  ];

  const deptToolbar = depts.length > 1 && (
    <div className="flex flex-wrap items-center gap-1.5">
      {depts.map((d) => (
        <button
          key={d}
          onClick={() => setDept(d)}
          className={cn(
            "rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors",
            dept === d ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground",
          )}
        >
          {d === "all" ? "All depts" : deptName.get(d) ?? "Unknown"}
        </button>
      ))}
    </div>
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }
  if (filtered.length === 0) {
    return (
      <EmptyState
        icon={DollarSign}
        title="No compensation records"
        description="Assign a base salary and structure to an employee to see it here."
        primaryLabel={canSetPay ? "Set compensation" : undefined}
        primaryAction={canSetPay ? () => openActionById("create-employee-compensation") : undefined}
      />
    );
  }

  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Active compensation · {filtered.length} {filtered.length === 1 ? "employee" : "employees"}</p>
              <p className="text-[13px] text-muted-foreground">
                Avg base salary{" "}
                <span className="tabular-nums font-medium text-foreground">
                  {money(Math.round(filtered.reduce((s, r) => s + r.baseSalary, 0) / Math.max(filtered.length, 1)), baseCurrency.symbol)}
                </span>
              </p>
            </div>
          </div>
          {canSetPay && (
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-employee-compensation")}>
              <Plus className="h-4 w-4" /> Set compensation
            </Button>
          )}
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={filtered}
        getRowId={(r) => r.id}
        searchPlaceholder="Search by employee name..."
        searchKeys={[(r) => r.employeeName]}
        defaultSort={{ key: "baseSalary", dir: "desc" }}
        pageSize={14}
        stickyFirstColumn
        // No bulk export here: there is no compensation export endpoint, and the
        // previous button only faked a download. Payslip data is exported per
        // run from the Runs tab, which is a real, row-scoped CSV.
        toolbar={deptToolbar || undefined}
        caption="Employee compensation"
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Components grid — real PayrollComponent master data                */
/* ------------------------------------------------------------------ */

const COMPONENT_TYPE_TONE: Record<string, string> = {
  EARNING: "bg-success/10 text-success ring-success/20",
  DEDUCTION: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
  TAX: "bg-destructive/10 text-destructive ring-destructive/20",
  EMPLOYER_CONTRIBUTION: "bg-info/10 text-info ring-info/20",
};
const COMPONENT_ICON: Record<string, LucideIcon> = {
  EARNING: Wallet,
  DEDUCTION: Percent,
  TAX: Percent,
  EMPLOYER_CONTRIBUTION: Sparkles,
};

function ComponentsGrid() {
  const baseCurrency = useBaseCurrency();
  const { items, isLoading } = usePayrollComponents();
  const canEdit = useCan("settings", "edit");
  const components = items as PayrollComponent[];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }
  if (components.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title="No pay components"
        description="Define pay heads (Basic, HRA, Income Tax, …) to assemble into salary structures."
        primaryLabel={canEdit ? "New component" : undefined}
        primaryAction={canEdit ? () => openActionById("create-payroll-component") : undefined}
      />
    );
  }

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex justify-end">
          <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-payroll-component")}>
            <Plus className="h-4 w-4" /> New component
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {components.map((c) => {
        const Icon = COMPONENT_ICON[c.type] ?? Wallet;
        const formula =
          c.calcType === "FIXED" ? (c.defaultAmount ? `Fixed ${money(c.defaultAmount, baseCurrency.symbol)}` : "Fixed (per structure)") :
          c.calcType === "PERCENT_OF_BASE" ? `${c.defaultPercent ?? 0}% of Basic` :
          c.calcType === "PROGRESSIVE" ? "Progressive (tax scheme)" :
          "Formula";
        return (
          <Card key={c.id} interactive>
            <CardHeader className="flex-row items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", COMPONENT_TYPE_TONE[c.type] ?? "bg-secondary text-foreground ring-border")}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-[15px]">{c.name}</CardTitle>
                  <CardDescription className="text-xs">{capitalize(c.type.replace(/_/g, " ").toLowerCase())}</CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Badge variant="outline" size="sm">{c.taxable ? "Taxable" : "Non-taxable"}</Badge>
                {canEdit && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${c.name}`} onClick={() => openEditSheet("create-payroll-component", c.id, "payrollComponents")}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Formula</span>
                  <code className="font-mono text-[12px] text-foreground">{formula}</code>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Tax view — real TaxScheme brackets + latest run's TAX lines        */
/* ------------------------------------------------------------------ */

interface TaxLineRow {
  id: string;
  employeeId: string;
  name: string;
  gross: number;
  tax: number;
  net: number;
  currencySymbol: string | null;
}

function TaxView({ runs }: { runs: PayrollRun[] }) {
  const baseCurrency = useBaseCurrency();
  const { items: schemes, isLoading } = useTaxSchemes();
  const canEditTax = useCan("payroll", "edit");
  const [editingTax, setEditingTax] = React.useState(false);
  const scheme = (schemes as TaxScheme[])[0];

  // Latest generated run supplies the real per-employee tax breakdown.
  const latestRun = React.useMemo(
    () => runs.filter((r) => r.status !== "draft").sort((a, b) => new Date(b.runDate).getTime() - new Date(a.runDate).getTime())[0],
    [runs],
  );
  const taxRows: TaxLineRow[] = React.useMemo(() => {
    if (!latestRun?.items) return [];
    return latestRun.items.map((item) => {
      const taxAmount = (item.components ?? [])
        .filter((c) => c.componentType === "TAX")
        .reduce((s, c) => s + c.amount, 0);
      return { id: item.id, employeeId: item.employeeId, name: item.employeeName, gross: item.grossPay, tax: taxAmount, net: item.netPay, currencySymbol: latestRun.currencySymbol ?? null };
    });
  }, [latestRun]);

  const taxColumns: Column<TaxLineRow>[] = [
    {
      key: "name",
      header: "Employee",
      sticky: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.name} size="sm" />
          <span className="font-medium text-foreground">{r.name}</span>
        </div>
      ),
      width: "minmax(180px, 1fr)",
    },
    {
      key: "gross",
      header: "Gross",
      align: "right",
      sortValue: (r) => r.gross,
      cell: (r) => <span className="tabular-nums text-foreground">{money(r.gross, r.currencySymbol ?? baseCurrency.symbol)}</span>,
      width: "130px",
    },
    {
      key: "tax",
      header: "Tax withheld",
      align: "right",
      sortValue: (r) => r.tax,
      cell: (r) => <span className="tabular-nums text-destructive">−{money(r.tax, r.currencySymbol ?? baseCurrency.symbol)}</span>,
      width: "130px",
    },
    {
      key: "net",
      header: "Net Pay",
      align: "right",
      sortValue: (r) => r.net,
      cell: (r) => <span className="tabular-nums font-semibold text-foreground">{money(r.net, r.currencySymbol ?? baseCurrency.symbol)}</span>,
      width: "130px",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Percent className="h-4 w-4 text-primary" /> Tax Brackets
            </CardTitle>
            <CardDescription className="mt-1">{scheme ? scheme.name : "No tax scheme configured"}</CardDescription>
          </div>
          {canEditTax && !isLoading && (
            <Button variant="outline" size="sm" onClick={() => setEditingTax(true)}>
              {scheme ? "Edit brackets" : "Set up brackets"}
            </Button>
          )}
          <TaxBracketsDialog scheme={scheme} symbol={baseCurrency.symbol} open={editingTax} onOpenChange={setEditingTax} />
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : !scheme || scheme.brackets.length === 0 ? (
            <p className="py-4 text-center text-[13px] text-muted-foreground">No tax brackets configured yet.</p>
          ) : (
            scheme.brackets.map((b, i) => (
              <div key={b.id} className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums"
                    style={{ background: `oklch(${0.7 - i * 0.05} 0.16 ${255 - i * 10})`, color: "white" }}
                  >
                    {i + 1}
                  </div>
                  <div>
                    <p className="text-[13px] font-medium text-foreground">{b.ratePercent}%</p>
                    <p className="tabular-nums text-[11px] text-muted-foreground">
                      {b.upperBound
                        ? `${compact(b.lowerBound, baseCurrency.symbol)} – ${compact(b.upperBound, baseCurrency.symbol)}`
                        : `${compact(b.lowerBound, baseCurrency.symbol)}+`}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <div className="lg:col-span-2">
        {taxRows.length === 0 ? (
          <EmptyState icon={Percent} title="No tax breakdown yet" description="Generate a payroll run to see per-employee tax withholding here." />
        ) : (
          <DataTable
            columns={taxColumns}
            data={taxRows}
            getRowId={(r) => r.id}
            searchPlaceholder="Search employees..."
            searchKeys={[(r) => r.name]}
            defaultSort={{ key: "gross", dir: "desc" }}
            pageSize={8}
            caption={`Per-employee tax breakdown — ${latestRun?.period ?? ""}`}
          />
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  History view                                                        */
/* ------------------------------------------------------------------ */

const TYPE_DIST_FILLS = ["oklch(0.55 0.18 255)", "oklch(0.74 0.16 75)"];

function HistoryView({ runs, isLoading }: { runs: PayrollRun[]; isLoading: boolean }) {
  const baseCurrency = useBaseCurrency();
  const paidRuns = runs.filter((r) => r.status === "paid");

  const runTrend = React.useMemo(() => {
    return paidRuns
      .slice()
      .sort((a, b) => new Date(a.runDate).getTime() - new Date(b.runDate).getTime())
      .map((r) => ({ m: r.period ?? fmtDate(r.runDate), gross: Math.round((r.grossTotal ?? 0) / 1000), net: Math.round((r.netTotal ?? 0) / 1000) }));
  }, [paidRuns]);

  const runTypeDist = React.useMemo(() => {
    const byType = new Map<string, number>();
    for (const r of paidRuns) byType.set(r.type, (byType.get(r.type) ?? 0) + 1);
    return Array.from(byType.entries()).map(([name, value], i) => ({ name: runTypeLabels[name] ?? name, value, fill: TYPE_DIST_FILLS[i % TYPE_DIST_FILLS.length] }));
  }, [paidRuns]);

  const historyColumns: Column<PayrollRun>[] = [
    {
      key: "period",
      header: "Period",
      sortValue: (r) => r.period,
      cell: (r) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{r.period}</span>
        </div>
      ),
      width: "minmax(180px, 1fr)",
    },
    {
      key: "type",
      header: "Type",
      sortValue: (r) => r.type,
      cell: (r) => <Badge variant={runTypeVariant[r.type] ?? "default"}>{runTypeLabels[r.type] ?? r.type}</Badge>,
      width: "120px",
    },
    {
      key: "employeeCount",
      header: "Employees",
      align: "right",
      sortValue: (r) => r.employeeCount ?? 0,
      cell: (r) => <span className="tabular-nums">{(r.employeeCount ?? 0).toLocaleString()}</span>,
      width: "120px",
    },
    {
      key: "netTotal",
      header: "Net Pay",
      align: "right",
      sortValue: (r) => r.netTotal ?? 0,
      cell: (r) => <span className="tabular-nums font-semibold text-foreground">{money(r.netTotal ?? 0, r.currencySymbol ?? baseCurrency.symbol)}</span>,
      width: "130px",
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={runStatusVariant[r.status] ?? "default"} dot>{runStatusLabels[r.status] ?? r.status}</Badge>,
      width: "120px",
    },
    {
      key: "runDate",
      header: "Run Date",
      sortValue: (r) => r.runDate,
      cell: (r) => <span className="tabular-nums text-[13px] text-foreground">{fmtDate(r.runDate)}</span>,
      width: "140px",
    },
    {
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions entity="payroll" module="payroll" id={r.id} name={r.period} editActionId={r.status === "draft" ? "create-payroll-run" : undefined} />
        </div>
      ),
      width: "60px",
    },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Gross vs Net — paid runs</CardTitle>
          <CardDescription>Payroll run totals in $K</CardDescription>
        </CardHeader>
        <CardContent>
          {runTrend.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-muted-foreground">No paid runs yet.</p>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={runTrend} margin={{ left: -16, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="grossG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="netG" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.62 0.15 150)" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="oklch(0.62 0.15 150)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                  <Area type="monotone" dataKey="gross" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} fill="url(#grossG)" name="Gross ($K)" />
                  <Area type="monotone" dataKey="net" stroke="oklch(0.62 0.15 150)" strokeWidth={2.5} fill="url(#netG)" name="Net ($K)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : paidRuns.length === 0 ? (
            <EmptyState icon={Wallet} title="No paid runs yet" description="Completed payroll runs will appear here in the history archive." />
          ) : (
            <DataTable
              columns={historyColumns}
              data={paidRuns}
              getRowId={(r) => r.id}
              searchPlaceholder="Search history..."
              searchKeys={[(r) => r.period, (r) => r.id, (r) => r.type]}
              defaultSort={{ key: "runDate", dir: "desc" }}
              pageSize={8}
              caption="Past payroll runs"
            />
          )}
        </div>
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> Run Type Mix
            </CardTitle>
            <CardDescription>{paidRuns.length} paid runs</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={runTypeDist} dataKey="value" nameKey="name" innerRadius={48} outerRadius={72} paddingAngle={3} stroke="var(--card)" strokeWidth={2}>
                    {runTypeDist.map((d, i) => <Cell key={i} fill={d.fill} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-2 border-t border-border pt-3">
              {runTypeDist.length === 0 ? (
                <p className="text-[12px] text-muted-foreground">No paid runs yet.</p>
              ) : (
                runTypeDist.map((d) => (
                  <div key={d.name} className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} />
                      <span className="text-muted-foreground">{d.name}</span>
                    </span>
                    <span className="tabular-nums font-medium text-foreground">{d.value} runs</span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
