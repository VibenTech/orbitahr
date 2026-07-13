"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  LogOut,
  CalendarClock,
  CheckCircle2,
  Timer,
  AlertTriangle,
  MessageSquare,
  FileText,
  Shield,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useOffboardingProcesses, useEmployees, useExitInterviewsList, useRetentionRisk } from "@/hooks/use-entities";
import type { OffboardingProcess, OffboardingReason, OffboardingStatus } from "@/types";

/* ----------------------------------------------------------------------------
 * Display helpers
 * -------------------------------------------------------------------------- */

const REASON_LABEL: Record<OffboardingReason, string> = {
  RESIGNATION: "Resignation",
  TERMINATION: "Termination",
  CONTRACT_END: "End of contract",
  RETIREMENT: "Retirement",
};

const REASON_TONE: Record<OffboardingReason, "info" | "warning" | "destructive" | "secondary" | "success"> = {
  RESIGNATION: "info",
  TERMINATION: "destructive",
  CONTRACT_END: "secondary",
  RETIREMENT: "success",
};

const STATUS_LABEL: Record<OffboardingStatus, string> = {
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const STATUS_TONE: Record<OffboardingStatus, "default" | "success" | "destructive"> = {
  IN_PROGRESS: "default",
  COMPLETED: "success",
  CANCELLED: "destructive",
};

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

const fmtDateShort = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
};

const daysUntil = (iso: string) => {
  try {
    return Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  } catch {
    return 0;
  }
};

/* ----------------------------------------------------------------------------
 * Static reference data (exit interviews, retention risk)
 * -------------------------------------------------------------------------- */

const EXIT_INTERVIEWS = [
  { id: "ei1", name: "Brian Lee", role: "Account Executive", date: "2025-04-01", sentiment: "positive", score: 4.2, summary: "Loved the team culture, left for higher comp elsewhere." },
  { id: "ei2", name: "Carla Mendes", role: "Recruiter", date: "2025-03-27", sentiment: "neutral", score: 3.4, summary: "Wanted more growth opportunities, workload felt heavy." },
  { id: "ei3", name: "Greg Thompson", role: "Solutions Engineer", date: "2025-03-21", sentiment: "positive", score: 4.5, summary: "Relocated for family reasons. Would recommend as employer." },
  { id: "ei4", name: "Hannah Klein", role: "QA Engineer", date: "2025-03-14", sentiment: "negative", score: 2.8, summary: "Felt underpaid vs market. Suggested clearer career ladders." },
  { id: "ei5", name: "Ivan Petrov", role: "DevOps Engineer", date: "2025-03-09", sentiment: "neutral", score: 3.1, summary: "On-call rotation was unsustainable. Product direction unclear." },
];

