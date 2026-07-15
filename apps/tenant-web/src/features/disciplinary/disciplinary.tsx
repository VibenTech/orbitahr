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
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { Column } from "@/components/shared/data-table";
import { cn } from "@/lib/utils";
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
  Gavel,
  Plus,
  Download,
  FileText,
  ShieldAlert,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Calendar,
  UserCheck,
  ChevronRight,
  Lock,
  AlertOctagon,
  TrendingDown,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { RowActions } from "@/components/shared/row-actions";
import { performBulkDelete, performDelete } from "@/services/crud-dispatcher";
import { openEditSheet } from "@/lib/orbita/action-registry";
import { toast } from "sonner";
import { useDisciplinary } from "@/hooks/use-entities";
import { useDisciplinaryStats, useUpdateDisciplinaryCase } from "@/hooks/use-disciplinary-data";
import { useCan } from "@/hooks/use-permission";
import type { DisciplinaryCase } from "@/types";

/* ------------------------------------------------------------------ */
/*  Static policies (HR reference data — not stored in DB)             */
/* ------------------------------------------------------------------ */

interface Policy {
  id: string;
  name: string;
  category: "Code of Conduct" | "Attendance" | "Safety" | "Performance" | "Anti-harassment";
  version: string;
  lastUpdated: string;
  summary: string;
  steps: string[];
}

const POLICIES: Policy[] = [
  {
    id: "POL-01",
    name: "Code of Conduct",
    category: "Code of Conduct",
    version: "v4.2",
    lastUpdated: "Jan 12, 2026",
    summary: "Defines expected workplace behavior and the escalation path for violations.",
    steps: ["Verbal warning", "Written warning", "Final warning", "Termination"],
  },
  {
    id: "POL-02",
    name: "Attendance Policy",
    category: "Attendance",
    version: "v3.1",
    lastUpdated: "Feb 8, 2026",
    summary: "Covers tardiness, no-shows, and absenteeism with progressive discipline.",
    steps: ["Coaching", "Written warning (3 incidents)", "PIP (5 incidents)", "Termination (8 incidents)"],
  },
  {
    id: "POL-03",
    name: "Performance Improvement",
    category: "Performance",
    version: "v2.4",
    lastUpdated: "Mar 1, 2026",
    summary: "Process for managing underperformance through structured PIPs.",
    steps: ["Informal coaching", "30-day PIP", "Extended PIP (60d)", "Role change / exit"],
  },
  {
    id: "POL-04",
    name: "Workplace Safety",
    category: "Safety",
    version: "v3.0",
    lastUpdated: "Jan 22, 2026",
    summary: "Mandatory safety protocols and incident reporting procedures.",
    steps: ["Immediate stop-work", "Investigation within 24h", "Corrective action", "Refresher training"],
  },
  {
    id: "POL-05",
    name: "Anti-Harassment",
    category: "Anti-harassment",
    version: "v5.0",
    lastUpdated: "Dec 18, 2025",
    summary: "Zero-tolerance policy with confidential reporting and independent investigation.",
    steps: ["Confidential intake", "Independent investigator", "Findings report", "Action + communication"],
  },
  {
    id: "POL-06",
    name: "Substance Abuse",
    category: "Code of Conduct",
    version: "v2.1",
    lastUpdated: "Nov 4, 2025",
    summary: "Drug and alcohol policy with reasonable suspicion testing protocol.",
    steps: ["Reasonable suspicion test", "Investigation", "EAP referral", "Return-to-work agreement"],
  },
];

/* ------------------------------------------------------------------ */
/*  Display helpers                                                     */
/* ------------------------------------------------------------------ */

const DISC_TYPE_LABEL: Record<string, string> = {
  VERBAL_WARNING: "Verbal warning",
  WRITTEN_WARNING: "Written warning",
  FINAL_WARNING: "Final warning",
  SUSPENSION: "Suspension",
  PIP: "PIP",
  TERMINATION: "Termination",
};

const DISC_TYPE_TONE: Record<string, "info" | "warning" | "default" | "destructive"> = {
  VERBAL_WARNING: "info",
  WRITTEN_WARNING: "warning",
  FINAL_WARNING: "warning",
  SUSPENSION: "destructive",
  PIP: "default",
  TERMINATION: "destructive",
};

const DISC_TYPE_ICON: Record<string, LucideIcon> = {
  VERBAL_WARNING: MessageSquare,
  WRITTEN_WARNING: FileText,
  FINAL_WARNING: AlertTriangle,
  SUSPENSION: Clock,
  PIP: TrendingDown,
  TERMINATION: ShieldAlert,
};

