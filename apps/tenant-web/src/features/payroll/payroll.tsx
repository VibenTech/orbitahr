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
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions, RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { FilterPopover } from "@/components/shared/filter-popover";
import { performStatusChange } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import { usePayroll, useEmployees } from "@/hooks/use-entities";
import type { PayrollRun } from "@/types";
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
  Download,
  Settings2,
  CalendarDays,
  DollarSign,
  Users,
  TrendingUp,
  Check,
  XCircle,
  MoreHorizontal,
  Eye,
  FileText,
  PiggyBank,
  Car,
  Gift,
  Clock,
  Percent,
  Sparkles,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Dummy data                                                          */
/* ------------------------------------------------------------------ */

type RunStatus = "Draft" | "Processing" | "Approved" | "Paid";
type RunType = "Monthly" | "Off-cycle" | "Bonus" | "Final";

interface SalaryRow {
  id: string;
  employeeId: string;
  name: string;
  department: string;
  designation: string;
  base: number;
  allowances: number;
  bonus: number;
  deductions: number;
  net: number;
  currency: string;
  effective: string;
}

const SALARY: SalaryRow[] = [
  { id: "s1", employeeId: "ORB-001", name: "Sarah Chen", department: "Engineering", designation: "VP Engineering", base: 18500, allowances: 4200, bonus: 1500, deductions: 6240, net: 17960, currency: "USD", effective: "Jan 1, 2026" },
  { id: "s2", employeeId: "ORB-002", name: "Diego Torres", department: "Engineering", designation: "Senior Engineer", base: 12800, allowances: 2800, bonus: 800, deductions: 4280, net: 12120, currency: "USD", effective: "Jan 1, 2026" },
  { id: "s3", employeeId: "ORB-003", name: "Priya Patel", department: "People", designation: "Head of People", base: 14200, allowances: 3100, bonus: 900, deductions: 4760, net: 13440, currency: "USD", effective: "Jan 1, 2026" },
  { id: "s4", employeeId: "ORB-004", name: "Marcus Reid", department: "Sales", designation: "Account Executive", base: 7200, allowances: 1800, bonus: 2400, deductions: 2280, net: 9120, currency: "USD", effective: "Feb 1, 2026" },
  { id: "s5", employeeId: "ORB-005", name: "Aisha Khan", department: "Design", designation: "Product Designer", base: 9400, allowances: 2200, bonus: 600, deductions: 3080, net: 9120, currency: "USD", effective: "Jan 1, 2026" },
  { id: "s6", employeeId: "ORB-006", name: "Tom Walsh", department: "Engineering", designation: "Backend Engineer", base: 8600, allowances: 2000, bonus: 500, deductions: 2820, net: 8280, currency: "USD", effective: "Mar 1, 2026" },
  { id: "s7", employeeId: "ORB-007", name: "Lena Müller", department: "Finance", designation: "Finance Manager", base: 11200, allowances: 2600, bonus: 700, deductions: 3680, net: 10820, currency: "EUR", effective: "Jan 1, 2026" },
  { id: "s8", employeeId: "ORB-008", name: "Hiroshi Tanaka", department: "Engineering", designation: "Frontend Engineer", base: 8200, allowances: 1900, bonus: 500, deductions: 2680, net: 7920, currency: "USD", effective: "Feb 1, 2026" },
  { id: "s9", employeeId: "ORB-009", name: "Maria Santos", department: "Operations", designation: "Ops Lead", base: 9800, allowances: 2300, bonus: 600, deductions: 3220, net: 9480, currency: "USD", effective: "Jan 1, 2026" },
  { id: "s10", employeeId: "ORB-010", name: "James Okafor", department: "Sales", designation: "Sales Director", base: 13800, allowances: 3000, bonus: 3200, deductions: 4560, net: 15440, currency: "USD", effective: "Jan 1, 2026" },
  { id: "s11", employeeId: "ORB-011", name: "Emma Wilson", department: "Design", designation: "Design Lead", base: 11800, allowances: 2700, bonus: 700, deductions: 3880, net: 11320, currency: "USD", effective: "Jan 1, 2026" },
  { id: "s12", employeeId: "ORB-012", name: "Raj Sharma", department: "Engineering", designation: "DevOps Engineer", base: 9600, allowances: 2200, bonus: 600, deductions: 3160, net: 9240, currency: "USD", effective: "Mar 1, 2026" },
  { id: "s13", employeeId: "ORB-013", name: "Sophie Laurent", department: "People", designation: "HR Business Partner", base: 7800, allowances: 1900, bonus: 500, deductions: 2580, net: 7620, currency: "EUR", effective: "Jan 1, 2026" },
  { id: "s14", employeeId: "ORB-014", name: "Alex Morgan", department: "Engineering", designation: "Engineering Manager", base: 14200, allowances: 3200, bonus: 1000, deductions: 4720, net: 13680, currency: "USD", effective: "Jan 1, 2026" },
];

