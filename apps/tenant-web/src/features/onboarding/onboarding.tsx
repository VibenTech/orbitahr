"use client";

import { toDateOnlyString } from "@/lib/date-only";
import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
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
  ArrowRight,
  Shield,
  AlertTriangle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import {
  useOnboardingProcesses,
  useTodayTasks,
  useUpcomingStarts,
  useOnboardingTemplates,
  useToggleOnboardingTask,
} from "@/hooks/use-entities";
import { useCan } from "@/hooks/use-permission";
import type { OnboardingProcess, OnboardingTodayTask } from "@/types";

type HireRow = { id: string; name: string; role: string; progress: number; stage: Stage; startDate: string; tasksDone: number; tasksTotal: number };

type Stage = "pre-boarding" | "week-1" | "week-2-4";

const STAGE_CONFIG: Record<Stage, { label: string; color: string; bg: string; tone: "info" | "default" | "success" }> = {
  "pre-boarding": { label: "Pre-boarding", color: "bg-info", bg: "bg-info/5", tone: "info" },
  "week-1": { label: "Week 1", color: "bg-primary", bg: "bg-primary/5", tone: "default" },
  "week-2-4": { label: "Week 2–4", color: "bg-success", bg: "bg-success/5", tone: "success" },
};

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

const todayIso = () => toDateOnlyString(new Date())!;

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
    if (!p.targetDate) return 30;
    const total = daysBetween(p.startDate, p.targetDate) || 1;
    const elapsed = daysBetween(p.startDate, todayIso());
    return Math.min(99, Math.max(0, Math.round((elapsed / total) * 100)));
  }
  return Math.min(99, Math.round((completedCount / taskCount) * 100));
}

