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
import { OrbitaDialog, OrbitaDialogContent, OrbitaDialogHeader, OrbitaDialogBody } from "@/components/ui/orbita-dialog";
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
  Clock,
  Sparkles,
  Check,
  Briefcase,
} from "lucide-react";
import { openActionById } from "@/lib/orbita/action-registry";
import { useCan } from "@/hooks/use-permission";
import { openSuccessionPlanDetail } from "@/components/shell";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useSuccession } from "@/hooks/use-entities";
import {
  useSuccessionPipelines,
  useSuccessionRisk,
  useSuccessionBench,
  type SuccessionBenchCell,
  type SuccessionRiskRole,
} from "@/hooks/use-succession-views";
import { exportKeyRolesReport, exportRiskReport, exportSuccessionPlanRow } from "@/lib/succession-report";
import type { SuccessionPlan } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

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

const capitalize = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function SuccessionModule() {
  const { items: plans, isLoading, update } = useSuccession();
  const canExport = useCan("succession", "export");
  const canCreate = useCan("succession", "create");
  const [tab, setTab] = React.useState("pipelines");

  const readyNow = plans.filter((p) => p.readiness?.toLowerCase() === "ready now").length;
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
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => exportKeyRolesReport(plans)}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            {canCreate && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-succession-plan")}>
                <Plus className="h-4 w-4" /> New plan
              </Button>
            )}
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Key Roles" value={plans.length} icon={Briefcase} tone="primary" />
        <StatCard label="Identified Successors" value={plans.filter((p) => p.successor && p.successor !== "—").length} icon={Users} tone="info" />
        <StatCard label="Ready Now" value={readyNow} icon={UserCheck} tone="success" />
        <StatCard
          label="At-Risk Roles"
          value={highRisk}
          icon={AlertTriangle}
          tone="destructive"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Needs mitigation</span>
              <button className="font-medium text-primary hover:underline" onClick={() => setTab("risk")}>
                Review →
              </button>
            </div>
          }
        />
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="pipelines" className="gap-1.5"><GitBranch className="h-4 w-4" /> Pipelines</TabsTrigger>
          <TabsTrigger value="roles" className="gap-1.5"><Briefcase className="h-4 w-4" /> Key Roles</TabsTrigger>
          <TabsTrigger value="bench" className="gap-1.5"><Users className="h-4 w-4" /> Bench Strength</TabsTrigger>
          <TabsTrigger value="risk" className="gap-1.5"><AlertTriangle className="h-4 w-4" /> Risk</TabsTrigger>
        </TabsList>

        <TabsContent value="pipelines">
          <PipelinesView plans={plans} />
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
              primaryLabel={canCreate ? "New plan" : undefined}
              primaryAction={() => openActionById("create-succession-plan")}
            />
          ) : (
            <KeyRolesTable plans={plans} update={update} />
          )}
        </TabsContent>
        <TabsContent value="bench">
          <BenchStrengthView />
        </TabsContent>
        <TabsContent value="risk">
          <RiskView plans={plans} update={update} />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Pipelines                                                          */
/* ------------------------------------------------------------------ */