interface ComponentDef {
  id: string;
  name: string;
  icon: LucideIcon;
  tone: "primary" | "success" | "warning" | "info" | "destructive" | "default";
  formula: string;
  defaultPct: number;
  appliesTo: string;
  description: string;
}

const COMPONENTS: ComponentDef[] = [
  { id: "c1", name: "Basic Salary", icon: Wallet, tone: "primary", formula: "Fixed monthly", defaultPct: 60, appliesTo: "All employees", description: "Core fixed compensation paid monthly, set in employment contract." },
  { id: "c2", name: "HRA", icon: PiggyBank, tone: "info", formula: "40% of Basic", defaultPct: 24, appliesTo: "All employees", description: "House rent allowance, partially exempt from income tax." },
  { id: "c3", name: "Transport", icon: Car, tone: "success", formula: "Fixed $220/mo", defaultPct: 2, appliesTo: "All employees", description: "Monthly commute allowance, capped at non-taxable limit." },
  { id: "c4", name: "Bonus", icon: Gift, tone: "warning", formula: "Discretionary", defaultPct: 8, appliesTo: "Performance eligible", description: "Quarterly performance bonus, paid on Q-end payroll cycle." },
  { id: "c5", name: "Overtime", icon: Clock, tone: "info", formula: "1.5x hourly", defaultPct: 3, appliesTo: "Non-exempt", description: "Overtime payout calculated from approved timesheets at 1.5x rate." },
  { id: "c6", name: "Income Tax", icon: Percent, tone: "destructive", formula: "Progressive", defaultPct: 22, appliesTo: "All employees", description: "Withholding tax deducted at source per bracket & exemptions." },
];

interface TaxBracket {
  band: string;
  rate: string;
  from: number;
  to: number | null;
}

const TAX_BRACKETS: TaxBracket[] = [
  { band: "Band 1", rate: "10%", from: 0, to: 11000 },
  { band: "Band 2", rate: "12%", from: 11000, to: 44725 },
  { band: "Band 3", rate: "22%", from: 44725, to: 95375 },
  { band: "Band 4", rate: "24%", from: 95375, to: 182100 },
  { band: "Band 5", rate: "32%", from: 182100, to: 231250 },
  { band: "Band 6", rate: "35%", from: 231250, to: 578125 },
  { band: "Band 7", rate: "37%", from: 578125, to: null },
];

interface TaxBreakdownRow {
  id: string;
  name: string;
  gross: number;
  federal: number;
  state: number;
  social: number;
  medicare: number;
  total: number;
  net: number;
}

const TAX_BREAKDOWN: TaxBreakdownRow[] = [
  { id: "t1", name: "Sarah Chen", gross: 24200, federal: 5324, state: 1694, social: 1500, medicare: 351, total: 8869, net: 15331 },
  { id: "t2", name: "Diego Torres", gross: 16400, federal: 3608, state: 1148, social: 1017, medicare: 238, total: 6011, net: 10389 },
  { id: "t3", name: "Priya Patel", gross: 18200, federal: 4004, state: 1274, social: 1128, medicare: 264, total: 6670, net: 11530 },
  { id: "t4", name: "Marcus Reid", gross: 11400, federal: 2508, state: 798, social: 707, medicare: 165, total: 4178, net: 7222 },
  { id: "t5", name: "Aisha Khan", gross: 12200, federal: 2684, state: 854, social: 756, medicare: 177, total: 4471, net: 7729 },
  { id: "t6", name: "Tom Walsh", gross: 11100, federal: 2442, state: 777, social: 688, medicare: 161, total: 4068, net: 7032 },
  { id: "t7", name: "Lena Müller", gross: 14500, federal: 3190, state: 1015, social: 899, medicare: 210, total: 5314, net: 9186 },
  { id: "t8", name: "Hiroshi Tanaka", gross: 10600, federal: 2332, state: 742, social: 657, medicare: 154, total: 3885, net: 6715 },
];