export function OnboardingModule() {
  const canView = useCan("onboarding", "view");
  const canCreate = useCan("onboarding", "create");
  const canExport = useCan("onboarding", "export");

  // ─── TanStack Query data ────────────────────────────────────
  const { items: processes, isLoading, error } = useOnboardingProcesses();
  const { data: todayTasksData } = useTodayTasks();
  const { data: upcomingStartsData } = useUpcomingStarts();
  const { data: templatesData } = useOnboardingTemplates();

  const todayTasksList = todayTasksData ?? [];
  const upcomingStartsList = upcomingStartsData ?? [];
  const templatesList = templatesData ?? [];

  const [activeTemplate, setActiveTemplate] = React.useState<string>("t1");

  // Tasks per process
  const tasksByProcess = React.useMemo(() => {
    const m = new Map<string, { total: number; done: number }>();
    for (const p of processes) {
      const pTasks: Array<{ completedAt?: string | null }> = p.tasks ?? [];
      m.set(p.id, { total: pTasks.length, done: pTasks.filter((t) => !!t.completedAt).length });
    }
    return m;
  }, [processes]);

  // Compute stats
  const inProgress = processes.filter((p) => p.status === "IN_PROGRESS").length;
  const completed = processes.filter((p) => p.status === "COMPLETED").length;
  const pending = processes.filter((p) => p.status === "PENDING").length;
  // Start date to the last ticked task, averaged over completed onboardings.
  const avgDays = React.useMemo(() => {
    const days = processes.flatMap((p) => {
      const pTasks: Array<{ completedAt?: string | null }> = p.tasks ?? [];
      const finished = pTasks.flatMap((t) => (t.completedAt ? [new Date(t.completedAt).getTime()] : []));
      if (p.status !== "COMPLETED" || !p.startDate || finished.length === 0) return [];
      return [Math.max(0, (Math.max(...finished) - new Date(p.startDate).getTime()) / 86_400_000)];
    });
    if (days.length === 0) return null;
    return Math.round((days.reduce((sum, d) => sum + d, 0) / days.length) * 10) / 10;
  }, [processes]);
  const tasksPending = React.useMemo(
    () =>
      processes.reduce((sum, p) => {
        const pTasks: Array<{ completedAt?: string | null }> = p.tasks ?? [];
        return sum + pTasks.filter((t) => !t.completedAt).length;
      }, 0),
    [processes],
  );

  // Compute display rows using embedded relations
  const hires = React.useMemo(() => {
    return processes.filter((p) => p.status === "IN_PROGRESS" || p.status === "PENDING").map((p) => {
      const emp = p.employee;
      const initBy = p.initiatedBy;
      const empName = emp ? `${emp.firstName || ""} ${emp.lastName || ""}`.trim() : `Employee ${p.userId?.slice(-4).toUpperCase() || "?"}`;
      const initName = initBy ? `${initBy.firstName || ""} ${initBy.lastName || ""}`.trim() : (p.initiatedById ? `User ${p.initiatedById.slice(-4).toUpperCase()}` : "System");
      const taskStats = tasksByProcess.get(p.id) ?? { total: 0, done: 0 };
      const stage = deriveStage(p);
      const progress = deriveProgress(p, taskStats.total, taskStats.done);

      return {
        id: p.id,
        userId: p.userId,
        name: empName,
        role: emp?.jobTitle ?? "New hire",
        department: emp?.department?.name ?? "—",
        startDate: p.startDate,
        targetDate: p.targetDate ?? "",
        initiatedById: p.initiatedById ?? "",
        initiatedByName: initName,
        stage,
        progress,
        tasksDone: taskStats.done,
        tasksTotal: taskStats.total,
        status: p.status,
        notes: p.notes ?? "",
      };
    });
  }, [processes, tasksByProcess]);

  if (!canView) {
    return (
      <ModuleScaffold>
        <PageHeader title="Onboarding" description="Access restricted" icon={<LogIn className="h-5 w-5" />} />
        <div className="mt-6 flex flex-col items-center justify-center py-16">
          <EmptyState
            icon={Shield}
            title="Access Denied"
            description="You do not have permission to view onboarding records."
          />
        </div>
      </ModuleScaffold>
    );
  }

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
            {canCreate && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("initiate-onboarding")}>
                <UserPlus className="h-4 w-4" /> Start onboarding
              </Button>
            )}
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="In Progress" value={isLoading ? "—" : inProgress + pending} changeLabel="Active new hires" icon={LogIn} tone="default" />
        <StatCard label="Completed" value={isLoading ? "—" : completed} changeLabel="Fully onboarded" icon={CheckCircle2} tone="success" />
        <StatCard label="Avg Time" value={isLoading || avgDays === null ? "—" : `${avgDays} ${avgDays === 1 ? "day" : "days"}`} changeLabel="start to completion" icon={Clock} tone="info" />
        <StatCard label="Tasks Pending" value={isLoading ? "—" : tasksPending} changeLabel={`across ${inProgress + pending} hires`} icon={ListTodo} tone="warning" />
      </div>

      {/* Two-column: pipeline + right rail */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Pipeline */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Onboarding Pipeline</CardTitle>
                <CardDescription>{isLoading ? "Loading…" : `${inProgress + pending} active hires across stages`}</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : error ? (
                <EmptyState
                  icon={AlertTriangle}
                  title="Failed to load onboarding processes"
                  description={error?.message || "An unexpected error occurred."}
                />
              ) : hires.length === 0 ? (
                <EmptyState
                  icon={LogIn}
                  title="No active onboarding"
                  description={canCreate ? "Start onboarding a new hire to populate the pipeline." : "Your onboarding checklist shows here while you have one."}
                  primaryLabel={canCreate ? "Start onboarding" : undefined}
                  primaryAction={canCreate ? () => openActionById("initiate-onboarding") : undefined}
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
            <CardHeader>
              <CardTitle className="text-[15px]">Today's Checklist</CardTitle>
              <CardDescription className="text-xs">Tasks due today across onboarding hires</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 pt-0">
              {todayTasksList.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">No pending tasks for today.</p>
              ) : (
                todayTasksList.map((t) => (
                  <TaskRow key={t.id} task={t} />
                ))
              )}
            </CardContent>
          </Card>

          {/* Upcoming starts */}
          <Card>
            <CardHeader>
              <CardTitle className="text-[15px]">Upcoming Starts</CardTitle>
              <CardDescription className="text-xs">New hires joining soon</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              {upcomingStartsList.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">No upcoming starts scheduled.</p>
              ) : (
                upcomingStartsList.map((u) => (
                  <div key={u.id} className="flex items-center justify-between rounded-lg border border-border/60 p-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <EmployeeAvatar name={u.name} size="xs" />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-foreground">{u.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{u.role}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[12px] font-medium text-foreground">{u.date}</p>
                      <p className="text-[10px] text-muted-foreground">{u.days <= 0 ? "today" : u.days === 1 ? "in 1 day" : `in ${u.days} days`}</p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </ModuleScaffold>
  );
}

/* ---------------- Kanban column ---------------- */

function KanbanColumn({ stage, hires }: { stage: Stage; hires: HireRow[] }) {
  const cfg = STAGE_CONFIG[stage];
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-muted/20 p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={cn("h-2 w-2 rounded-full", cfg.color)} />
          <span className="text-[13px] font-semibold text-foreground">{cfg.label}</span>
        </div>
        <Badge variant={cfg.tone} size="sm">{hires.length}</Badge>
      </div>

      <div className="space-y-2.5">
        {hires.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/60 p-4 text-center">
            <p className="text-[11px] text-muted-foreground">No hires in this stage</p>
          </div>
        ) : (
          hires.map((h) => <HireCard key={h.id} hire={h} />)
        )}
      </div>
    </div>
  );
}

/* ---------------- Hire card ---------------- */

function HireCard({ hire: h }: { hire: HireRow }) {
  return (
    <div className="group rounded-lg border border-border bg-card p-3 shadow-xs transition-all hover:border-primary/40">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <EmployeeAvatar name={h.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-foreground">{h.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{h.role}</p>
          </div>
        </div>
        <EntityRowActions entity="onboardingProcesses" module="onboarding" id={h.id} name={h.name} editActionId="initiate-onboarding" />
      </div>

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground">Checklist progress</span>
          <span className="font-medium tabular-nums text-foreground">{h.progress}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full rounded-full transition-all duration-300", STAGE_CONFIG[h.stage as Stage].color)}
            style={{ width: `${h.progress}%` }}
          />
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <CalendarDays className="h-3 w-3" />
          {fmtDateShort(h.startDate)}
        </span>
        <span>{h.tasksDone}/{h.tasksTotal} tasks</span>
      </div>
    </div>
  );
}

/* ---------------- Task row (interactive checkbox) ---------------- */

function TaskRow({ task }: { task: OnboardingTodayTask }) {
  const toggleMutation = useToggleOnboardingTask();
  const [done, setDone] = React.useState(task.done);

  React.useEffect(() => {
    setDone(task.done);
  }, [task.done]);

  const handleToggle = () => {
    const nextState = !done;
    setDone(nextState);
    toggleMutation.mutate(task.id, {
      onSuccess: () => {
        toast.success("Task updated");
      },
      onError: (err) => {
        setDone(task.done);
        toast.error((err instanceof Error ? err.message : undefined) || "Failed to update task");
      },
    });
  };

  return (
    <button
      type="button"
      disabled={!task.canToggle || toggleMutation.isPending}
      onClick={handleToggle}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-colors",
        toggleMutation.isPending && "opacity-70",
        done ? "border-success/20 bg-success/5" : cn("border-border", task.canToggle && "hover:bg-muted/40"),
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
