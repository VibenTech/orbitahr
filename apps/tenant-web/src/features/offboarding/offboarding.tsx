"use client";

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
  LogOut,
  CalendarClock,
  CheckCircle2,
  Timer,
  AlertTriangle,
  MessageSquare,
  FileText,
  Shield,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useOffboardingProcesses, useExitInterviewsList, useRecordExitInterview, useRetentionRisk, useToggleOffboardingTask } from "@/hooks/use-entities";
import { useCan } from "@/hooks/use-permission";
import { toastError } from "@/lib/toast-error";
import { Textarea } from "@/components/ui/textarea";
import {
  OrbitaDialog, OrbitaDialogContent, OrbitaDialogHeader, OrbitaDialogBody, OrbitaDialogFooter,
} from "@/components/ui/orbita-dialog";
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
 * Module
 * -------------------------------------------------------------------------- */

export function OffboardingModule() {
  const canView = useCan("offboarding", "view");
  const canCreate = useCan("offboarding", "create");
  const canExport = useCan("offboarding", "export");

  // ─── Data Hooks ──────────────────────────────────────────────
  const { items: processes, isLoading, error } = useOffboardingProcesses();
  const { data: exitInterviews } = useExitInterviewsList();
  const toggleTaskMutation = useToggleOffboardingTask();

  // Tasks per process
  const tasksByProcess = React.useMemo(() => {
    const m = new Map<string, { total: number; done: number; items: { id: string; label: string; done: boolean; category: string; canToggle: boolean }[] }>();
    for (const p of processes) {
      const pTasks: Array<{ id: string; title: string; completedAt?: string | null; category?: string; canToggle?: boolean }> = p.tasks ?? [];
      m.set(p.id, {
        total: pTasks.length,
        done: pTasks.filter((t) => !!t.completedAt).length,
        items: pTasks.map((t) => ({ id: t.id, label: t.title, done: !!t.completedAt, category: t.category || 'HR', canToggle: !!t.canToggle })),
      });
    }
    return m;
  }, [processes]);

  // Derive display rows using embedded employee / initiator relations
  const rows = React.useMemo(() => {
    return processes.map((p) => {
      const emp = p.employee;
      const initBy = p.initiatedBy;
      const empName = emp ? `${emp.firstName || ""} ${emp.lastName || ""}`.trim() : `Employee ${p.userId?.slice(-4).toUpperCase() || "?"}`;
      const initName = initBy ? `${initBy.firstName || ""} ${initBy.lastName || ""}`.trim() : (p.initiatedById ? `User ${p.initiatedById.slice(-4).toUpperCase()}` : "System");
      const taskStats = tasksByProcess.get(p.id);
      const checklist = taskStats?.items ?? [];

      return {
        id: p.id,
        userId: p.userId,
        name: empName,
        role: emp?.jobTitle ?? "—",
        department: emp?.department?.name ?? "—",
        initiatedById: p.initiatedById ?? "",
        initiatedByName: initName,
        lastWorkingDate: p.lastWorkingDate,
        exitDate: p.lastWorkingDate,
        reason: p.reason as OffboardingReason,
        status: p.status as OffboardingStatus,
        checklist,
        rawTasks: p.tasks ?? [],
        notes: p.notes ?? "",
      };
    });
  }, [processes, tasksByProcess]);

  // Buckets
  const scheduled = React.useMemo(() => rows.filter((r) => r.status === "IN_PROGRESS" && daysUntil(r.exitDate) > 14), [rows]);
  const inProgress = React.useMemo(() => rows.filter((r) => r.status === "IN_PROGRESS" && daysUntil(r.exitDate) <= 14), [rows]);
  const completed = React.useMemo(() => rows.filter((r) => r.status === "COMPLETED"), [rows]);
  const cancelled = React.useMemo(() => rows.filter((r) => r.status === "CANCELLED"), [rows]);

  // Selected employee for checklist panel
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [interviewing, setInterviewing] = React.useState(false);
  const canEdit = useCan("offboarding", "edit");
  const activeExits = React.useMemo(() => [...inProgress, ...scheduled], [inProgress, scheduled]);
  const selected = activeExits.find((r) => r.id === selectedId) ?? activeExits[0];

  if (!canView) {
    return (
      <ModuleScaffold>
        <PageHeader title="Offboarding" description="Access restricted" icon={<LogOut className="h-5 w-5" />} />
        <div className="mt-6 flex flex-col items-center justify-center py-16">
          <EmptyState
            icon={Shield}
            title="Access Denied"
            description="You do not have permission to view offboarding records."
          />
        </div>
      </ModuleScaffold>
    );
  }

  const handleToggleTask = (taskId: string) => {
    toggleTaskMutation.mutate(taskId, {
      onSuccess: () => {
        toast.success("Task updated");
      },
      onError: (err) => {
        toast.error((err instanceof Error ? err.message : undefined) || "Failed to update task");
      },
    });
  };

  const handleAdvanceChecklist = () => {
    if (!selected) return;
    const pendingTask = selected.checklist.find((c) => !c.done && c.canToggle);
    if (pendingTask) {
      handleToggleTask(pendingTask.id);
    } else {
      toast.info("All tasks for this exit process are already completed.");
    }
  };

  const inProgressColumns: Column<typeof rows[number]>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.role} · {r.department}</p>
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
          <EmployeeAvatar name={r.initiatedByName || "?"} size="xs" />
          <p className="truncate text-[13px] text-foreground">{r.initiatedByName}</p>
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
        const total = r.checklist.length;
        const pct = total === 0 ? 0 : Math.round((done / total) * 100);
        return (
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              {r.checklist.map((c) => (
                <span
                  key={c.id}
                  title={c.label}
                  className={cn(
                    "h-2 w-4 rounded-full transition-colors",
                    c.done ? "bg-success" : "bg-muted-foreground/30",
                  )}
                />
              ))}
            </div>
            <span className="text-[12px] font-medium tabular-nums text-foreground">{pct}% ({done}/{total})</span>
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
            onClick={() => setSelectedId(r.id)}
          >
            {selected?.id === r.id ? "Selected" : "View"}
          </Button>
          <ExitActions exit={r} />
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
          <EmployeeAvatar name={r.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.role} · {r.department}</p>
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
          <EmployeeAvatar name={r.initiatedByName || "?"} size="xs" />
          <p className="truncate text-[13px] text-foreground">{r.initiatedByName}</p>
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
        description={isLoading ? "Loading active exit workflows..." : `${inProgress.length + scheduled.length} active exits · ${completed.length} completed`}
        icon={<LogOut className="h-5 w-5" />}
        breadcrumbs={[{ label: "People" }, { label: "Offboarding" }]}
        actions={
          <React.Fragment>
            {canCreate && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-offboarding")}>
                <LogOut className="h-4 w-4" /> Start exit
              </Button>
            )}
          </React.Fragment>
        }
      />

      {/* KPI row */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="In Progress" value={isLoading ? "—" : inProgress.length} changeLabel="Active exits within 14 days" icon={LogOut} tone="primary" />
        <StatCard label="Scheduled" value={isLoading ? "—" : scheduled.length} changeLabel="Exits > 14 days out" icon={CalendarClock} tone="info" />
        <StatCard label="Completed" value={isLoading ? "—" : completed.length} changeLabel="Fully offboarded" icon={CheckCircle2} tone="success" />
        <StatCard label="Cancelled" value={isLoading ? "—" : cancelled.length} changeLabel="Cancelled processes" icon={XCircle} tone="warning" />
      </div>

      {/* Main: tabs + right rail */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Tabs defaultValue="in-progress">
            <TabsList scrollable>
              <TabsTrigger value="in-progress">In Progress <Badge variant="default" size="sm" className="ml-1">{inProgress.length}</Badge></TabsTrigger>
              <TabsTrigger value="scheduled">Scheduled <Badge variant="info" size="sm" className="ml-1">{scheduled.length}</Badge></TabsTrigger>
              <TabsTrigger value="completed">Completed <Badge variant="success" size="sm" className="ml-1">{completed.length}</Badge></TabsTrigger>
              <TabsTrigger value="cancelled">Cancelled <Badge variant="destructive" size="sm" className="ml-1">{cancelled.length}</Badge></TabsTrigger>
              <TabsTrigger value="interviews">Exit Interviews <Badge variant="secondary" size="sm" className="ml-1">{exitInterviews?.length ?? 0}</Badge></TabsTrigger>
            </TabsList>

            <TabsContent value="in-progress">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : error ? (
                <EmptyState
                  icon={AlertTriangle}
                  title="Failed to load offboarding processes"
                  description={error?.message || "An unexpected error occurred while loading offboarding records."}
                />
              ) : inProgress.length === 0 ? (
                <EmptyState
                  icon={LogOut}
                  title="No exits in progress"
                  description={canCreate ? "Start an offboarding process to track an employee's exit." : "Exits you are part of show here."}
                  primaryLabel={canCreate ? "Start exit" : undefined}
                  primaryAction={canCreate ? () => openActionById("create-offboarding") : undefined}
                />
              ) : (
                <DataTable
                  columns={inProgressColumns}
                  data={inProgress}
                  getRowId={(r) => r.id}
                  searchKeys={["name", "userId", "role", "department", "initiatedByName", "reason", "status"]}
                  searchPlaceholder="Search exiting employees…"
                  pageSize={10}
                  defaultSort={{ key: "lastWorkingDate", dir: "asc" }}
                  exportable={canExport}
                  caption="Exits in progress"
                />
              )}
            </TabsContent>

            <TabsContent value="scheduled">
              <ScheduledList employees={scheduled} onSelect={(id) => setSelectedId(id)} />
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
                  searchKeys={["name", "userId", "role", "department", "initiatedByName", "reason", "status"]}
                  searchPlaceholder="Search completed exits…"
                  pageSize={8}
                  defaultSort={{ key: "lastWorkingDate", dir: "desc" }}
                  exportable={canExport}
                  caption="Completed exits"
                />
              )}
            </TabsContent>

            <TabsContent value="cancelled">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : cancelled.length === 0 ? (
                <EmptyState
                  icon={XCircle}
                  title="No cancelled exits"
                  description="Cancelled offboarding processes will appear here."
                />
              ) : (
                <DataTable
                  columns={completedColumns}
                  data={cancelled}
                  getRowId={(r) => r.id}
                  searchKeys={["name", "userId", "role", "department", "initiatedByName", "reason", "status"]}
                  searchPlaceholder="Search cancelled exits…"
                  pageSize={8}
                  defaultSort={{ key: "lastWorkingDate", dir: "desc" }}
                  exportable={canExport}
                  caption="Cancelled exits"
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
                <CardDescription className="text-xs">Selected employee exit tasks</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {!selected ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="No exit selected"
                  description="Select an exit process to view its checklist tasks."
                />
              ) : (
                <React.Fragment>
                  <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-3">
                    <EmployeeAvatar name={selected.name} size="md" />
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
                    const total = selected.checklist.length;
                    const pct = total === 0 ? 0 : Math.round((done / total) * 100);
                    return (
                      <div className="mt-4">
                        <div className="mb-1.5 flex items-center justify-between text-[12px]">
                          <span className="text-muted-foreground">Overall progress</span>
                          <span className="font-medium tabular-nums text-foreground">{pct}% ({done}/{total})</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-gradient-to-r from-primary to-indigo-500 transition-all duration-300" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })()}

                  <div className="mt-4 space-y-2 max-h-[360px] overflow-y-auto pr-1">
                    {selected.checklist.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleToggleTask(c.id)}
                        disabled={!c.canToggle || toggleTaskMutation.isPending}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-colors enabled:hover:bg-muted/40",
                          c.done ? "border-success/20 bg-success/5" : "border-border",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                            c.done ? "border-success bg-success text-white" : "border-border bg-card",
                          )}
                        >
                          {c.done && <CheckCircle2 className="h-3.5 w-3.5" />}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className={cn("text-[13px] truncate", c.done ? "text-muted-foreground line-through" : "text-foreground font-medium")}>
                            {c.label}
                          </p>
                          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{c.category}</span>
                        </div>
                        {c.done ? (
                          <Badge variant="success" size="sm">Done</Badge>
                        ) : (
                          <Badge variant="warning" size="sm" dot>Pending</Badge>
                        )}
                      </button>
                    ))}
                  </div>

                  {selected.checklist.some((c) => c.canToggle) && (
                    <Button
                      variant="gradient"
                      size="sm"
                      className="mt-4 w-full gap-1.5"
                      onClick={handleAdvanceChecklist}
                      disabled={toggleTaskMutation.isPending}
                    >
                      Advance checklist <LogOut className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {canEdit && (
                    <Button variant="outline" size="sm" className="mt-2 w-full gap-1.5" onClick={() => setInterviewing(true)}>
                      <MessageSquare className="h-3.5 w-3.5" /> Record exit interview
                    </Button>
                  )}
                  {interviewing && (
                    <ExitInterviewDialog key={selected.id} processId={selected.id} name={selected.name} onClose={() => setInterviewing(false)} />
                  )}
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

/* ---------------- Row menu for an open exit ---------------- */

function ExitActions({ exit }: { exit: { id: string; name: string; checklist: { done: boolean }[] } }) {
  const canEdit = useCan("offboarding", "edit");
  const done = exit.checklist.filter((c) => c.done).length;
  return (
    <EntityRowActions
      entity="offboardingProcesses" module="offboarding"
      id={exit.id}
      name={exit.name}
      editActionId="create-offboarding"
      approveStatus={canEdit ? "COMPLETED" : undefined}
      rejectStatus={canEdit ? "CANCELLED" : undefined}
      approveCopy={{
        label: "Complete exit",
        done: "has been offboarded",
        confirm: {
          title: `Complete ${exit.name}'s exit?`,
          description: `${done} of ${exit.checklist.length} checklist tasks are done. They will be marked as terminated, their login suspended, and they will be signed out everywhere.`,
        },
      }}
      rejectCopy={{
        label: "Cancel exit",
        done: "stays with the company",
        confirm: { title: `Cancel ${exit.name}'s exit?`, description: "They go back to being an active employee." },
      }}
    />
  );
}

/* ---------------- Scheduled list ---------------- */

function ScheduledList({
  employees,
  onSelect,
}: {
  employees: { id: string; name: string; role: string; department: string; exitDate: string; reason: OffboardingReason; checklist: { id: string; label: string; done: boolean }[] }[];
  onSelect?: (id: string) => void;
}) {
  if (employees.length === 0) {
    return (
      <EmptyState
        icon={CalendarClock}
        title="No scheduled exits"
        description="Future-dated exits (>14 days out) will appear here."
      />
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {employees.map((e) => {
        const days = daysUntil(e.exitDate);
        const doneCount = e.checklist.filter((c) => c.done).length;
        const totalCount = e.checklist.length;
        return (
          <Card key={e.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <EmployeeAvatar name={e.name} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-foreground">{e.name}</p>
                  <p className="truncate text-[12px] text-muted-foreground">{e.role} · {e.department}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Badge variant={REASON_TONE[e.reason]} size="sm">{REASON_LABEL[e.reason]}</Badge>
                <ExitActions exit={e} />
              </div>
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
                <p className="text-[11px] text-muted-foreground">Checklist</p>
                <p className="text-[13px] font-medium text-foreground">{doneCount}/{totalCount} completed</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="mt-4 w-full gap-1.5"
              onClick={() => onSelect?.(e.id)}
            >
              <FileText className="h-3.5 w-3.5" /> View Exit Tasks
            </Button>
          </Card>
        );
      })}
    </div>
  );
}

function RetentionRiskWidget() {
  const { data: riskData } = useRetentionRisk();
  const list = riskData ?? [];
  return (
    <Card className="border-warning/20 bg-gradient-to-br from-warning/5 via-card to-card">
      <CardHeader className="flex-row items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/15 text-warning">
          <Shield className="h-4 w-4" />
        </div>
        <div>
          <CardTitle className="text-[15px]">Retention Risk</CardTitle>
          <CardDescription className="text-xs">Likely to leave · {list.length} watched</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {list.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">No retention risk alerts recorded.</p>
        ) : (
          list.map((r) => (
            <div key={r.id} className="rounded-lg border border-border/60 bg-card p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <EmployeeAvatar name={r.name} size="xs" />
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
          ))
        )}
      </CardContent>
    </Card>
  );
}

/* ---------------- Exit interviews ---------------- */

const EXIT_RATINGS = [
  { value: 5, label: "5 — Very happy here" },
  { value: 4, label: "4 — Mostly happy" },
  { value: 3, label: "3 — Mixed" },
  { value: 2, label: "2 — Mostly unhappy" },
  { value: 1, label: "1 — Very unhappy" },
];

/** Saves one interview per exit; recording it again replaces the earlier one. */
function ExitInterviewDialog({ processId, name, onClose }: { processId: string; name: string; onClose: () => void }) {
  const { mutate: save, isPending } = useRecordExitInterview();
  const [rating, setRating] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [summary, setSummary] = React.useState("");

  return (
    <OrbitaDialog open onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent size="sm">
        <OrbitaDialogHeader title={`Exit interview: ${name}`} description="Saving again replaces what was recorded before." icon={<MessageSquare className="h-5 w-5" />} />
        <OrbitaDialogBody>
          <div className="grid grid-cols-1 gap-4">
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              How they rate their time here *
              <select
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="h-9 rounded-lg border border-input bg-card px-3 text-sm font-normal text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Select…</option>
                {EXIT_RATINGS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Main reason for leaving
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Summary *
              <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={4} />
            </label>
          </div>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!rating || !summary.trim() || isPending}
            onClick={() =>
              save(
                { processId, rating: Number(rating), summary: summary.trim(), responses: reason.trim() ? { reasonForLeaving: reason.trim() } : {} },
                { onSuccess: () => { toast.success("Exit interview saved"); onClose(); }, onError: toastError() },
              )
            }
          >
            Save interview
          </Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}

function ExitInterviewsList() {
  const { data: interviewData } = useExitInterviewsList();
  const interviewsList = interviewData ?? [];

  const sentimentMap: Record<string, { tone: "success" | "warning" | "destructive"; label: string }> = {
    positive: { tone: "success", label: "Positive" },
    neutral: { tone: "warning", label: "Neutral" },
    negative: { tone: "destructive", label: "Negative" },
  };

  if (interviewsList.length === 0) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No exit interviews"
        description="Completed exit interviews will appear here."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {interviewsList.map((iv) => {
        const s = sentimentMap[iv.sentiment] ?? { tone: "warning", label: iv.sentiment || "Neutral" };
        return (
          <Card key={iv.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <EmployeeAvatar name={iv.name} size="md" />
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
                {iv.score == null ? "Not rated" : <>Score <span className="font-medium tabular-nums text-foreground">{iv.score}/5</span></>}
              </span>
            </div>
            {iv.reason && <p className="mt-3 text-[13px] text-muted-foreground">Left because: <span className="text-foreground">{iv.reason}</span></p>}
            <p className="mt-3 rounded-lg border border-border/60 bg-muted/20 p-3 text-[13px] leading-snug text-foreground">
              &ldquo;{iv.summary}&rdquo;
            </p>
          </Card>
        );
      })}
    </div>
  );
}