const RUN_TREND = [
  { m: "Oct", gross: 1150, net: 855 },
  { m: "Nov", gross: 1178, net: 876 },
  { m: "Dec", gross: 1168, net: 868 },
  { m: "Jan", gross: 1194, net: 887 },
  { m: "Feb", gross: 1222, net: 908 },
  { m: "Mar", gross: 1248, net: 928 },
  { m: "Apr", gross: 1284, net: 954 },
];

const RUN_TYPE_DIST = [
  { name: "Monthly", value: 8, fill: "oklch(0.55 0.18 255)" },
  { name: "Off-cycle", value: 1, fill: "oklch(0.74 0.16 75)" },
  { name: "Bonus", value: 2, fill: "oklch(0.62 0.15 150)" },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

const money = (n: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

const compact = (n: number) =>
  new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(n);

const runStatusVariant: Record<string, "default" | "info" | "warning" | "success"> = {
  draft: "default",
  processing: "warning",
  approved: "info",
  paid: "success",
  Draft: "default",
  Processing: "warning",
  Approved: "info",
  Paid: "success",
};

const runStatusVariantLookup = (s: string) => runStatusVariant[s] ?? "default";

const runStatusLabels: Record<string, string> = {
  draft: "Draft",
  processing: "Processing",
  approved: "Approved",
  paid: "Paid",
};

const runTypeVariant: Record<string, "default" | "info" | "warning" | "success"> = {
  Monthly: "default",
  "Off-cycle": "info",
  Bonus: "warning",
  Final: "success",
  monthly: "default",
  "off-cycle": "info",
  bonus: "warning",
  final: "success",
};

const runTypeVariantLookup = (t: string) => runTypeVariant[t] ?? "default";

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
  const { items: runs, isLoading } = usePayroll();

  const processingRun = runs.find((r) => r.status === "processing");
  const thisMonthNet = runs
    .filter((r) => r.status === "paid" || r.status === "processing")
    .reduce((s, r) => s + (r.net || 0), 0);
  const processedEmployees = runs.length > 0 ? Math.max(...runs.map((r) => r.employees || 0)) : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Payroll"
        description="Runs, salary and compensation"
        icon={<Wallet className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compensation" }, { label: "Payroll" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Payroll settings opened")}>
              <Settings2 className="h-4 w-4" /> Settings
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("payroll")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-payroll-run")}>
              <Plus className="h-4 w-4" /> New run
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Next Run"
          value={processingRun ? fmtDate(processingRun.runDate) : "—"}
          icon={CalendarDays}
          tone="primary"
          change={0}
          changeLabel={processingRun ? "in progress" : "no runs"}
          trend={[1, 1, 1, 1, 1, 1, 1]}
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{processingRun?.period ?? "Schedule a run"}</span>
              <Badge variant={processingRun ? "info" : "secondary"} dot>{processingRun ? "Processing" : "Idle"}</Badge>
            </div>
          }
        />
        <StatCard
          label="Net (Active Runs)"
          value={compact(thisMonthNet)}
          icon={DollarSign}
          tone="success"
          change={2.9}
          changeLabel="vs Mar"
          trend={[1150, 1178, 1168, 1194, 1222, 1248, 1284]}
        />
        <StatCard
          label="Processed"
          value={processedEmployees}
          icon={Users}
          tone="info"
          change={1.6}
          changeLabel="vs last run"
          trend={[231, 238, 243, 246, 248]}
        />
        <StatCard
          label="Variance"
          value="+1.8%"
          icon={TrendingUp}
          tone="warning"
          change={0.4}
          changeLabel="vs budget"
          trend={[1.2, 1.5, 1.4, 1.6, 1.7, 1.8]}
        />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="runs" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="runs">Runs</TabsTrigger>
          <TabsTrigger value="salary">Salary Details</TabsTrigger>
          <TabsTrigger value="components">Components</TabsTrigger>
          <TabsTrigger value="tax">Tax</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        {/* Runs tab */}
        <TabsContent value="runs" className="space-y-4">
          <RunsTable runs={runs} isLoading={isLoading} />
        </TabsContent>

        {/* Salary tab — the critical one */}
        <TabsContent value="salary" className="space-y-4">
          <SalaryTable />
        </TabsContent>

        {/* Components tab */}
        <TabsContent value="components" className="space-y-4">
          <ComponentsGrid />
        </TabsContent>

        {/* Tax tab */}
        <TabsContent value="tax" className="space-y-4">
          <TaxView />
        </TabsContent>

        {/* History tab */}
        <TabsContent value="history" className="space-y-4">
          <HistoryView runs={runs} isLoading={isLoading} />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Runs table                                                          */