const DISC_STATUS_TONE: Record<string, "warning" | "info" | "default" | "success" | "destructive"> = {
  ACTIVE: "warning",
  RESOLVED: "success",
  APPEALED: "info",
  WITHDRAWN: "default",
};

const DISC_STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Active",
  RESOLVED: "Resolved",
  APPEALED: "Appealed",
  WITHDRAWN: "Withdrawn",
};

const SEVERITY_TONE: Record<string, "success" | "info" | "warning" | "destructive"> = {
  LOW: "success",
  MEDIUM: "info",
  HIGH: "warning",
  CRITICAL: "destructive",
};

const POLICY_TONE: Record<Policy["category"], { ring: string; bg: string; text: string }> = {
  "Code of Conduct": { ring: "ring-primary/15", bg: "bg-primary/10", text: "text-primary" },
  "Attendance": { ring: "ring-info/20", bg: "bg-info/10", text: "text-info" },
  "Safety": { ring: "ring-destructive/20", bg: "bg-destructive/10", text: "text-destructive" },
  "Performance": { ring: "ring-warning/25", bg: "bg-warning/15", text: "text-[oklch(0.42_0.08_75)] dark:text-warning" },
  "Anti-harassment": { ring: "ring-success/20", bg: "bg-success/10", text: "text-success" },
};

const TYPE_BAR_FILL: Record<string, string> = {
  VERBAL_WARNING: "oklch(0.6 0.14 240)",
  WRITTEN_WARNING: "oklch(0.55 0.18 255)",
  FINAL_WARNING: "oklch(0.74 0.16 75)",
  SUSPENSION: "oklch(0.58 0.21 27)",
  PIP: "oklch(0.65 0.12 145)",
  TERMINATION: "oklch(0.52 0.22 12)",
};

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function DisciplinaryModule() {
  const { items: cases, isLoading } = useDisciplinary();
  const canExport = useCan("disciplinary", "export");

  const openCases = cases.filter((c) => c.status !== "RESOLVED" && c.status !== "WITHDRAWN");
  const resolvedCases = cases.filter((c) => c.status === "RESOLVED" || c.status === "WITHDRAWN");
  const investigating = cases.filter((c) => c.status === "APPEALED").length;
  const critical = cases.filter((c) => c.severity === "CRITICAL" && c.status === "ACTIVE").length;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Disciplinary"
        description="Incidents and actions"
        icon={<Gavel className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compliance" }, { label: "Disciplinary" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Policies — opened")}>
              <FileText className="h-4 w-4" /> Policies
            </Button>
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("disciplinary")}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-incident")}>
              <Plus className="h-4 w-4" /> New case
            </Button>
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open Cases" value={openCases.length} icon={AlertTriangle} tone="warning" footer={
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-muted-foreground">{investigating} appealed</span>
            <button className="font-medium text-primary hover:underline">Review →</button>
          </div>
        } />
        <StatCard label="Resolved / Closed" value={resolvedCases.length} icon={CheckCircle2} tone="success" />
        <StatCard label="Avg Resolution" value={`${openCases.length + resolvedCases.length === 0 ? "—" : "Live"}`} icon={Clock} tone="info" />
        <StatCard label="Critical" value={critical} icon={ShieldAlert} tone="destructive" footer={
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-muted-foreground">Escalation needed</span>
            <Badge variant="destructive" dot>Critical</Badge>
          </div>
        } />
      </div>

      <Tabs defaultValue="cases" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="cases" className="gap-1.5"><AlertOctagon className="h-4 w-4" /> Cases</TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5"><CheckCircle2 className="h-4 w-4" /> History</TabsTrigger>
          <TabsTrigger value="policies" className="gap-1.5"><FileText className="h-4 w-4" /> Policies</TabsTrigger>
          <TabsTrigger value="reports" className="gap-1.5"><ShieldAlert className="h-4 w-4" /> Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="cases">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : openCases.length === 0 ? (
            <EmptyState
              icon={AlertOctagon}
              title="No open cases"
              description="New disciplinary cases will appear here."
              primaryLabel="New case"
              primaryAction={() => openActionById("create-incident")}
            />
          ) : (
            <CasesTable data={openCases} />
          )}
        </TabsContent>

        <TabsContent value="history">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : resolvedCases.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No resolved cases"
              description="Resolved and withdrawn cases will appear in the history archive."
            />
          ) : (
            <CasesTable data={resolvedCases} />
          )}
        </TabsContent>

        <TabsContent value="policies">
          <PoliciesView />
        </TabsContent>

        <TabsContent value="reports">
          <ReportsView />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Cases table                                                        */
/* ------------------------------------------------------------------ */