const RETENTION_RISK = [
  { id: "r1", name: "Diego Torres", role: "Sr Frontend Engineer", risk: 72, tone: "destructive", reason: "Comp gap detected" },
  { id: "r2", name: "Aisha Khan", role: "Account Executive", risk: 58, tone: "warning", reason: "Long leave, low pulse" },
  { id: "r3", name: "Tom Walsh", role: "Solutions Engineer", risk: 41, tone: "warning", reason: "Engagement down 12%" },
  { id: "r4", name: "Lila Park", role: "Product Designer", risk: 24, tone: "success", reason: "Stable trajectory" },
];

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function OffboardingModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: processes, isLoading } = useOffboardingProcesses();
  const { items: employees } = useEmployees();

  // Map userId → employee details
  const nameMap = React.useMemo(() => {
    const m = new Map<string, { name: string; role: string; department: string; manager: string }>();
    for (const e of employees) {
      m.set(e.id, { name: e.name, role: e.role, department: e.department, manager: e.manager });
    }
    return m;
  }, [employees]);

  const displayName = (userId: string) => nameMap.get(userId)?.name ?? `Employee ${userId.slice(-4).toUpperCase()}`;
  const displayRole = (userId: string) => nameMap.get(userId)?.role ?? "—";
  const displayDept = (userId: string) => nameMap.get(userId)?.department ?? "—";
  const displayManager = (userId: string) => nameMap.get(userId)?.manager ?? "—";

  // Tasks per process — the process list endpoint embeds each process's tasks
  // (see offboardingService.processListInclude), so counts/checklist come from
  // there rather than a separate task-list call.
  const tasksByProcess = React.useMemo(() => {
    const m = new Map<string, { total: number; done: number; items: { label: string; done: boolean }[] }>();
    for (const p of processes) {
      const pTasks: Array<{ title: string; completedAt?: string | null }> = (p as any).tasks ?? [];
      m.set(p.id, {
        total: pTasks.length,
        done: pTasks.filter((t) => !!t.completedAt).length,
        items: pTasks.map((t) => ({ label: t.title, done: !!t.completedAt })),
      });
    }
    return m;
  }, [processes]);

  // Default checklist when no tasks exist (preserves the 4-step canonical list)
  const DEFAULT_CHECKLIST = [
    { label: "Asset return", done: false },
    { label: "Knowledge transfer", done: false },
    { label: "Final pay", done: false },
    { label: "Exit interview", done: false },
  ];

  // Derive display rows
  const rows = processes.map((p) => {
    const taskStats = tasksByProcess.get(p.id);
    const checklist = taskStats?.items?.length ? taskStats.items : DEFAULT_CHECKLIST;
    return {
      id: p.id,
      userId: p.userId,
      name: displayName(p.userId),
      role: displayRole(p.userId),
      department: displayDept(p.userId),
      initiatedById: p.initiatedById ?? "",
      initiatedByName: displayName(p.initiatedById ?? ""),
      lastWorkingDate: p.lastWorkingDate,
      exitDate: p.lastWorkingDate,
      reason: p.reason,
      manager: displayManager(p.userId),
      status: p.status,
      checklist,
      notes: p.notes ?? "",
    };
  });

  // Scheduled: in-progress with exit date in the future (more than 14 days out)
  const scheduled = rows.filter((r) => r.status === "IN_PROGRESS" && daysUntil(r.exitDate) > 14);
  const inProgress = rows.filter((r) => r.status === "IN_PROGRESS" && daysUntil(r.exitDate) <= 14);
  const completed = rows.filter((r) => r.status === "COMPLETED");

  // Selected employee for checklist panel
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const selected = inProgress.find((r) => r.id === selectedId) ?? inProgress[0];

  const inProgressColumns: Column<typeof rows[number]>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{r.userId}</p>
          </div>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      width: "w-[150px]",
      sortValue: (r) => r.reason,
      cell: (r) => <Badge variant={REASON_TONE[r.reason]} size="sm">{REASON_LABEL[r.reason]}</Badge>,
    },
    {
      key: "lastWorkingDate",
      header: "Last Working Day",
      width: "w-[140px]",
      sortValue: (r) => r.lastWorkingDate,
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-foreground">{fmtDate(r.lastWorkingDate)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "w-[130px]",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={STATUS_TONE[r.status]} dot size="sm">{STATUS_LABEL[r.status]}</Badge>,
    },
    {
      key: "initiatedById",
      header: "Initiated By",
      width: "min-w-[160px]",
      sortValue: (r) => r.initiatedByName,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Avatar name={r.initiatedByName || "?"} size="xs" />
          <div className="min-w-0">
            <p className="truncate text-[13px] text-foreground">{r.initiatedByName || "—"}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{r.initiatedById || "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "checklist",
      header: "Checklist Progress",
      width: "min-w-[200px]",
      sortValue: (r) => r.checklist.filter((c) => c.done).length,
      cell: (r) => {
        const done = r.checklist.filter((c) => c.done).length;
        const pct = r.checklist.length === 0 ? 0 : Math.round((done / r.checklist.length) * 100);
        return (
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              {r.checklist.map((c) => (
                <span
                  key={c.label}
                  title={c.label}
                  className={cn(
                    "h-2 w-6 rounded-full",
                    c.done ? "bg-success" : "bg-muted-foreground/30",
                  )}
                />
              ))}
            </div>
            <span className="text-[12px] font-medium tabular-nums text-foreground">{pct}%</span>
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "",
      width: "w-[140px]",
      align: "right",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            variant={selected?.id === r.id ? "subtle" : "ghost"}
            size="sm"
            className="text-[12px]"
            onClick={() => { setSelectedId(r.id); toast.success(`Selected ${r.name}`); }}
          >
            {selected?.id === r.id ? "Selected" : "View"}
          </Button>
          <EntityRowActions
            entity="offboardingProcesses" module="offboarding"
            id={r.id}
            name={r.name}
            editActionId="create-offboarding"
            approveStatus="COMPLETED"
            rejectStatus="CANCELLED"
          />
        </div>
      ),
    },
  ];

  const completedColumns: Column<typeof rows[number]>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{r.userId}</p>
          </div>
        </div>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      width: "w-[150px]",
      sortValue: (r) => r.reason,
      cell: (r) => <Badge variant={REASON_TONE[r.reason]} size="sm">{REASON_LABEL[r.reason]}</Badge>,
    },
    {
      key: "lastWorkingDate",
      header: "Last Working Day",
      width: "w-[140px]",
      sortValue: (r) => r.lastWorkingDate,
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-foreground">{fmtDate(r.lastWorkingDate)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "w-[130px]",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={STATUS_TONE[r.status]} dot size="sm">{STATUS_LABEL[r.status]}</Badge>,
    },
    {
      key: "initiatedById",
      header: "Initiated By",
      width: "min-w-[160px]",
      sortValue: (r) => r.initiatedByName,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <Avatar name={r.initiatedByName || "?"} size="xs" />
          <div className="min-w-0">
            <p className="truncate text-[13px] text-foreground">{r.initiatedByName || "—"}</p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{r.initiatedById || "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="offboardingProcesses" module="offboarding"
            id={r.id}
            name={r.name}
            editActionId="create-offboarding"
          />
        </div>
      ),
    },
  ];

  return (
    <ModuleScaffold>
      <PageHeader
        title="Offboarding"
        description={`${isLoading ? "Loading" : inProgress.length + scheduled.length} in progress · ${completed.length} completed this quarter`}
        icon={<LogOut className="h-5 w-5" />}
        breadcrumbs={[{ label: "People" }, { label: "Offboarding" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Templates — opened")}>
              <FileText className="h-4 w-4" /> Templates
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-offboarding")}>
              <LogOut className="h-4 w-4" /> Start exit
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="In Progress" value={isLoading ? "—" : inProgress.length} change={0} changeLabel={`${scheduled.length} wrap-ups this week`} icon={LogOut} tone="primary" trend={[2, 3, 3, inProgress.length]} />
        <StatCard label="Scheduled" value={isLoading ? "—" : scheduled.length} change={100} changeLabel="next 60 days" icon={CalendarClock} tone="info" trend={[1, 1, 2, scheduled.length]} />
        <StatCard label="Completed (90d)" value={isLoading ? "—" : completed.length} change={22} changeLabel="vs prior 90d" icon={CheckCircle2} tone="success" trend={[7, 8, 10, completed.length]} />
        <StatCard label="Avg Exit Time" value="14d" change={-7} changeLabel="notice to last day" icon={Timer} tone="warning" trend={[18, 16, 15, 14]} />
      </div>

      {/* Main: tabs + right rail */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Tabs defaultValue="in-progress">
            <TabsList scrollable>
              <TabsTrigger value="in-progress">In Progress <Badge variant="default" size="sm" className="ml-1">{inProgress.length}</Badge></TabsTrigger>
              <TabsTrigger value="scheduled">Scheduled <Badge variant="info" size="sm" className="ml-1">{scheduled.length}</Badge></TabsTrigger>
              <TabsTrigger value="completed">Completed <Badge variant="success" size="sm" className="ml-1">{completed.length}</Badge></TabsTrigger>
              <TabsTrigger value="interviews">Exit Interviews <Badge variant="secondary" size="sm" className="ml-1">{EXIT_INTERVIEWS.length}</Badge></TabsTrigger>
            </TabsList>

            <TabsContent value="in-progress">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : inProgress.length === 0 ? (
                <EmptyState
                  icon={LogOut}
                  title="No exits in progress"
                  description="Start an offboarding process to track an employee's exit."
                  primaryLabel="Start exit"
                  primaryAction={() => openActionById("create-offboarding")}
                />
              ) : (
                <DataTable
                  columns={inProgressColumns}
                  data={inProgress}
                  getRowId={(r) => r.id}
                  searchKeys={["name", "userId", "role", "manager", "department", "initiatedByName", "initiatedById", "reason", "status"]}
                  searchPlaceholder="Search exiting employees…"
                  pageSize={10}
                  defaultSort={{ key: "lastWorkingDate", dir: "asc" }}
                  exportable={false}
                  caption="Exits in progress"
                />
              )}
            </TabsContent>

            <TabsContent value="scheduled">
              <ScheduledList employees={scheduled} />
            </TabsContent>

            <TabsContent value="completed">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : completed.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="No completed exits"
                  description="Completed offboarding processes will appear here."
                />
              ) : (
                <DataTable
                  columns={completedColumns}
                  data={completed}
                  getRowId={(r) => r.id}
                  searchKeys={["name", "userId", "role", "manager", "department", "initiatedByName", "initiatedById", "reason", "status"]}
                  searchPlaceholder="Search completed exits…"
                  pageSize={8}
                  defaultSort={{ key: "lastWorkingDate", dir: "desc" }}
                  caption="Completed exits"
                />
              )}
            </TabsContent>

            <TabsContent value="interviews">
              <ExitInterviewsList />
            </TabsContent>
          </Tabs>
        </div>

        {/* Right rail */}
        <div className="flex flex-col gap-6">
          {/* Selected employee checklist */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="text-[15px]">Exit Checklist</CardTitle>
                <CardDescription className="text-xs">Selected employee</CardDescription>
              </div>
              <Button variant="ghost" size="icon-sm" onClick={() => toast.success("Exit document — opened")}>
                <FileText className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              {!selected ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="No employee selected"
                  description="Select an in-progress exit to view its checklist."
                />
              ) : (
                <React.Fragment>
                  <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3">
                    <Avatar name={selected.name} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-foreground">{selected.name}</p>
                      <p className="truncate text-[12px] text-muted-foreground">{selected.role} · {selected.department}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-muted-foreground">Exit date</p>
                      <p className="text-[13px] font-medium tabular-nums text-foreground">{fmtDateShort(selected.exitDate)}</p>
                    </div>
                  </div>

                  {/* Overall progress */}
                  {(() => {
                    const done = selected.checklist.filter((c) => c.done).length;
                    const pct = selected.checklist.length === 0 ? 0 : Math.round((done / selected.checklist.length) * 100);
                    return (
                      <div className="mt-4">
                        <div className="mb-1.5 flex items-center justify-between text-[12px]">
                          <span className="text-muted-foreground">Overall progress</span>
                          <span className="font-medium tabular-nums text-foreground">{pct}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-gradient-to-r from-primary to-indigo-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })()}

                  <div className="mt-4 space-y-2">
                    {selected.checklist.map((c) => (
                      <div
                        key={c.label}
                        className={cn(
                          "flex items-center gap-3 rounded-lg border p-2.5",
                          c.done ? "border-success/20 bg-success/5" : "border-border",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border",
                            c.done ? "border-success bg-success text-white" : "border-border bg-card",
                          )}
                        >
                          {c.done && <CheckCircle2 className="h-3.5 w-3.5" />}
                        </span>
                        <span className={cn("flex-1 text-[13px]", c.done ? "text-muted-foreground" : "text-foreground font-medium")}>
                          {c.label}
                        </span>
                        {c.done ? (
                          <Badge variant="success" size="sm">Done</Badge>
                        ) : (
                          <Badge variant="warning" size="sm" dot>Pending</Badge>
                        )}
                      </div>
                    ))}
                  </div>

                  <Button variant="gradient" size="sm" className="mt-4 w-full gap-1.5" onClick={() => toast.success("Checklist advanced")}>
                    Advance checklist <LogOut className="h-3.5 w-3.5" />
                  </Button>
                </React.Fragment>
              )}
            </CardContent>
          </Card>

          {/* Retention risk widget */}
          <RetentionRiskWidget />
        </div>
      </div>
    </ModuleScaffold>
  );
}

/* ---------------- Scheduled list ---------------- */

function ScheduledList({ employees }: { employees: { id: string; name: string; role: string; department: string; exitDate: string; reason: OffboardingReason; manager: string }[] }) {
  if (employees.length === 0) {
    return (
      <EmptyState
        icon={CalendarClock}
        title="No scheduled exits"
        description="Future-dated exits will appear here once they're scheduled."
      />
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {employees.map((e) => {
        const days = daysUntil(e.exitDate);
        return (
          <Card key={e.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={e.name} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-foreground">{e.name}</p>
                  <p className="truncate text-[12px] text-muted-foreground">{e.role} · {e.department}</p>
                </div>
              </div>
              <Badge variant={REASON_TONE[e.reason]} size="sm">{REASON_LABEL[e.reason]}</Badge>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border/60 pt-3">
              <div>
                <p className="text-[11px] text-muted-foreground">Exit date</p>
                <p className="text-[13px] font-medium text-foreground">{fmtDate(e.exitDate)}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Days remaining</p>
                <p className="text-[13px] font-medium text-primary">{days}d</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Manager</p>
                <p className="text-[13px] font-medium text-foreground">{e.manager}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Checklist</p>
                <p className="text-[13px] font-medium text-foreground">0/4 started</p>
              </div>
            </div>
            <Button variant="outline" size="sm" className="mt-4 w-full gap-1.5" onClick={() => toast.success("Exit process started")}>
              <FileText className="h-3.5 w-3.5" /> Start exit process
            </Button>
          </Card>
        );
      })}
    </div>
  );
}

function RetentionRiskWidget() {
  const { data: riskData } = useRetentionRisk();
  const list = riskData && riskData.length > 0 ? riskData : RETENTION_RISK;
  return (
    <Card className="border-warning/20 bg-gradient-to-br from-warning/5 via-card to-card">
      <CardHeader className="flex-row items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/15 text-warning">
          <Shield className="h-4 w-4" />
        </div>
        <div>
          <CardTitle className="text-[15px]">Retention Risk</CardTitle>
          <CardDescription className="text-xs">AI-flagged flight risks · {list.length} watched</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {list.map((r: any) => (
          <div key={r.id} className="rounded-lg border border-border/60 bg-card p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Avatar name={r.name} size="xs" />
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{r.role}</p>
                </div>
              </div>
              <Badge
                variant={r.tone === "destructive" ? "destructive" : r.tone === "warning" ? "warning" : "success"}
                size="sm"
              >
                {r.risk}%
              </Badge>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full",
                  r.tone === "destructive" && "bg-destructive",
                  r.tone === "warning" && "bg-warning",
                  r.tone === "success" && "bg-success",
                )}
                style={{ width: `${r.risk}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">{r.reason}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

/* ---------------- Exit interviews ---------------- */

function ExitInterviewsList() {
  const { data: interviewData } = useExitInterviewsList();
  const interviewsList = interviewData && interviewData.length > 0 ? interviewData : EXIT_INTERVIEWS;

  const sentimentMap: Record<string, { tone: "success" | "warning" | "destructive"; label: string }> = {
    positive: { tone: "success", label: "Positive" },
    neutral: { tone: "warning", label: "Neutral" },
    negative: { tone: "destructive", label: "Negative" },
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {interviewsList.map((iv: any) => {
        const s = sentimentMap[iv.sentiment] ?? { tone: "warning", label: iv.sentiment || "Neutral" };
        return (
          <Card key={iv.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={iv.name} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-foreground">{iv.name}</p>
                  <p className="truncate text-[12px] text-muted-foreground">{iv.role}</p>
                </div>
              </div>
              <Badge variant={s.tone} dot size="sm">{s.label}</Badge>
            </div>
            <div className="mt-3 flex items-center gap-3 text-[12px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5" />
                {fmtDate(iv.date)}
              </span>
              <span className="inline-flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" />
                Score <span className="font-medium tabular-nums text-foreground">{iv.score}/5</span>
              </span>
            </div>
            <p className="mt-3 rounded-lg border border-border/60 bg-muted/20 p-3 text-[13px] leading-snug text-foreground">
              &ldquo;{iv.summary}&rdquo;
            </p>
          </Card>
        );
      })}
    </div>
  );
}
