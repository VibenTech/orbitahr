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
  LogIn,
  UserPlus,
  CheckCircle2,
  Clock,
  ListTodo,
  CalendarDays,
  FileText,
  MoreHorizontal,
  ClipboardCheck,
  ArrowRight,
  Download,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useOnboardingProcesses, useEmployees, useTodayTasks, useUpcomingStarts, useOnboardingTemplates } from "@/hooks/use-entities";
import type { OnboardingProcess, OnboardingStatus } from "@/types";

type Stage = "pre-boarding" | "week-1" | "week-2-4";

const STAGE_CONFIG: Record<Stage, { label: string; color: string; bg: string; tone: "info" | "primary" | "success" }> = {
  "pre-boarding": { label: "Pre-boarding", color: "bg-info", bg: "bg-info/5", tone: "info" },
  "week-1": { label: "Week 1", color: "bg-primary", bg: "bg-primary/5", tone: "primary" },
  "week-2-4": { label: "Week 2–4", color: "bg-success", bg: "bg-success/5", tone: "success" },
};

/* ----------------------------------------------------------------------------
 * Static reference data (templates, today's checklist, upcoming starts)
 * -------------------------------------------------------------------------- */

const TODAY_TASKS = [
  { id: "tt1", title: "Send welcome email to Liam O'Connor", done: false, due: "10:00", assignee: "Noah Bennett" },
  { id: "tt2", title: "Provision laptop & MFA for Yuki Tanaka", done: false, due: "11:30", assignee: "Pavel Novák" },
  { id: "tt3", title: "Schedule Day-1 orientation for Marcus Reid", done: true, due: "Done", assignee: "Noah Bennett" },
  { id: "tt4", title: "Buddy intro call — Karim Aboud", done: false, due: "14:00", assignee: "Elena Rossi" },
  { id: "tt5", title: "Finance forms — Maya Cohen", done: true, due: "Done", assignee: "Felipe Costa" },
  { id: "tt6", title: "HRIS profile — Ingrid Larsen", done: false, due: "16:00", assignee: "Noah Bennett" },
];

const UPCOMING_STARTS = [
  { id: "us1", name: "Liam O'Connor", role: "Account Executive", date: "Apr 14", days: 7 },
  { id: "us2", name: "Yuki Tanaka", role: "Product Designer", date: "Apr 14", days: 7 },
  { id: "us3", name: "Rafael Souza", role: "Mobile Engineer", date: "Apr 21", days: 14 },
  { id: "us4", name: "Hana Müller", role: "Recruiter", date: "May 5", days: 28 },
];

const TEMPLATES = [
  { id: "t1", name: "Engineering — Standard", stages: 4, duration: "4 weeks", tasks: 17, used: 38 },
  { id: "t2", name: "Sales — AE onboarding", stages: 3, duration: "3 weeks", tasks: 14, used: 22 },
  { id: "t3", name: "Design — Product Designer", stages: 4, duration: "5 weeks", tasks: 19, used: 9 },
  { id: "t4", name: "Operations — Analyst", stages: 3, duration: "2 weeks", tasks: 13, used: 12 },
];

/* ----------------------------------------------------------------------------
 * Helpers
 * -------------------------------------------------------------------------- */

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

const daysBetween = (a: string, b: string) => {
  try {
    return Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000));
  } catch {
    return 0;
  }
};

const todayIso = () => new Date().toISOString().slice(0, 10);

// Derive a stage from start date and target date
function deriveStage(p: OnboardingProcess): Stage {
  const today = todayIso();
  if (p.startDate > today) return "pre-boarding";
  const sinceStart = daysBetween(p.startDate, today);
  if (sinceStart <= 7) return "week-1";
  return "week-2-4";
}

function deriveProgress(p: OnboardingProcess, taskCount: number, completedCount: number): number {
  if (p.status === "COMPLETED") return 100;
  if (taskCount === 0) {
    // Fallback: derive from elapsed time vs target
    if (!p.targetDate) return 30;
    const total = daysBetween(p.startDate, p.targetDate) || 1;
    const elapsed = daysBetween(p.startDate, todayIso());
    return Math.min(99, Math.max(0, Math.round((elapsed / total) * 100)));
  }
  return Math.min(99, Math.round((completedCount / taskCount) * 100));
}