function CasesTable({ data }: { data: DisciplinaryCase[] }) {
  const { mutateAsync: updateCase } = useUpdateDisciplinaryCase();
  const canExport = useCan("disciplinary", "export");
  const canDelete = useCan("disciplinary", "delete");

  const columns: Column<DisciplinaryCase>[] = [
    {
      key: "caseId",
      header: "Case ID",
      sticky: true,
      width: "minmax(140px, 1fr)",
      sortValue: (r) => r.caseId ?? r.id,
      cell: (r) => (
        <span className="font-mono text-[12px] font-medium text-foreground">{r.caseId ?? r.id}</span>
      ),
    },
    {
      key: "employeeName",
      header: "Employee",
      width: "minmax(200px, 1.4fr)",
      sortValue: (r) => r.employeeName ?? "",
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.employeeName ?? "?"} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employeeName ?? "—"}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">
              {r.employee?.department?.name ?? r.employeeId ?? "—"}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Action Type",
      width: "160px",
      sortValue: (r) => r.type,
      cell: (r) => {
        const Icon = DISC_TYPE_ICON[r.type] ?? AlertOctagon;
        return (
          <Badge variant={DISC_TYPE_TONE[r.type] ?? "default"}>
            <Icon className="h-3 w-3" /> {DISC_TYPE_LABEL[r.type] ?? r.type}
          </Badge>
        );
      },
    },
    {
      key: "severity",
      header: "Severity",
      width: "110px",
      sortValue: (r) => r.severity,
      cell: (r) => (
        <Badge variant={SEVERITY_TONE[r.severity] ?? "default"} size="sm">
          {r.severity ? r.severity.charAt(0) + r.severity.slice(1).toLowerCase() : "—"}
        </Badge>
      ),
    },
    {
      key: "description",
      header: "Description",
      width: "minmax(180px, 1.4fr)",
      sortValue: (r) => r.description ?? "",
      cell: (r) => (
        <p className="line-clamp-2 text-[12px] text-muted-foreground">{r.description ?? "—"}</p>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "130px",
      sortValue: (r) => r.status,
      cell: (r) => (
        <Badge variant={DISC_STATUS_TONE[r.status] ?? "default"} dot>
          {DISC_STATUS_LABEL[r.status] ?? r.status}
        </Badge>
      ),
    },
    {
      key: "reportedDate",
      header: "Reported",
      width: "120px",
      sortValue: (r) => r.reportedDate ?? "",
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.reportedDate)}</span>
      ),
    },
    {
      key: "issuedById",
      header: "Issued By",
      width: "minmax(150px, 1fr)",
      sortValue: (r) => r.issuedById ?? "",
      cell: (r) => {
        const name = r.issuedById ?? "";
        if (!name) return <span className="text-[12px] text-muted-foreground">—</span>;
        return (
          <div className="flex items-center gap-2">
            <EmployeeAvatar name={name} size="xs" />
            <span className="text-[13px] text-foreground">{name}</span>
          </div>
        );
      },
    },
    {
      key: "resolvedAt",
      header: "Resolved",
      width: "120px",
      sortValue: (r) => r.resolvedAt ?? "",
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.resolvedAt)}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <RowActions module="disciplinary" items={[
            { label: "Edit", icon: AlertOctagon, permissionAction: "edit", onClick: () => openEditSheet("create-incident", r.id, "disciplinary") },
            { divider: true, label: "" },
            ...(r.status === "ACTIVE" ? [
              {
                label: "Mark resolved",
                icon: CheckCircle2,
                permissionAction: "edit" as const,
                onClick: () => updateCase({ id: r.id, data: { status: "RESOLVED" } })
                  .then(() => toast.success(`Case ${r.caseId} resolved`))
                  .catch(() => toast.error("Failed to update case")),
              },
              {
                label: "Mark appealed",
                icon: AlertOctagon,
                permissionAction: "edit" as const,
                onClick: () => updateCase({ id: r.id, data: { status: "APPEALED" } })
                  .then(() => toast.success(`Case ${r.caseId} appealed`))
                  .catch(() => toast.error("Failed to update case")),
              },
              { divider: true, label: "" },
            ] : []),
            {
              label: "Delete",
              icon: AlertTriangle,
              tone: "destructive",
              permissionAction: "delete",
              confirm: {
                title: `Delete case ${r.caseId}?`,
                description: "This will soft-delete the case. It can be restored later.",
                tone: "destructive",
                onConfirm: () => performDelete("disciplinary", r.id)
                  .then(() => toast.success(`Case ${r.caseId} deleted`))
                  .catch(() => toast.error("Failed to delete")),
              },
            },
          ]} />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(r) => r.id}
      searchKeys={["caseId", "employeeName", "employeeId", "type", "status", "issuedById", "description"]}
      searchPlaceholder="Search cases..."
      defaultSort={{ key: "reportedDate", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        { label: "Assign", icon: UserCheck, onClick: (sel: DisciplinaryCase[]) => toast.success(`${sel.length} cases assigned`) },
        ...(canExport ? [{ label: "Export", icon: Download, onClick: () => quickExport("disciplinary-cases") }] : []),
        ...(canDelete ? [{
          label: "Delete",
          variant: "destructive" as const,
          onClick: async (sel: DisciplinaryCase[]) => {
            await performBulkDelete("disciplinary", sel.map((r) => r.id));
          },
        }] : []),
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Policies tab                                                       */
/* ------------------------------------------------------------------ */

function PoliciesView() {
  return (
    <div className="space-y-4">
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
        <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[14px] font-semibold text-foreground">Confidential — HR access only</p>
              <p className="mt-0.5 text-[13px] text-muted-foreground">Disciplinary policies and procedures are restricted to authorized HR and Legal team members.</p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Policy library — opened")}>
            <FileText className="h-3.5 w-3.5" /> Policy library
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {POLICIES.map((p) => {
          const t = POLICY_TONE[p.category];
          return (
            <Card key={p.id} interactive>
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1", t.bg, t.text, t.ring)}>
                  <FileText className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant="secondary" size="sm">{p.version}</Badge>
                  <Badge variant="outline" size="sm">{p.category}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <CardTitle className="text-[15px]">{p.name}</CardTitle>
                  <CardDescription className="mt-0.5 text-[12px]">{p.summary}</CardDescription>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Escalation steps</p>
                  <ol className="mt-1.5 space-y-1">
                    {p.steps.map((s, i) => (
                      <li key={i} className="flex items-center gap-2 text-[12px]">
                        <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold", t.bg, t.text)}>
                          {i + 1}
                        </span>
                        <span className="text-foreground">{s}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </CardContent>
              <CardFooter className="justify-between border-t border-border/60">
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Calendar className="h-3 w-3" /> Updated {p.lastUpdated}
                </span>
                <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success(`Viewing ${p.name}`)}>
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
/*  Reports tab — live data                                            */
/* ------------------------------------------------------------------ */

function ReportsView() {
  const { data: stats, isLoading } = useDisciplinaryStats();

  const byType = stats?.byType ?? [];
  const byMonth = stats?.byMonth ?? [];
  const total = byType.reduce((s, d) => s + d.count, 0);
  const resolved = stats?.resolvedLast90d ?? 0;
  const resolutionRate = total > 0 ? Math.round((resolved / (total || 1)) * 100) : 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  const chartByType = byType.map((d) => ({
    type: d.type,
    count: d.count,
    fill: TYPE_BAR_FILL[d.rawType] ?? "oklch(0.6 0.14 240)",
  }));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Cases by action type</CardTitle>
          <CardDescription>Last 90 days · {total} total</CardDescription>
        </CardHeader>
        <CardContent>
          {chartByType.length === 0 ? (
            <div className="flex h-[260px] items-center justify-center text-[13px] text-muted-foreground">No data yet</div>
          ) : (
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartByType} margin={{ left: -20, right: 8, top: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="type" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={56}>
                    {chartByType.map((d, i) => (
                      <Cell key={i} fill={d.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cases by month</CardTitle>
          <CardDescription>Last 6 months</CardDescription>
        </CardHeader>
        <CardContent>
          {byMonth.every((m) => m.count === 0) ? (
            <div className="flex h-[260px] items-center justify-center text-[13px] text-muted-foreground">No data yet</div>
          ) : (
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byMonth} margin={{ left: -20, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="monthGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.4} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48} fill="url(#monthGrad)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Resolution metrics</CardTitle>
          <CardDescription>Last 90 days</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <MetricTile label="Total cases (90d)" value={String(total)} tone="text-foreground" />
            <MetricTile label="Resolved" value={String(resolved)} tone="text-success" subtext={total > 0 ? `${resolutionRate}% rate` : undefined} />
            <MetricTile label="Avg time to resolve" value={stats ? `${stats.avgResolutionDays}d` : "—"} tone="text-foreground" />
            <MetricTile label="Open now" value={String(stats?.openCases ?? "—")} tone="text-warning" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function MetricTile({ label, value, tone, subtext }: { label: string; value: string; tone: string; subtext?: string }) {
  return (
    <div className="rounded-xl border border-border p-4">
      <p className="text-[12px] text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-xl font-semibold tabular-nums", tone)}>{value}</p>
      {subtext && <p className="mt-0.5 text-[11px] text-muted-foreground">{subtext}</p>}
    </div>
  );
}
