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
  Flag,
  TrendingDown,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { performBulkDelete } from "@/services/crud-dispatcher";
import { toast } from "sonner";
import { useDisciplinary } from "@/hooks/use-entities";
import type { DisciplinaryCase } from "@/types";

/* ------------------------------------------------------------------ */
/*  Reference data (not backed by DisciplinaryCase CRUD)               */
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

const INCIDENTS_BY_TYPE = [
  { type: "Attendance", count: 18, fill: "oklch(0.6 0.14 240)" },
  { type: "Performance", count: 14, fill: "oklch(0.55 0.18 255)" },
  { type: "Conduct", count: 9, fill: "oklch(0.74 0.16 75)" },
  { type: "Safety", count: 4, fill: "oklch(0.58 0.21 27)" },
];

const INCIDENTS_BY_MONTH = [
  { m: "Nov", count: 5 },
  { m: "Dec", count: 4 },
  { m: "Jan", count: 6 },
  { m: "Feb", count: 7 },
  { m: "Mar", count: 5 },
  { m: "Apr", count: 8 },
];

/* ------------------------------------------------------------------ */
/*  Display helpers (kebab-case → human readable)                      */
/* ------------------------------------------------------------------ */

const TYPE_VARIANT: Record<string, "info" | "warning" | "default" | "destructive"> = {
  attendance: "info",
  performance: "warning",
  conduct: "default",
  safety: "destructive",
};

const TYPE_ICON: Record<string, LucideIcon> = {
  attendance: Clock,
  performance: TrendingDown,
  conduct: AlertOctagon,
  safety: ShieldAlert,
};

const SEVERITY_VARIANT: Record<string, "success" | "info" | "warning" | "destructive"> = {
  low: "success",
  medium: "info",
  high: "warning",
  critical: "destructive",
};

const STATUS_VARIANT: Record<string, "warning" | "info" | "default" | "success"> = {
  open: "warning",
  investigating: "info",
  "action-taken": "default",
  resolved: "success",
};

const STATUS_LABEL: Record<string, string> = {
  open: "Open",
  investigating: "Investigating",
  "action-taken": "Action Taken",
  resolved: "Resolved",
};

// ─── Production DisciplinaryType enum ───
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

// Map legacy severity → production DisciplinaryType when type is missing
const SEVERITY_TO_TYPE: Record<string, string> = {
  low: "VERBAL_WARNING",
  medium: "WRITTEN_WARNING",
  high: "FINAL_WARNING",
  critical: "TERMINATION",
};

// ─── Production DisciplinaryStatus enum ───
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

const LEGACY_STATUS_TO_PROD: Record<string, string> = {
  open: "ACTIVE",
  investigating: "ACTIVE",
  "action-taken": "ACTIVE",
  resolved: "RESOLVED",
};

function normalizeDiscType(r: any): string {
  const t = r.type;
  if (t && DISC_TYPE_LABEL[t]) return t;
  if (r.severity) {
    const mapped = SEVERITY_TO_TYPE[String(r.severity).toLowerCase()];
    if (mapped) return mapped;
  }
  return t && DISC_TYPE_LABEL[t] ? t : "VERBAL_WARNING";
}

function normalizeDiscStatus(s?: string): string {
  if (!s) return "ACTIVE";
  if (DISC_STATUS_LABEL[s]) return s;
  if (LEGACY_STATUS_TO_PROD[s]) return LEGACY_STATUS_TO_PROD[s];
  return s;
}

const capitalize = (s: string) =>
  s.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

function getTypeMeta(t: string): { variant: "info" | "warning" | "default" | "destructive"; icon: LucideIcon; label: string } {
  return {
    variant: TYPE_VARIANT[t] ?? "default",
    icon: TYPE_ICON[t] ?? AlertOctagon,
    label: capitalize(t),
  };
}

const POLICY_TONE: Record<Policy["category"], { ring: string; bg: string; text: string }> = {
  "Code of Conduct": { ring: "ring-primary/15", bg: "bg-primary/10", text: "text-primary" },
  "Attendance": { ring: "ring-info/20", bg: "bg-info/10", text: "text-info" },
  "Safety": { ring: "ring-destructive/20", bg: "bg-destructive/10", text: "text-destructive" },
  "Performance": { ring: "ring-warning/25", bg: "bg-warning/15", text: "text-[oklch(0.42_0.08_75)] dark:text-warning" },
  "Anti-harassment": { ring: "ring-success/20", bg: "bg-success/10", text: "text-success" },
};

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function DisciplinaryModule() {
  const { items: cases, isLoading } = useDisciplinary();

  const openCases = cases.filter((c) => c.status !== "resolved");
  const resolvedCases = cases.filter((c) => c.status === "resolved");
  const investigating = cases.filter((c) => c.status === "investigating").length;
  const critical = cases.filter((c) => c.severity === "critical" && c.status !== "resolved").length;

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
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("disciplinary")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-incident")}>
              <Plus className="h-4 w-4" /> New incident
            </Button>
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open Cases" value={openCases.length} icon={AlertTriangle} tone="warning" change={1} changeLabel="vs last mo" footer={
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-muted-foreground">{investigating} investigating</span>
            <button className="font-medium text-primary hover:underline">Review →</button>
          </div>
        } />
        <StatCard label="Resolved (90d)" value={resolvedCases.length} icon={CheckCircle2} tone="success" change={3} changeLabel="vs prev 90d" trend={[6, 8, 9, 10, 11, 11]} />
        <StatCard label="Avg Resolution" value="6d" icon={Clock} tone="info" change={-2} changeLabel="vs last qtr" trend={[8, 7, 7, 6, 6, 6]} />
        <StatCard label="Escalations" value={critical} icon={ShieldAlert} tone="destructive" footer={
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-muted-foreground">To legal team</span>
            <Badge variant="destructive" dot>Critical</Badge>
          </div>
        } />
      </div>

      <Tabs defaultValue="cases" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="cases" className="gap-1.5"><AlertOctagon className="h-4 w-4" /> Cases</TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5"><CheckCircle2 className="h-4 w-4" /> History</TabsTrigger>
          <TabsTrigger value="policies" className="gap-1.5"><FileText className="h-4 w-4" /> Policies</TabsTrigger>
          <TabsTrigger value="reports" className="gap-1.5"><Flag className="h-4 w-4" /> Reports</TabsTrigger>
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
              description="New disciplinary incidents will appear here for investigation."
              primaryLabel="New incident"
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
              description="Resolved disciplinary cases will appear in the history archive."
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
/*  Cases table (used for both Open and History)                       */
/* ------------------------------------------------------------------ */