/* ------------------------------------------------------------------ */

function RunsTable({ runs, isLoading }: { runs: PayrollRun[]; isLoading: boolean }) {
  const { items: employees } = useEmployees();
  const empName = (uid?: string) => {
    if (!uid) return "—";
    const e = employees.find((x) => x.id === uid);
    return e?.name ?? `Employee ${uid.slice(-4).toUpperCase()}`;
  };
  const MONTH_LABEL = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const columns: Column<PayrollRun>[] = [
    {
      key: "userId",
      header: "Employee",
      sortValue: (r) => empName(r.userId),
      cell: (r) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={empName(r.userId)} size="xs" />
          <span className="truncate text-[13px] font-medium text-foreground">{empName(r.userId)}</span>
        </div>
      ),
      width: "minmax(180px, 1fr)",
    },
    {
      key: "period",
      header: "Period",
      sortValue: (r) => r.period ?? "",
      cell: (r) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{r.period ?? "—"}</span>
          <span className="text-[11px] tabular-nums text-muted-foreground">{r.id}</span>
        </div>
      ),
      width: "minmax(160px, 1fr)",
    },
    {
      key: "month",
      header: "Month",
      align: "center",
      sortValue: (r) => r.month ?? 0,
      cell: (r) => (
        <span className="text-[12px] tabular-nums text-foreground">
          {r.month ? MONTH_LABEL[r.month] ?? r.month : "—"}
        </span>
      ),
      width: "80px",
    },
    {
      key: "year",
      header: "Year",
      align: "right",
      sortValue: (r) => r.year ?? 0,
      cell: (r) => <span className="text-[12px] tabular-nums text-muted-foreground">{r.year ?? "—"}</span>,
      width: "80px",
    },
    {
      key: "type",
      header: "Type",
      sortValue: (r) => r.type ?? "",
      cell: (r) => <Badge variant={runTypeVariantLookup(r.type ?? "")}>{r.type ?? "—"}</Badge>,
      width: "120px",
    },
    {
      key: "baseSalary",
      header: "Base Salary",
      align: "right",
      sortValue: (r) => r.baseSalary ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-[13px] text-foreground">{money(r.baseSalary ?? 0, r.currency ?? "USD")}</span>
      ),
      width: "130px",
    },
    {
      key: "allowances",
      header: "Allowances",
      align: "right",
      sortValue: (r) => r.allowances ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-[13px] text-success">{money(r.allowances ?? 0, r.currency ?? "USD")}</span>
      ),
      width: "130px",
    },
    {
      key: "deductions",
      header: "Deductions",
      align: "right",
      sortValue: (r) => r.deductions ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-destructive">−{money(r.deductions ?? 0, r.currency ?? "USD")}</span>
      ),
      width: "130px",
    },
    {
      key: "netSalary",
      header: "Net Salary",
      align: "right",
      sortValue: (r) => r.netSalary ?? r.net ?? 0,
      cell: (r) => (
        <span className="tabular-nums font-semibold text-foreground">{money(r.netSalary ?? r.net ?? 0, r.currency ?? "USD")}</span>
      ),
      width: "130px",
    },
    {
      key: "currency",
      header: "Currency",
      sortValue: (r) => r.currency ?? "USD",
      cell: (r) => <Badge variant="secondary" size="sm">{r.currency ?? "USD"}</Badge>,
      width: "100px",
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status ?? "",
      cell: (r) => <Badge variant={runStatusVariantLookup(r.status ?? "")} dot>{runStatusLabels[r.status ?? ""] ?? r.status}</Badge>,
      width: "130px",
    },
    {
      key: "runDate",
      header: "Pay Date",
      sortValue: (r) => r.runDate ?? r.payDate ?? "",
      cell: (r) => (
        <span className="tabular-nums text-[13px] text-foreground">{fmtDate(r.runDate ?? r.payDate ?? "")}</span>
      ),
      width: "130px",
    },
    {
      key: "processedAt",
      header: "Processed At",
      sortValue: (r) => r.processedAt ?? "",
      cell: (r) => (
        r.processedAt ? (
          <span className="tabular-nums text-[12px] text-muted-foreground">{fmtDate(r.processedAt)}</span>
        ) : (
          <span className="text-[12px] text-muted-foreground">— pending —</span>
        )
      ),
      width: "130px",
    },
    {
      key: "payslipUrl",
      header: "Payslip",
      align: "center",
      sortValue: (r) => (r.payslipUrl ? 1 : 0),
      cell: (r) =>
        r.payslipUrl ? (
          <a
            href={r.payslipUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center rounded-md bg-primary/10 px-1.5 py-0.5 text-primary hover:bg-primary/20"
            title="View payslip"
            onClick={(e) => e.stopPropagation()}
          >
            <FileText className="h-3.5 w-3.5" />
          </a>
        ) : (
          <span className="text-[12px] text-muted-foreground">—</span>
        ),
      width: "80px",
    },
    {
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {r.status === "processing" && (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Approve run"
                className="text-success hover:text-success hover:bg-success/10"
                onClick={async () => {
                  try {
                    await performStatusChange("payroll", r.id, "approved");
                    toast.success(`${r.period} approved ✓`);
                  } catch {
                    toast.error("Failed to approve");
                  }
                }}
              >
                <Check className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Reject run"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() =>
                  openConfirm({
                    title: `Cancel ${r.period} payroll run?`,
                    description: "This will halt processing. Reversal may take 1–2 business days.",
                    tone: "destructive",
                    confirmLabel: "Cancel run",
                    onConfirm: async () => {
                      try {
                        await performStatusChange("payroll", r.id, "draft");
                        toast.success(`${r.period} reverted to draft`);
                      } catch {
                        toast.error("Failed to cancel run");
                      }
                    },
                  })
                }
              >
                <XCircle className="h-4 w-4" />
              </Button>
            </>
          )}
          <EntityRowActions
            entity="payroll"
            id={r.id}
            name={r.period ?? r.id}
            editActionId="create-payroll-run"
          />
        </div>
      ),
      width: "88px",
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
        primaryLabel="New run"
        primaryAction={() => openActionById("create-payroll-run")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={runs}
      getRowId={(r) => r.id}
      searchPlaceholder="Search by period, employee, status..."
      searchKeys={[(r) => r.period, (r) => r.id, (r) => r.status, (r) => r.type, (r) => r.userId]}
      defaultSort={{ key: "runDate", dir: "desc" }}
      pageSize={8}
      bulkActions={[
        {
          label: "Approve",
          icon: Check,
          variant: "default",
          onClick: async (sel) => {
            await Promise.all(sel.map((r) => performStatusChange("payroll", r.id, "approved")));
          },
        },
        { label: "Export", icon: Download, variant: "outline", onClick: () => quickExport("payroll-runs") },
      ]}
      caption="Payroll runs"
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Salary details table — CRITICAL, must be perfect                    */
/* ------------------------------------------------------------------ */

function SalaryTable() {
  const [dept, setDept] = React.useState<string>("all");

  const depts = React.useMemo(() => {
    const set = new Set(SALARY.map((s) => s.department));
    return ["all", ...Array.from(set).sort()];
  }, []);

  const filtered = React.useMemo(() => {
    if (dept === "all") return SALARY;
    return SALARY.filter((s) => s.department === dept);
  }, [dept]);

  const columns: Column<SalaryRow>[] = [
    {
      key: "name",
      header: "Employee",
      sticky: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground">{r.name}</span>
            <span className="truncate text-[11px] text-muted-foreground">{r.designation}</span>
          </div>
        </div>
      ),
      width: "minmax(220px, 1.4fr)",
    },
    {
      key: "employeeId",
      header: "Emp ID",
      sortValue: (r) => r.employeeId,
      cell: (r) => (
        <span className="font-mono text-[12px] tabular-nums text-muted-foreground">
          {r.employeeId}
        </span>
      ),
      width: "110px",
    },
    {
      key: "department",
      header: "Department",
      sortValue: (r) => r.department,
      cell: (r) => <Badge variant="secondary">{r.department}</Badge>,
      width: "140px",
    },
    {
      key: "designation",
      header: "Designation",
      sortValue: (r) => r.designation,
      cell: (r) => <span className="text-[13px] text-foreground">{r.designation}</span>,
      width: "180px",
    },
    {
      key: "base",
      header: "Base Salary",
      align: "right",
      sortValue: (r) => r.base,
      cell: (r) => (
        <span className="tabular-nums font-medium text-foreground">{money(r.base, r.currency)}</span>
      ),
      width: "140px",
    },
    {
      key: "allowances",
      header: "Allowances",
      align: "right",
      sortValue: (r) => r.allowances,
      cell: (r) => <span className="tabular-nums text-foreground">{money(r.allowances, r.currency)}</span>,
      width: "130px",
    },
    {
      key: "bonus",
      header: "Bonus",
      align: "right",
      sortValue: (r) => r.bonus,
      cell: (r) => <span className="tabular-nums text-success">+{money(r.bonus, r.currency)}</span>,
      width: "120px",
    },
    {
      key: "deductions",
      header: "Deductions",
      align: "right",
      sortValue: (r) => r.deductions,
      cell: (r) => <span className="tabular-nums text-destructive">−{money(r.deductions, r.currency)}</span>,
      width: "130px",
    },
    {
      key: "net",
      header: "Net Pay",
      align: "right",
      sortValue: (r) => r.net,
      cell: (r) => (
        <span className="tabular-nums font-semibold text-foreground">{money(r.net, r.currency)}</span>
      ),
      width: "140px",
    },
    {
      key: "currency",
      header: "Currency",
      align: "center",
      sortValue: (r) => r.currency,
      cell: (r) => (
        <span className="inline-flex items-center justify-center rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
          {r.currency}
        </span>
      ),
      width: "92px",
    },
    {
      key: "effective",
      header: "Effective",
      sortValue: (r) => r.effective,
      cell: (r) => <span className="tabular-nums text-[13px] text-muted-foreground">{r.effective}</span>,
      width: "130px",
    },
    {
      key: "actions",
      header: "",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="View salary history" onClick={() => toast.success(`Opening ${r.name}'s salary history...`)}>
            <Eye className="h-4 w-4" />
          </Button>
          <RowActions items={RowActionPresets.generic(r.name)} />
        </div>
      ),
      width: "88px",
    },
  ];

  const deptToolbar = (
    <div className="flex flex-wrap items-center gap-1.5">
      {depts.map((d) => (
        <button
          key={d}
          onClick={() => setDept(d)}
          className={cn(
            "rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors",
            dept === d
              ? "bg-primary text-primary-foreground"
              : "bg-secondary text-muted-foreground hover:text-foreground",
          )}
        >
          {d === "all" ? "All depts" : d}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <DollarSign className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Active salaries · {filtered.length} employees</p>
              <p className="text-[13px] text-muted-foreground">
                Avg net pay{" "}
                <span className="tabular-nums font-medium text-foreground">
                  {money(
                    Math.round(filtered.reduce((s, r) => s + r.net, 0) / Math.max(filtered.length, 1)),
                  )}
                </span>{" "}
                · monthly
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Payslips download started")}>
              <FileText className="h-4 w-4" /> Slips
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => toast.success("Salary adjustment dialog opened")}>
              <Plus className="h-4 w-4" /> Adjust salary
            </Button>
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={filtered}
        getRowId={(r) => r.id}
        searchPlaceholder="Search by name, ID, designation..."
        searchKeys={[(r) => r.name, (r) => r.employeeId, (r) => r.designation, (r) => r.department]}
        defaultSort={{ key: "base", dir: "desc" }}
        pageSize={14}
        stickyFirstColumn
        bulkActions={[
          { label: "Export", icon: Download, variant: "outline", onClick: () => quickExport("salary-details") },
          { label: "Bulk adjust", icon: Percent, variant: "default", onClick: (sel) => toast.success(`Bulk adjust opened for ${sel.length} employees`) },
        ]}
        toolbar={deptToolbar}
        caption="Employee salary details"
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Components grid                                                     */
/* ------------------------------------------------------------------ */

function ComponentsGrid() {
  const toneMap: Record<ComponentDef["tone"], string> = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    success: "bg-success/10 text-success ring-success/20",
    warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
    info: "bg-info/10 text-info ring-info/20",
    destructive: "bg-destructive/10 text-destructive ring-destructive/20",
    default: "bg-secondary text-foreground ring-border",
  };
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {COMPONENTS.map((c) => (
        <Card key={c.id} interactive>
          <CardHeader className="flex-row items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", toneMap[c.tone])}>
                <c.icon className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-[15px]">{c.name}</CardTitle>
                <CardDescription className="text-xs">{c.appliesTo}</CardDescription>
              </div>
            </div>
            <Badge variant="outline" size="sm">{c.defaultPct}%</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-[13px] leading-snug text-muted-foreground">{c.description}</p>
            <div className="rounded-lg border border-border bg-muted/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Formula</span>
                <code className="font-mono text-[12px] text-foreground">{c.formula}</code>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(c.defaultPct, 100)}%` }}
                />
              </div>
              <span className="tabular-nums text-[12px] font-medium text-foreground">{c.defaultPct}%</span>
            </div>
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success("Formula editor opened")}>
              Edit formula <ChevronRight className="h-3.5 w-3.5" />
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Component options opened")}>
              <MoreHorizontal className="h-4 w-4" /> Options
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Tax view                                                            */
/* ------------------------------------------------------------------ */

function TaxView() {
  const taxColumns: Column<TaxBreakdownRow>[] = [
    {
      key: "name",
      header: "Employee",
      sticky: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" />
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
      cell: (r) => <span className="tabular-nums text-foreground">{money(r.gross)}</span>,
      width: "120px",
    },
    {
      key: "federal",
      header: "Federal",
      align: "right",
      sortValue: (r) => r.federal,
      cell: (r) => <span className="tabular-nums text-destructive">−{money(r.federal)}</span>,
      width: "120px",
    },
    {
      key: "state",
      header: "State",
      align: "right",
      sortValue: (r) => r.state,
      cell: (r) => <span className="tabular-nums text-destructive">−{money(r.state)}</span>,
      width: "120px",
    },
    {
      key: "social",
      header: "Social Security",
      align: "right",
      sortValue: (r) => r.social,
      cell: (r) => <span className="tabular-nums text-destructive">−{money(r.social)}</span>,
      width: "140px",
    },
    {
      key: "medicare",
      header: "Medicare",
      align: "right",
      sortValue: (r) => r.medicare,
      cell: (r) => <span className="tabular-nums text-destructive">−{money(r.medicare)}</span>,
      width: "120px",
    },
    {
      key: "total",
      header: "Total Tax",
      align: "right",
      sortValue: (r) => r.total,
      cell: (r) => <span className="tabular-nums font-medium text-destructive">−{money(r.total)}</span>,
      width: "130px",
    },
    {
      key: "net",
      header: "Net Pay",
      align: "right",
      sortValue: (r) => r.net,
      cell: (r) => <span className="tabular-nums font-semibold text-foreground">{money(r.net)}</span>,
      width: "130px",
    },
    {
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end">
          <RowActions items={RowActionPresets.generic(r.name)} />
        </div>
      ),
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Brackets */}
      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Percent className="h-4 w-4 text-primary" /> Tax Brackets
          </CardTitle>
          <CardDescription>Federal progressive bands · 2026</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          {TAX_BRACKETS.map((b, i) => (
            <div
              key={b.band}
              className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums"
                  style={{
                    background: `oklch(${0.7 - i * 0.05} 0.16 ${255 - i * 10})`,
                    color: "white",
                  }}
                >
                  {i + 1}
                </div>
                <div>
                  <p className="text-[13px] font-medium text-foreground">{b.rate}</p>
                  <p className="tabular-nums text-[11px] text-muted-foreground">
                    {b.to ? `$${compact(b.from)} – $${compact(b.to)}` : `$${compact(b.from)}+`}
                  </p>
                </div>
              </div>
              <Badge variant="outline" size="sm">{b.band}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Per-employee tax breakdown */}
      <div className="lg:col-span-2">
        <DataTable
          columns={taxColumns}
          data={TAX_BREAKDOWN}
          getRowId={(r) => r.id}
          searchPlaceholder="Search employees..."
          searchKeys={[(r) => r.name]}
          defaultSort={{ key: "gross", dir: "desc" }}
          pageSize={8}
          caption="Per-employee tax breakdown"
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  History view                                                        */
/* ------------------------------------------------------------------ */

function HistoryView({ runs, isLoading }: { runs: PayrollRun[]; isLoading: boolean }) {
  const paidRuns = runs.filter((r) => r.status === "paid");
  const historyColumns: Column<PayrollRun>[] = [
    {
      key: "period",
      header: "Period",
      sortValue: (r) => r.period,
      cell: (r) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-foreground">{r.period}</span>
          <span className="font-mono text-[11px] text-muted-foreground">{r.id}</span>
        </div>
      ),
      width: "minmax(180px, 1fr)",
    },
    {
      key: "type",
      header: "Type",
      sortValue: (r) => r.type,
      cell: (r) => <Badge variant={runTypeVariantLookup(r.type)}>{r.type}</Badge>,
      width: "120px",
    },
    {
      key: "employees",
      header: "Employees",
      align: "right",
      sortValue: (r) => r.employees,
      cell: (r) => <span className="tabular-nums">{r.employees.toLocaleString()}</span>,
      width: "120px",
    },
    {
      key: "net",
      header: "Net Pay",
      align: "right",
      sortValue: (r) => r.net,
      cell: (r) => <span className="tabular-nums font-semibold text-foreground">{money(r.net)}</span>,
      width: "130px",
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={runStatusVariantLookup(r.status)} dot>{runStatusLabels[r.status] ?? r.status}</Badge>,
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
          <EntityRowActions
            entity="payroll"
            id={r.id}
            name={r.period}
            editActionId="create-payroll-run"
          />
        </div>
      ),
      width: "60px",
    },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Gross vs Net — 7 month trend</CardTitle>
          <CardDescription>Monthly payroll run totals in $K</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={RUN_TREND} margin={{ left: -16, right: 8, top: 8 }}>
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
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    fontSize: 13,
                  }}
                />
                <Area type="monotone" dataKey="gross" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} fill="url(#grossG)" name="Gross ($K)" />
                <Area type="monotone" dataKey="net" stroke="oklch(0.62 0.15 150)" strokeWidth={2.5} fill="url(#netG)" name="Net ($K)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : paidRuns.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No paid runs yet"
              description="Completed payroll runs will appear here in the history archive."
            />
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
            <CardDescription>Last 12 months · {paidRuns.length} paid runs</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={RUN_TYPE_DIST}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={3}
                    stroke="var(--card)"
                    strokeWidth={2}
                  >
                    {RUN_TYPE_DIST.map((d, i) => (
                      <Cell key={i} fill={d.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      fontSize: 13,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-2 border-t border-border pt-3">
              {RUN_TYPE_DIST.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} />
                    <span className="text-muted-foreground">{d.name}</span>
                  </span>
                  <span className="tabular-nums font-medium text-foreground">{d.value} runs</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
