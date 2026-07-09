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
import {
  GitBranch,
  Plus,
  Download,
  Users,
  ShieldCheck,
  AlertTriangle,
  UserCheck,
  ChevronRight,
  ArrowRight,
  Building2,
  Clock,
  Sparkles,
  Star,
  Briefcase,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useSuccession } from "@/hooks/use-entities";
import type { SuccessionPlan } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

type Readiness = "Ready Now" | "Ready 1–2y" | "Ready 3–5y";

const RISK_VARIANT: Record<string, "success" | "warning" | "destructive"> = {
  low: "success",
  medium: "warning",
  high: "destructive",
};

const READINESS_VARIANT: Record<string, "success" | "info" | "secondary" | "destructive"> = {
  "ready now": "success",
  "ready 1-2 years": "info",
  "ready 1–2y": "info",
  "ready 3-5 years": "secondary",
  "ready 3–5y": "secondary",
  "no successor": "destructive",
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

/* ------------------------------------------------------------------ */
/*  Reference data (not backed by SuccessionPlan CRUD)                 */
/* ------------------------------------------------------------------ */

interface Pipeline {
  roleId: string;
  role: string;
  department: string;
  holder: { name: string; tenure: string };
  lanes: { lane: Readiness; people: { name: string; readinessPct: number }[] }[];
}

const PIPELINES: Pipeline[] = [
  {
    roleId: "KR-01",
    role: "Chief Technology Officer",
    department: "Engineering",
    holder: { name: "Sarah Chen", tenure: "4y 2m" },
    lanes: [
      { lane: "Ready Now", people: [{ name: "Diego Torres", readinessPct: 92 }] },
      { lane: "Ready 1–2y", people: [{ name: "Hiroshi Tanaka", readinessPct: 68 }, { name: "Tom Walsh", readinessPct: 55 }] },
      { lane: "Ready 3–5y", people: [{ name: "Raj Sharma", readinessPct: 32 }] },
    ],
  },
  {
    roleId: "KR-03",
    role: "Head of Sales",
    department: "Sales",
    holder: { name: "Marcus Reid", tenure: "2y 6m" },
    lanes: [
      { lane: "Ready Now", people: [{ name: "James Okafor", readinessPct: 85 }] },
      { lane: "Ready 1–2y", people: [{ name: "Carla Nunez", readinessPct: 62 }] },
      { lane: "Ready 3–5y", people: [{ name: "Mark Davies", readinessPct: 41 }, { name: "Lina Park", readinessPct: 38 }] },
    ],
  },
  {
    roleId: "KR-04",
    role: "Head of Design",
    department: "Design",
    holder: { name: "Emma Wilson", tenure: "3y 1m" },
    lanes: [
      { lane: "Ready Now", people: [{ name: "Aisha Khan", readinessPct: 78 }] },
      { lane: "Ready 1–2y", people: [{ name: "Noah Lee", readinessPct: 58 }] },
      { lane: "Ready 3–5y", people: [{ name: "Sofia Reyes", readinessPct: 28 }] },
    ],
  },
  {
    roleId: "KR-06",
    role: "Head of Finance",
    department: "Finance",
    holder: { name: "Lena Müller", tenure: "5y 4m" },
    lanes: [
      { lane: "Ready Now", people: [] },
      { lane: "Ready 1–2y", people: [{ name: "David Chen", readinessPct: 64 }] },
      { lane: "Ready 3–5y", people: [{ name: "Ola Berg", readinessPct: 44 }, { name: "Nina Cole", readinessPct: 35 }] },
    ],
  },
  {
    roleId: "KR-07",
    role: "Head of Operations",
    department: "Operations",
    holder: { name: "Maria Santos", tenure: "2y 9m" },
    lanes: [
      { lane: "Ready Now", people: [{ name: "Pedro Alves", readinessPct: 81 }] },
      { lane: "Ready 1–2y", people: [{ name: "Yuki Mori", readinessPct: 60 }] },
      { lane: "Ready 3–5y", people: [{ name: "Ana Silva", readinessPct: 30 }] },
    ],
  },
];

// Bench strength — 9-box
interface BenchCell {
  performance: "Low" | "Core" | "High";
  potential: "Low" | "Core" | "High";
  employees: { name: string; dept: string }[];
}

const BENCH: BenchCell[] = [
  { performance: "Low", potential: "High", employees: [{ name: "Mark Davies", dept: "Sales" }] },
  { performance: "Core", potential: "High", employees: [{ name: "Aisha Khan", dept: "Design" }, { name: "James Okafor", dept: "Sales" }] },
  { performance: "High", potential: "High", employees: [{ name: "Sarah Chen", dept: "Engineering" }, { name: "Diego Torres", dept: "Engineering" }, { name: "Priya Patel", dept: "People" }] },
  { performance: "Low", potential: "Core", employees: [] },
  { performance: "Core", potential: "Core", employees: [{ name: "Raj Sharma", dept: "Engineering" }, { name: "Emma Wilson", dept: "Design" }, { name: "Pedro Alves", dept: "Operations" }] },
  { performance: "High", potential: "Core", employees: [{ name: "Lena Müller", dept: "Finance" }, { name: "Hiroshi Tanaka", dept: "Engineering" }] },
  { performance: "Low", potential: "Low", employees: [{ name: "Lina Park", dept: "Sales" }] },
  { performance: "Core", potential: "Low", employees: [{ name: "Maria Santos", dept: "Operations" }] },
  { performance: "High", potential: "Low", employees: [{ name: "Carla Nunez", dept: "Sales" }] },
];

interface AtRiskRole {
  roleId: string;
  role: string;
  department: string;
  holder: string;
  riskScore: number;
  reason: string;
  mitigation: string[];
}

const AT_RISK: AtRiskRole[] = [
  {
    roleId: "KR-03",
    role: "Head of Sales",
    department: "Sales",
    holder: "Marcus Reid",
    riskScore: 82,
    reason: "Single internal-ready successor (James Okafor) who is also being courted externally; comp gap flagged.",
    mitigation: ["Fast-track James promotion + comp adjustment", "Begin external exec search in parallel", "Cross-train Carla Nunez as backup"],
  },
  {
    roleId: "KR-06",
    role: "Head of Finance",
    department: "Finance",
    holder: "Lena Müller",
    riskScore: 76,
    reason: "Zero Ready-Now successors; David Chen is 64% ready in 12-18 months window.",
    mitigation: ["Sponsor David for CFO-readiness program", "Engage external recruiter for interim backup", "Document Lena's role-critical playbooks"],
  },
  {
    roleId: "KR-09",
    role: "Engineering Manager — Mobile",
    department: "Engineering",
    holder: "Hiroshi Tanaka",
    riskScore: 71,
    reason: "Bench depth of 1; Hiroshi considering relocation in 6 months.",
    mitigation: ["Hire senior mobile engineer (in progress, req #R-2241)", "Cross-train Tom Walsh on mobile ops", "Pair Hiroshi with Diego as mentor"],
  },
];

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function SuccessionModule() {
  const { items: plans, isLoading } = useSuccession();

  const readyNow = plans.filter((p) => p.readiness?.toLowerCase().includes("ready now") || p.readiness?.toLowerCase() === "ready now").length;
  const highRisk = plans.filter((p) => p.risk?.toLowerCase() === "high").length;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Succession Planning"
        description="Talent pipelines and successors"
        icon={<GitBranch className="h-5 w-5" />}
        breadcrumbs={[{ label: "Talent" }, { label: "Succession" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("succession")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-succession-plan")}>
              <Plus className="h-4 w-4" /> New plan
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Key Roles" value={plans.length} icon={Briefcase} tone="primary" change={2} changeLabel="vs last qtr" />
        <StatCard label="Identified Successors" value={plans.filter((p) => p.successor && p.successor !== "—").length} icon={Users} tone="info" change={5} changeLabel="vs last qtr" trend={[28, 30, 33, 35, 37, 38]} />
        <StatCard label="Ready Now" value={readyNow} icon={UserCheck} tone="success" change={3} changeLabel="vs last qtr" trend={[7, 8, 9, 10, 11, 12]} />
        <StatCard
          label="At-Risk Roles"
          value={highRisk}
          icon={AlertTriangle}
          tone="destructive"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Needs mitigation</span>
              <button className="font-medium text-primary hover:underline">Review →</button>
            </div>
          }
        />
      </div>

      <Tabs defaultValue="pipelines" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="pipelines" className="gap-1.5"><GitBranch className="h-4 w-4" /> Pipelines</TabsTrigger>
          <TabsTrigger value="roles" className="gap-1.5"><Briefcase className="h-4 w-4" /> Key Roles</TabsTrigger>
          <TabsTrigger value="bench" className="gap-1.5"><Users className="h-4 w-4" /> Bench Strength</TabsTrigger>
          <TabsTrigger value="risk" className="gap-1.5"><AlertTriangle className="h-4 w-4" /> Risk</TabsTrigger>
        </TabsList>

        <TabsContent value="pipelines">
          <PipelinesView />
        </TabsContent>
        <TabsContent value="roles">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : plans.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No succession plans"
              description="Add a key role and identify successors to start building your talent pipeline."
              primaryLabel="New plan"
              primaryAction={() => openActionById("create-succession-plan")}
            />
          ) : (
            <KeyRolesTable plans={plans} />
          )}
        </TabsContent>
        <TabsContent value="bench">
          <BenchStrengthView />
        </TabsContent>
        <TabsContent value="risk">
          <RiskView />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Pipelines                                                          */
/* ------------------------------------------------------------------ */

function PipelinesView() {
  return (
    <div className="space-y-5">
      {PIPELINES.map((p) => (
        <Card key={p.roleId}>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                <Briefcase className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-[15px]">{p.role}</CardTitle>
                  <Badge variant="outline" size="sm">{p.roleId}</Badge>
                </div>
                <CardDescription className="mt-0.5 text-[12px]">
                  {p.department} · held by <span className="font-medium text-foreground">{p.holder.name}</span> · {p.holder.tenure}
                </CardDescription>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success(`Opening ${p.role} succession plan`)}>
              Open plan <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {p.lanes.map((lane) => (
                <div
                  key={lane.lane}
                  className={cn(
                    "rounded-xl border border-border p-3",
                    lane.lane === "Ready Now" && "bg-success/5 ring-1 ring-success/15",
                  )}
                >
                  <div className="mb-2 flex items-center justify-between">
                    <Badge variant={READINESS_VARIANT[lane.lane] ?? "secondary"} dot>{lane.lane}</Badge>
                    <span className="text-[12px] tabular-nums text-muted-foreground">{lane.people.length}</span>
                  </div>
                  {lane.people.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border p-4 text-center text-[12px] text-muted-foreground">
                      No successors identified
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {lane.people.map((person) => (
                        <div key={person.name} className="rounded-lg border border-border bg-card p-2.5 transition-colors hover:bg-muted/40">
                          <div className="flex items-center gap-2">
                            <Avatar name={person.name} size="xs" />
                            <span className="flex-1 truncate text-[13px] font-medium text-foreground">{person.name}</span>
                            <span className="text-[11px] font-semibold tabular-nums text-foreground">{person.readinessPct}%</span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                person.readinessPct >= 80 ? "bg-success" : person.readinessPct >= 50 ? "bg-info" : "bg-warning",
                              )}
                              style={{ width: `${person.readinessPct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Key Roles DataTable                                                */
/* ------------------------------------------------------------------ */

function KeyRolesTable({ plans }: { plans: SuccessionPlan[] }) {
  const columns: Column<SuccessionPlan>[] = [
    {
      key: "role",
      header: "Role",
      sticky: true,
      width: "minmax(260px, 1.6fr)",
      sortValue: (r) => r.role,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
            <Briefcase className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.role}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.id} · {r.department}</p>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      width: "140px",
      sortValue: (r) => r.department,
      cell: (r) => <Badge variant="secondary">{r.department}</Badge>,
    },
    {
      key: "holder",
      header: "Current holder",
      width: "minmax(180px, 1fr)",
      sortValue: (r) => r.holder,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Avatar name={r.holder} size="xs" />
          <span className="text-[13px] text-foreground">{r.holder}</span>
        </div>
      ),
    },
    {
      key: "successor",
      header: "Successor",
      width: "minmax(180px, 1fr)",
      sortValue: (r) => r.successor,
      cell: (r) =>
        r.successor && r.successor !== "—" ? (
          <div className="flex items-center gap-2">
            <Avatar name={r.successor} size="xs" />
            <span className="text-[13px] text-foreground">{r.successor}</span>
          </div>
        ) : (
          <span className="text-[12px] text-muted-foreground">No successor</span>
        ),
    },
    {
      key: "readiness",
      header: "Readiness",
      width: "140px",
      sortValue: (r) => r.readiness,
      cell: (r) => <Badge variant={READINESS_VARIANT[r.readiness?.toLowerCase()] ?? "secondary"} dot>{r.readiness}</Badge>,
    },
    {
      key: "risk",
      header: "Risk",
      width: "110px",
      sortValue: (r) => r.risk,
      cell: (r) => <Badge variant={RISK_VARIANT[r.risk?.toLowerCase()] ?? "default"} dot>{capitalize(r.risk)}</Badge>,
    },
    {
      key: "lastReviewed",
      header: "Last reviewed",
      width: "140px",
      sortValue: (r) => r.lastReviewed,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.lastReviewed)}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="succession"
            id={r.id}
            name={r.role}
            editActionId="create-succession-plan"
          />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={plans}
      getRowId={(r) => r.id}
      searchKeys={["role", "department", "holder", "successor", "risk", "readiness"]}
      searchPlaceholder="Search key roles..."
      defaultSort={{ key: "risk", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        { label: "Run review", icon: ShieldCheck, onClick: (sel) => toast.success(`${sel.length} roles queued for review`) },
        { label: "Export", icon: Download, onClick: () => quickExport("key-roles") },
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Bench Strength — 9-box                                             */
/* ------------------------------------------------------------------ */

function BenchStrengthView() {
  const potentialLevels: ("Low" | "Core" | "High")[] = ["High", "Core", "Low"];
  const perfLevels: ("Low" | "Core" | "High")[] = ["Low", "Core", "High"];

  function cellFor(p: "Low" | "Core" | "High", perf: "Low" | "Core" | "High") {
    return BENCH.find((c) => c.potential === p && c.performance === perf)!;
  }

  function cellTone(p: "Low" | "Core" | "High", perf: "Low" | "Core" | "High") {
    const score = (["Low", "Core", "High"].indexOf(p) + 1) * (["Low", "Core", "High"].indexOf(perf) + 1);
    if (score >= 8) return "bg-primary/10 ring-primary/20";
    if (score >= 5) return "bg-info/10 ring-info/15";
    if (score >= 3) return "bg-warning/10 ring-warning/20";
    return "bg-destructive/10 ring-destructive/20";
  }

  function cellLabel(p: "Low" | "Core" | "High", perf: "Low" | "Core" | "High") {
    if (p === "High" && perf === "High") return "Stars";
    if (p === "High" && perf === "Core") return "Future leaders";
    if (p === "High" && perf === "Low") return "Enigma";
    if (p === "Core" && perf === "High") return "Core performers";
    if (p === "Core" && perf === "Core") return "Core players";
    if (p === "Core" && perf === "Low") return "Inconsistent";
    if (p === "Low" && perf === "High") return "Experts";
    if (p === "Low" && perf === "Core") return "Trusted pros";
    return "Underperformers";
  }

  const total = BENCH.reduce((s, c) => s + c.employees.length, 0);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      <Card className="lg:col-span-3">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Talent bench strength</CardTitle>
            <CardDescription>Performance × Potential · click a cell to view talent</CardDescription>
          </div>
          <Badge variant="secondary">{total} mapped</Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <div className="min-w-[640px]">
              {/* Column headers (Performance) */}
              <div className="grid grid-cols-[80px_1fr_1fr_1fr] gap-2">
                <div />
                {perfLevels.map((perf) => (
                  <div key={perf} className="pb-2 text-center text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {perf} performance
                  </div>
                ))}
              </div>
              {/* Rows (Potential) */}
              {potentialLevels.map((pot) => (
                <div key={pot} className="grid grid-cols-[80px_1fr_1fr_1fr] gap-2 pb-2">
                  <div className="flex items-center justify-center">
                    <span className="rotate-180 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground [writing-mode:vertical-rl]">
                      {pot} potential
                    </span>
                  </div>
                  {perfLevels.map((perf) => {
                    const cell = cellFor(pot, perf);
                    return (
                      <button
                        key={perf}
                        type="button"
                        className={cn(
                          "group relative min-h-[140px] rounded-xl border border-border p-3 text-left ring-1 transition-all hover:ring-2 hover:shadow-premium",
                          cellTone(pot, perf),
                        )}
                      >
                        <div className="flex items-start justify-between">
                          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                            {cellLabel(pot, perf)}
                          </span>
                          <Badge variant="secondary" size="sm">{cell.employees.length}</Badge>
                        </div>
                        <div className="mt-2 space-y-1.5">
                          {cell.employees.length === 0 ? (
                            <span className="text-[12px] text-muted-foreground/70">—</span>
                          ) : (
                            cell.employees.map((e) => (
                              <div key={e.name} className="flex items-center gap-2 rounded-full bg-card px-1.5 py-0.5 ring-1 ring-border transition-colors group-hover:bg-muted/40">
                                <Avatar name={e.name} size="xs" />
                                <span className="flex-1 truncate text-[11px] font-medium text-foreground">{e.name}</span>
                                <span className="text-[10px] text-muted-foreground">{e.dept}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Bench summary</CardTitle>
            <CardDescription>Across 14 key roles</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { label: "Stars", count: 3, tone: "bg-primary" },
              { label: "Future leaders", count: 2, tone: "bg-info" },
              { label: "Core performers", count: 2, tone: "bg-success" },
              { label: "Core players", count: 3, tone: "bg-warning" },
              { label: "Underperformers", count: 1, tone: "bg-destructive" },
            ].map((d) => (
              <div key={d.label}>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-foreground">{d.label}</span>
                  <span className="font-semibold tabular-nums text-foreground">{d.count}</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div className={cn("h-full rounded-full", d.tone)} style={{ width: `${(d.count / total) * 100}%` }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
          <CardHeader className="flex-row items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/70 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <CardTitle className="text-[14px]">AI bench insight</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0 text-[13px] text-muted-foreground">
            <p><span className="font-medium text-foreground">3 high-potential employees</span> in the Engineering org could be ready for Director roles within 12 months.</p>
            <p><span className="font-medium text-foreground">Finance bench is thin</span> — no Ready-Now successor for Lena Müller. Recommend sponsoring David Chen for the CFO-readiness program.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Risk view                                                          */
/* ------------------------------------------------------------------ */

function RiskView() {
  return (
    <div className="space-y-4">
      {AT_RISK.map((r) => (
        <Card key={r.roleId} className="border-destructive/20">
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-[15px]">{r.role}</CardTitle>
                  <Badge variant="outline" size="sm">{r.roleId}</Badge>
                  <Badge variant="destructive" dot>High risk</Badge>
                </div>
                <CardDescription className="mt-0.5 text-[12px]">
                  {r.department} · held by <span className="font-medium text-foreground">{r.holder}</span>
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Risk score</span>
              <span className="text-2xl font-semibold tabular-nums text-destructive">{r.riskScore}</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3">
              <p className="text-[12px] font-medium uppercase tracking-wide text-destructive">Why this role is at risk</p>
              <p className="mt-1 text-[13px] text-foreground">{r.reason}</p>
            </div>
            <div>
              <p className="text-[12px] font-medium uppercase tracking-wide text-muted-foreground">Mitigation plan</p>
              <ul className="mt-2 space-y-2">
                {r.mitigation.map((m, i) => (
                  <li key={i} className="flex items-start gap-2 text-[13px]">
                    <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                      <ArrowRight className="h-3 w-3" />
                    </span>
                    <span className="text-foreground">{m}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
          <CardFooter className="justify-between border-t border-border/60">
            <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              <span>Next review in 30 days</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="gap-1.5 text-[13px]" onClick={() => quickExport(`succession-plan-${r.roleId}`)}>
                <Download className="h-3.5 w-3.5" /> Export plan
              </Button>
              <Button variant="subtle" size="sm" className="gap-1.5 text-[13px]" onClick={() => toast.success(`Tracking mitigation for ${r.role}`)}>
                <Star className="h-3.5 w-3.5" /> Track mitigation
              </Button>
            </div>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