function CasesTable({ data }: { data: DisciplinaryCase[] }) {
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
      sortValue: (r) => r.employeeName ?? r.userId ?? "",
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.employeeName ?? r.userId ?? "?"} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employeeName ?? "—"}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{r.userId ?? r.employeeId ?? "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Action Type",
      width: "160px",
      sortValue: (r) => normalizeDiscType(r),
      cell: (r) => {
        const t = normalizeDiscType(r);
        const Icon = DISC_TYPE_ICON[t] ?? AlertOctagon;
        return (
          <Badge variant={DISC_TYPE_TONE[t] ?? "default"}>
            <Icon className="h-3 w-3" /> {DISC_TYPE_LABEL[t] ?? t}
          </Badge>
        );
      },
    },
    {
      key: "description",
      header: "Description",
      width: "minmax(200px, 1.5fr)",
      sortValue: (r) => r.description ?? "",
      cell: (r) => (
        <p className="line-clamp-2 text-[12px] text-muted-foreground">{r.description ?? "—"}</p>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "130px",
      sortValue: (r) => normalizeDiscStatus(r.status),
      cell: (r) => {
        const s = normalizeDiscStatus(r.status);
        return <Badge variant={DISC_STATUS_TONE[s] ?? "default"} dot>{DISC_STATUS_LABEL[s] ?? s}</Badge>;
      },
    },
    {
      key: "actionDate",
      header: "Action Date",
      width: "130px",
      sortValue: (r) => r.actionDate ?? r.reportedDate ?? "",
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-muted-foreground">
          {r.actionDate ?? r.reportedDate ? fmtDate(r.actionDate ?? r.reportedDate!) : "—"}
        </span>
      ),
    },
    {
      key: "issuedById",
      header: "Issued By",
      width: "minmax(160px, 1fr)",
      sortValue: (r) => r.issuedById ?? r.investigator ?? "",
      cell: (r) => {
        const issuer = r.issuedById ?? r.investigator ?? "";
        if (!issuer) return <span className="text-[12px] text-muted-foreground">—</span>;
        return (
          <div className="flex items-center gap-2">
            <Avatar name={issuer} size="xs" />
            <span className="text-[13px] text-foreground">{issuer}</span>
          </div>
        );
      },
    },
    {
      key: "resolvedAt",
      header: "Resolved",
      width: "130px",
      sortValue: (r) => r.resolvedAt ?? "",
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-muted-foreground">
          {r.resolvedAt ? fmtDate(r.resolvedAt) : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="disciplinary"
            id={r.id}
            name={r.caseId ?? r.id}
            editActionId="create-incident"
          />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(r) => r.id}
      searchKeys={["caseId", "employeeName", "employeeId", "userId", "type", "status", "issuedById", "investigator", "description"]}
      searchPlaceholder="Search cases..."
      defaultSort={{ key: "actionDate", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        { label: "Assign", icon: UserCheck, onClick: (sel) => toast.success(`${sel.length} cases assigned`) },
        { label: "Export", icon: Download, onClick: () => quickExport("disciplinary-cases") },
        {
          label: "Delete",
          variant: "destructive" as const,
          onClick: async (sel) => {
            await performBulkDelete("disciplinary", sel.map((r) => r.id));
          },
        },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Policies                                                           */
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
/*  Reports                                                            */
/* ------------------------------------------------------------------ */

function ReportsView() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Incidents by type</CardTitle>
          <CardDescription>Last 90 days · 45 total incidents</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={INCIDENTS_BY_TYPE} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="type" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {INCIDENTS_BY_TYPE.map((d, i) => (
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
          <CardTitle>Incidents by month</CardTitle>
          <CardDescription>Last 6 months</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={INCIDENTS_BY_MONTH} margin={{ left: -20, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="monthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.9} />
                    <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.4} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48} fill="url(#monthGrad)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Resolution metrics</CardTitle>
          <CardDescription>Last 90 days</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <MetricTile label="Total cases" value="45" tone="text-foreground" />
            <MetricTile label="Resolved" value="34" tone="text-success" subtext="76% rate" />
            <MetricTile label="Avg time to resolve" value="6.2 days" tone="text-foreground" />
            <MetricTile label="Escalated to legal" value="1" tone="text-destructive" />
            <MetricTile label="Actions taken" value="22" tone="text-foreground" subtext="65% of resolved" />
            <MetricTile label="Coaching only" value="12" tone="text-info" subtext="35% of resolved" />
            <MetricTile label="Repeat offenders" value="3" tone="text-warning" />
            <MetricTile label="Policy reviews triggered" value="2" tone="text-foreground" />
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