function PipelinesView({ plans }: { plans: SuccessionPlan[] }) {
  const { pipelines, isLoading } = useSuccessionPipelines();
  const canCreate = useCan("succession", "create");

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (pipelines.length === 0) {
    return (
      <EmptyState
        icon={GitBranch}
        title="No pipelines yet"
        description="Add a key role to start mapping successors into readiness lanes."
        primaryLabel={canCreate ? "New plan" : undefined}
        primaryAction={() => openActionById("create-succession-plan")}
      />
    );
  }

  return (
    <div className="space-y-5">
      {pipelines.map((p) => (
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
            <Button
              variant="ghost"
              size="sm"
              className="gap-1 text-[13px]"
              onClick={() => {
                const plan = plans.find((pl) => pl.code === p.roleId);
                if (plan) openSuccessionPlanDetail(plan);
                else toast.error("Couldn't find this key role — try refreshing.");
              }}
            >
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
                    <Badge variant={READINESS_VARIANT[lane.lane.toLowerCase()] ?? "secondary"} dot>{lane.lane}</Badge>
                    <span className="text-[12px] tabular-nums text-muted-foreground">{lane.people.length}</span>
                  </div>
                  {lane.people.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border p-4 text-center text-[12px] text-muted-foreground">
                      No successors identified
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {lane.people.map((person) => (
                        <div key={person.employeeId} className="rounded-lg border border-border bg-card p-2.5 transition-colors hover:bg-muted/40">
                          <div className="flex items-center gap-2">
                            <EmployeeAvatar name={person.name} size="xs" />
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

function KeyRolesTable({
  plans,
  update,
}: {
  plans: SuccessionPlan[];
  update: (id: string, patch: Partial<SuccessionPlan>) => Promise<SuccessionPlan>;
}) {
  const canEdit = useCan("succession", "edit");
  const canExport = useCan("succession", "export");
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
            <p className="truncate text-[11px] text-muted-foreground">{r.code} · {r.department}</p>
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
          <EmployeeAvatar name={r.holder} size="xs" />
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
            <EmployeeAvatar name={r.successor} size="xs" />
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
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon-sm" title="Open plan" onClick={() => openSuccessionPlanDetail(r)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <EntityRowActions
            entity="succession" module="succession"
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
      onRowClick={(r) => openSuccessionPlanDetail(r)}
      searchKeys={["role", "department", "holder", "successor", "risk", "readiness"]}
      searchPlaceholder="Search key roles..."
      defaultSort={{ key: "risk", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        ...(canEdit ? [{
          label: "Run review",
          icon: ShieldCheck,
          onClick: async (sel: SuccessionPlan[]) => {
            await Promise.all(sel.map((r) => update(r.id, { lastReviewedAt: new Date().toISOString() })));
            toast.success(`${sel.length} role${sel.length === 1 ? "" : "s"} marked as reviewed`);
          },
        }] : []),
        ...(canExport ? [{ label: "Export", icon: Download, onClick: (sel: SuccessionPlan[]) => exportKeyRolesReport(sel.length ? sel : plans) }] : []),
      ]}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Bench Strength — 9-box                                             */
/* ------------------------------------------------------------------ */

const CELL_LABEL: Record<string, string> = {
  "High-High": "Stars",
  "High-Core": "Future leaders",
  "High-Low": "Enigma",
  "Core-High": "Core performers",
  "Core-Core": "Core players",
  "Core-Low": "Inconsistent",
  "Low-High": "Experts",
  "Low-Core": "Trusted pros",
  "Low-Low": "Underperformers",
};

function cellTone(potential: string, performance: string): string {
  const rank = (v: string) => (v === "Low" ? 1 : v === "Core" ? 2 : 3);
  const score = rank(potential) * rank(performance);
  if (score >= 8) return "bg-primary/10 ring-primary/20";
  if (score >= 5) return "bg-info/10 ring-info/15";
  if (score >= 3) return "bg-warning/10 ring-warning/20";
  return "bg-destructive/10 ring-destructive/20";
}

function BenchStrengthView() {
  const { bench, isLoading } = useSuccessionBench();
  const { risks } = useSuccessionRisk();
  const [selectedCell, setSelectedCell] = React.useState<SuccessionBenchCell | null>(null);

  const potentialLevels: ("High" | "Core" | "Low")[] = ["High", "Core", "Low"];
  const perfLevels: ("Low" | "Core" | "High")[] = ["Low", "Core", "High"];

  function cellFor(potential: string, performance: string): SuccessionBenchCell {
    return (
      bench.cells.find((c) => c.potential === potential && c.performance === performance) ?? {
        potential: potential as SuccessionBenchCell["potential"],
        performance: performance as SuccessionBenchCell["performance"],
        employees: [],
      }
    );
  }

  const highPotentialCount = bench.cells
    .filter((c) => c.potential === "High")
    .reduce((s, c) => s + c.employees.length, 0);
  const topRisk = risks[0];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
      <Card className="lg:col-span-3">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Talent bench strength</CardTitle>
            <CardDescription>Performance × Potential · rated via Performance → Calibration · click a cell to view talent</CardDescription>
          </div>
          <Badge variant="secondary">{bench.totalRated} mapped</Badge>
        </CardHeader>
        <CardContent>
          {bench.totalRated === 0 ? (
            <EmptyState
              size="sm"
              icon={Users}
              title="No calibration ratings yet"
              description="Rate employees on performance and potential from Performance → Calibration to populate this grid."
            />
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[640px]">
                <div className="grid grid-cols-[80px_1fr_1fr_1fr] gap-2">
                  <div />
                  {perfLevels.map((perf) => (
                    <div key={perf} className="pb-2 text-center text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {perf} performance
                    </div>
                  ))}
                </div>
                {potentialLevels.map((pot) => (
                  <div key={pot} className="grid grid-cols-[80px_1fr_1fr_1fr] gap-2 pb-2">
                    <div className="flex items-center justify-center">
                      <span className="rotate-180 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground [writing-mode:vertical-rl]">
                        {pot} potential
                      </span>
                    </div>
                    {perfLevels.map((perf) => {
                      const cell = cellFor(pot, perf);
                      const label = CELL_LABEL[`${pot}-${perf}`] ?? `${pot}/${perf}`;
                      return (
                        <button
                          key={perf}
                          type="button"
                          onClick={() => cell.employees.length > 0 && setSelectedCell(cell)}
                          className={cn(
                            "group relative min-h-[140px] rounded-xl border border-border p-3 text-left ring-1 transition-all hover:ring-2 hover:shadow-premium",
                            cellTone(pot, perf),
                          )}
                        >
                          <div className="flex items-start justify-between">
                            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</span>
                            <Badge variant="secondary" size="sm">{cell.employees.length}</Badge>
                          </div>
                          <div className="mt-2 space-y-1.5">
                            {cell.employees.length === 0 ? (
                              <span className="text-[12px] text-muted-foreground/70">—</span>
                            ) : (
                              cell.employees.slice(0, 4).map((e) => (
                                <div key={e.name} className="flex items-center gap-2 rounded-full bg-card px-1.5 py-0.5 ring-1 ring-border transition-colors group-hover:bg-muted/40">
                                  <EmployeeAvatar name={e.name} size="xs" />
                                  <span className="flex-1 truncate text-[11px] font-medium text-foreground">{e.name}</span>
                                  <span className="text-[10px] text-muted-foreground">{e.dept}</span>
                                </div>
                              ))
                            )}
                            {cell.employees.length > 4 && (
                              <span className="text-[11px] text-muted-foreground">+{cell.employees.length - 4} more</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Bench summary</CardTitle>
            <CardDescription>{bench.totalRated} rated {bench.totalRated === 1 ? "employee" : "employees"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {bench.summary.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">No ratings yet.</p>
            ) : (
              bench.summary.map((d) => (
                <div key={d.label}>
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="text-foreground">{d.label}</span>
                    <span className="font-semibold tabular-nums text-foreground">{d.count}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(d.count / bench.totalRated) * 100}%` }} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
          <CardHeader className="flex-row items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/70 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <CardTitle className="text-[14px]">Bench insight</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0 text-[13px] text-muted-foreground">
            {highPotentialCount > 0 ? (
              <p><span className="font-medium text-foreground">{highPotentialCount} high-potential employee{highPotentialCount === 1 ? "" : "s"}</span> could be ready for larger roles within 12 months.</p>
            ) : (
              <p>No high-potential employees identified yet — rate more employees via Performance → Calibration.</p>
            )}
            {topRisk ? (
              <p><span className="font-medium text-foreground">{topRisk.role} bench is thin</span> — {topRisk.reason}</p>
            ) : (
              <p>No elevated-risk roles right now.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <OrbitaDialog open={!!selectedCell} onOpenChange={(v) => !v && setSelectedCell(null)}>
        <OrbitaDialogContent size="sm">
          {selectedCell && (
            <>
              <OrbitaDialogHeader
                title={CELL_LABEL[`${selectedCell.potential}-${selectedCell.performance}`] ?? "Talent"}
                description={`${selectedCell.potential} potential · ${selectedCell.performance} performance`}
                icon={<Users className="h-5 w-5" />}
              />
              <OrbitaDialogBody className="space-y-2">
                {selectedCell.employees.map((e) => (
                  <div key={e.name} className="flex items-center gap-2 rounded-lg border border-border p-2">
                    <EmployeeAvatar name={e.name} size="xs" />
                    <span className="flex-1 truncate text-[13px] font-medium text-foreground">{e.name}</span>
                    <span className="text-[12px] text-muted-foreground">{e.dept}</span>
                  </div>
                ))}
                <p className="pt-2 text-[12px] text-muted-foreground">
                  Ratings are set from Performance → Calibration.
                </p>
              </OrbitaDialogBody>
            </>
          )}
        </OrbitaDialogContent>
      </OrbitaDialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Risk view                                                          */
/* ------------------------------------------------------------------ */

function RiskView({
  plans,
  update,
}: {
  plans: SuccessionPlan[];
  update: (id: string, patch: Partial<SuccessionPlan>) => Promise<SuccessionPlan>;
}) {
  const { risks, isLoading } = useSuccessionRisk();
  const canExport = useCan("succession", "export");
  const canEdit = useCan("succession", "edit");

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (risks.length === 0) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="No elevated-risk roles"
        description="Every key role is currently marked low risk. Nice work."
      />
    );
  }

  // useCrud shows the success and error toasts.
  const markReviewed = async (risk: SuccessionRiskRole) => {
    const plan = plans.find((pl) => pl.code === risk.roleId);
    if (!plan) {
      toast.error("Couldn't find this key role — try refreshing.");
      return;
    }
    await update(plan.id, { lastReviewedAt: new Date().toISOString() }).catch(() => undefined);
  };

  return (
    <div className="space-y-4">
      {canExport && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" className="gap-1.5 text-[13px]" onClick={() => exportRiskReport(risks)}>
            <Download className="h-3.5 w-3.5" /> Export all
          </Button>
        </div>
      )}
      {risks.map((r) => (
        <Card key={r.roleId} className={cn(r.riskLevel === "HIGH" ? "border-destructive/20" : "border-warning/20")}>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1",
                  r.riskLevel === "HIGH" ? "bg-destructive/10 text-destructive ring-destructive/20" : "bg-warning/10 text-warning ring-warning/20",
                )}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-[15px]">{r.role}</CardTitle>
                  <Badge variant="outline" size="sm">{r.roleId}</Badge>
                  <Badge variant={r.riskLevel === "HIGH" ? "destructive" : "warning"} dot>
                    {r.riskLevel === "HIGH" ? "High" : "Medium"} risk
                  </Badge>
                </div>
                <CardDescription className="mt-0.5 text-[12px]">
                  {r.department} · held by <span className="font-medium text-foreground">{r.holder}</span>
                </CardDescription>
              </div>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Risk score</span>
              <span className={cn("text-2xl font-semibold tabular-nums", r.riskLevel === "HIGH" ? "text-destructive" : "text-warning")}>
                {r.riskScore}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3">
              <p className="text-[12px] font-medium uppercase tracking-wide text-destructive">Why this role is at risk</p>
              <p className="mt-1 text-[13px] text-foreground">{r.reason}</p>
            </div>
            {r.mitigation.length > 0 && (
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
            )}
          </CardContent>
          {(canEdit || canExport) && <CardFooter className="justify-between border-t border-border/60">
            {canEdit && (
              <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                <span>Use Edit on the key role to change its steps</span>
              </div>
            )}
            <div className="flex gap-2">
              {canExport && (
                <Button variant="outline" size="sm" className="gap-1.5 text-[13px]" onClick={() => exportSuccessionPlanRow(r)}>
                  <Download className="h-3.5 w-3.5" /> Export plan
                </Button>
              )}
              {canEdit && (
                <Button variant="subtle" size="sm" className="gap-1.5 text-[13px]" onClick={() => markReviewed(r)}>
                  <Check className="h-3.5 w-3.5" /> Mark reviewed
                </Button>
              )}
            </div>
          </CardFooter>}
        </Card>
      ))}
    </div>
  );
}