export function OnboardingModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: processes, isLoading } = useOnboardingProcesses();
  const { items: employees } = useEmployees();
  const { data: todayTasksData } = useTodayTasks();
  const { data: upcomingStartsData } = useUpcomingStarts();
  const { data: templatesData } = useOnboardingTemplates();

  const todayTasksList = todayTasksData && todayTasksData.length > 0 ? todayTasksData : TODAY_TASKS;
  const upcomingStartsList = upcomingStartsData && upcomingStartsData.length > 0 ? upcomingStartsData : UPCOMING_STARTS;
  const templatesList = templatesData && templatesData.length > 0 ? templatesData : TEMPLATES;

  const [activeTemplate, setActiveTemplate] = React.useState<string>("t1");

  // Map userId → employee details
  const nameMap = React.useMemo(() => {
    const m = new Map<string, { name: string; role: string; department: string; manager: string }>();
    for (const e of employees) {
      m.set(e.id, { name: e.name, role: e.role, department: e.department, manager: e.manager });
    }
    return m;
  }, [employees]);

  const displayName = (userId: string) => nameMap.get(userId)?.name ?? `Employee ${userId.slice(-4).toUpperCase()}`;
  const displayRole = (userId: string) => nameMap.get(userId)?.role ?? "New hire";
  const displayDept = (userId: string) => nameMap.get(userId)?.department ?? "—";
  const displayManager = (userId: string) => nameMap.get(userId)?.manager ?? "—";

  // Tasks per process — the process list endpoint embeds each process's tasks
  // (see onboardingService.processListInclude), so we derive counts from there
  // rather than a separate task-list call.
  const tasksByProcess = React.useMemo(() => {
    const m = new Map<string, { total: number; done: number }>();
    for (const p of processes) {
      const pTasks: Array<{ completedAt?: string | null }> = (p as any).tasks ?? [];
      m.set(p.id, { total: pTasks.length, done: pTasks.filter((t) => !!t.completedAt).length });
    }
    return m;
  }, [processes]);

  // ─── KPI stats (computed from live data) ────────────────────
  const inProgress = processes.filter((p) => p.status === "IN_PROGRESS").length;
  const completed = processes.filter((p) => p.status === "COMPLETED").length;
  const pending = processes.filter((p) => p.status === "PENDING").length;
  const tasksPending = React.useMemo(
    () =>
      processes.reduce((sum, p) => {
        const pTasks: Array<{ completedAt?: string | null }> = (p as any).tasks ?? [];
        return sum + pTasks.filter((t) => !t.completedAt).length;
      }, 0),
    [processes],
  );

  // Compute a display row from each process
  const hires = processes.map((p) => {
    const taskStats = tasksByProcess.get(p.id) ?? { total: 0, done: 0 };
    const stage = deriveStage(p);
    const progress = deriveProgress(p, taskStats.total, taskStats.done);
    return {
      id: p.id,
      userId: p.userId,
      name: displayName(p.userId),
      role: displayRole(p.userId),
      department: displayDept(p.userId),
      startDate: p.startDate,
      targetDate: p.targetDate ?? "",
      initiatedById: p.initiatedById ?? "",
      initiatedByName: displayName(p.initiatedById),
      stage,
      progress,
      tasksDone: taskStats.done,
      tasksTotal: taskStats.total,
      manager: displayManager(p.userId),
      status: p.status,
      notes: p.notes ?? "",
    };
  });

  const columns: Column<typeof hires[number]>[] = [
    {
      key: "name",
      header: "New Hire",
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
      key: "startDate",
      header: "Start Date",
      width: "w-[120px]",
      sortValue: (r) => r.startDate,
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-foreground">{fmtDate(r.startDate)}</span>
      ),
    },
    {
      key: "targetDate",
      header: "Target Date",
      width: "w-[120px]",
      sortValue: (r) => r.targetDate,
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-muted-foreground">
          {r.targetDate ? fmtDate(r.targetDate) : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "w-[140px]",
      sortValue: (r) => r.status,
      cell: (r) => {
        const tone = r.status === "COMPLETED" ? "success" : r.status === "IN_PROGRESS" ? "primary" : "secondary";
        const label = r.status === "COMPLETED" ? "Completed" : r.status === "IN_PROGRESS" ? "In progress" : r.status === "PENDING" ? "Pending" : r.status;
        return <Badge variant={tone as any} dot size="sm">{label}</Badge>;
      },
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
      key: "notes",
      header: "Notes",
      width: "min-w-[200px]",
      sortValue: (r) => r.notes,
      cell: (r) => (
        <p className="line-clamp-2 text-[12px] text-muted-foreground">{r.notes || "—"}</p>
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
            entity="onboardingProcesses" module="onboarding"
            id={r.id}
            name={r.name}
            editActionId="create-onboarding-task"
            approveStatus="COMPLETED"
          />
        </div>
      ),
    },
  ];

  return (
    <ModuleScaffold>
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            Onboarding
            <Badge variant="info" dot size="sm">{isLoading ? "—" : inProgress + pending} active</Badge>
          </span>
        }
        description={`${isLoading ? "Loading" : inProgress + pending} new hires in progress`}
        icon={<LogIn className="h-5 w-5" />}
        breadcrumbs={[{ label: "People" }, { label: "Onboarding" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Templates — opened")}>
              <FileText className="h-4 w-4" /> Templates
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-onboarding-task")}>
              <UserPlus className="h-4 w-4" /> Start onboarding
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="In Progress" value={isLoading ? "—" : inProgress + pending} change={20} changeLabel="vs last month" icon={LogIn} tone="primary" trend={[4, 5, 5, inProgress + pending]} />
        <StatCard label="Completed" value={isLoading ? "—" : completed} change={33} changeLabel="100% on time" icon={CheckCircle2} tone="success" trend={[8, 9, 11, completed]} />
        <StatCard label="Avg Time" value="4.2 days" change={-12} changeLabel="to productive" icon={Clock} tone="info" trend={[5.1, 4.8, 4.5, 4.2]} />
        <StatCard label="Tasks Pending" value={isLoading ? "—" : tasksPending} change={-8} changeLabel={`across ${inProgress + pending} hires`} icon={ListTodo} tone="warning" trend={[24, 22, 20, tasksPending]} />
      </div>

      {/* Two-column: pipeline + right rail */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Pipeline */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Onboarding Pipeline</CardTitle>
                <CardDescription>{isLoading ? "Loading…" : `${inProgress + pending} active · drag hires through stages`}</CardDescription>
              </div>
              <Button variant="ghost" size="sm" className="gap-1 text-[12px]" onClick={() => toast.success("Viewing all hires")}>
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : hires.length === 0 ? (
                <EmptyState
                  icon={LogIn}
                  title="No active onboarding"
                  description="Start onboarding a new hire to populate the pipeline."
                  primaryLabel="Start onboarding"
                  primaryAction={() => openActionById("create-onboarding-task")}
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {(["pre-boarding", "week-1", "week-2-4"] as Stage[]).map((stage) => (
                    <KanbanColumn key={stage} stage={stage} hires={hires.filter((h) => h.stage === stage)} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right rail */}
        <div className="flex flex-col gap-6">
          {/* Today's tasks */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="text-[15px]">Today&apos;s Tasks</CardTitle>
                <CardDescription className="text-xs">{todayTasksList.filter((t) => !t.done).length} pending · {todayTasksList.filter((t) => t.done).length} done</CardDescription>
              </div>
              <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {todayTasksList.map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
            </CardContent>
          </Card>

          {/* Upcoming starts */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="text-[15px]">Upcoming Start Dates</CardTitle>
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              {upcomingStartsList.map((u) => (
                <div key={u.id} className="flex items-center gap-3">
                  <Avatar name={u.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-foreground">{u.name}</p>
                    <p className="truncate text-[12px] text-muted-foreground">{u.role}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[12px] font-medium text-foreground">{u.date}</p>
                    <p className={cn("text-[11px]", u.days <= 7 ? "text-warning" : "text-muted-foreground")}>
                      in {u.days}d
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Template selector */}
          <Card>
            <CardHeader>
              <CardTitle className="text-[15px]">Onboarding Template</CardTitle>
              <CardDescription className="text-xs">Choose a template for new hires</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {templatesList.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveTemplate(t.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg border p-3 text-left transition-all",
                    activeTemplate === t.id
                      ? "border-primary bg-primary/5 ring-1 ring-primary/15"
                      : "border-border hover:border-primary/30 hover:bg-muted/30",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-foreground">{t.name}</p>
                    <p className="text-[11px] text-muted-foreground">{t.tasks ?? t.tasksCount ?? 15} tasks · {t.duration} · used {t.used ?? t.usedCount ?? 10}×</p>
                  </div>
                  {activeTemplate === t.id && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  )}
                </button>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* All hires DataTable */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>All Onboarding Hires</CardTitle>
          <CardDescription>Complete list with progress and stage</CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : hires.length === 0 ? (
            <EmptyState
              icon={LogIn}
              title="No onboarding hires yet"
              description="Start onboarding a new hire to see them here."
              primaryLabel="Start onboarding"
              primaryAction={() => openActionById("create-onboarding-task")}
            />
          ) : (
            <DataTable
              columns={columns}
              data={hires}
              getRowId={(r) => r.id}
              searchKeys={["name", "userId", "role", "manager", "department", "initiatedByName", "initiatedById", "notes", "status"]}
              searchPlaceholder="Search hires by name, role, manager…"
              pageSize={8}
              defaultSort={{ key: "startDate", dir: "asc" }}
              bulkActions={[
                { label: "Export", icon: Download, onClick: () => quickExport("onboarding-hires") },
                { label: "Advance stage", icon: ArrowRight, onClick: (sel) => toast.success(`${sel.length} hires advanced`) },
              ]}
              caption="Onboarding hires"
            />
          )}
        </CardContent>
      </Card>
    </ModuleScaffold>
  );
}

/* ---------------- Kanban ---------------- */

function KanbanColumn({ stage, hires }: { stage: Stage; hires: { id: string; name: string; role: string; startDate: string; stage: Stage; progress: number; tasksDone: number; tasksTotal: number; manager: string }[] }) {
  const cfg = STAGE_CONFIG[stage];
  return (
    <div className={cn("flex flex-col gap-3 rounded-xl border border-border bg-muted/20 p-3", cfg.bg)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={cn("h-2 w-2 rounded-full", cfg.color)} />
          <span className="text-[13px] font-semibold text-foreground">{cfg.label}</span>
        </div>
        <Badge variant="secondary" size="sm">{hires.length}</Badge>
      </div>
      <div className="flex flex-col gap-2">
        {hires.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/60 p-4 text-center text-[12px] text-muted-foreground">
            No hires in this stage
          </div>
        ) : (
          hires.map((h) => <KanbanCard key={h.id} hire={h} />)
        )}
      </div>
    </div>
  );
}

function KanbanCard({ hire: h }: { hire: { id: string; name: string; role: string; startDate: string; stage: Stage; progress: number; tasksDone: number; tasksTotal: number; manager: string } }) {
  return (
    <div className="group rounded-lg border border-border bg-card p-3 shadow-sm transition-all hover:border-primary/30 hover:shadow-premium">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Avatar name={h.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{h.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{h.role}</p>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuLabel className="text-xs text-muted-foreground">{h.name}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => toast.success(`Opening ${h.name}'s profile`)}>Open profile</DropdownMenuItem>
            <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => toast.success("Stage advanced")}>Advance stage</DropdownMenuItem>
            <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => toast.success("Reassign buddy — opened")}>Reassign buddy</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground">{h.tasksDone}/{h.tasksTotal} tasks</span>
          <span className="font-medium tabular-nums text-foreground">{h.progress}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full", STAGE_CONFIG[h.stage].color)}
            style={{ width: `${h.progress}%` }}
          />
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <CalendarDays className="h-3 w-3" />
          {fmtDateShort(h.startDate)}
        </span>
        <span className="inline-flex items-center gap-1">
          Manager · <span className="text-foreground">{h.manager}</span>
        </span>
      </div>
    </div>
  );
}

/* ---------------- Task row (interactive checkbox) ---------------- */

function TaskRow({ task }: { task: { id: string; title: string; done: boolean; due: string; assignee: string } }) {
  const [done, setDone] = React.useState(task.done);
  return (
    <button
      onClick={() => setDone((d) => !d)}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-colors",
        done ? "border-success/20 bg-success/5" : "border-border hover:bg-muted/40",
      )}
    >
      <span
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all",
          done ? "border-success bg-success text-white" : "border-border bg-card",
        )}
      >
        {done && <CheckCircle2 className="h-3.5 w-3.5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-[13px]", done ? "text-muted-foreground line-through" : "text-foreground font-medium")}>
          {task.title}
        </p>
        <p className="text-[11px] text-muted-foreground">{task.assignee}</p>
      </div>
      <span className={cn(
        "shrink-0 text-[11px] font-medium tabular-nums",
        done ? "text-success" : "text-muted-foreground",
      )}>
        {task.due}
      </span>
    </button>
  );
}
