"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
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
  CalendarClock,
  Plus,
  UserPlus,
  Send,
  Sun,
  Sunset,
  Moon,
  Coffee,
  Copy,
  CalendarRange,
  Users,
  CheckCircle2,
  AlertTriangle,
  Repeat,
  Download,
  Settings2,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { exportRowsToCsv } from "@/lib/csv-export";
import { useSchedules, useScheduleAssignments, useShiftTemplates, useRosters } from "@/hooks/use-entities";
import { useCan, useCanExport } from "@/hooks/use-permission";
import { applyShiftTemplate, applyRoster, publishSchedules } from "@/services/crud";
import type { Schedule, ScheduleAssignment, ShiftTemplate, Roster } from "@/types";
import { TemplateFormDialog } from "./template-form-dialog";
import { RosterFormDialog } from "./roster-form-dialog";

type ShiftType = "Morning" | "Evening" | "Night" | "Off";

const SHIFT_META: Record<ShiftType, { label: string; bg: string; ring: string; text: string; icon: LucideIcon; chip: string }> = {
  Morning: {
    label: "Morning",
    bg: "bg-[oklch(0.95_0.05_150)] dark:bg-[oklch(0.4_0.1_150/0.25)]",
    ring: "ring-[oklch(0.62_0.15_150)/30]",
    text: "text-[oklch(0.42_0.13_150)] dark:text-[oklch(0.78_0.13_150)]",
    icon: Sun,
    chip: "bg-success/10 text-success",
  },
  Evening: {
    label: "Evening",
    bg: "bg-[oklch(0.96_0.05_75)] dark:bg-[oklch(0.42_0.1_75/0.25)]",
    ring: "ring-[oklch(0.74_0.16_75)/30]",
    text: "text-[oklch(0.42_0.10_75)] dark:text-[oklch(0.82_0.13_75)]",
    icon: Sunset,
    chip: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning",
  },
  Night: {
    label: "Night",
    bg: "bg-[oklch(0.30_0.06_260)] dark:bg-[oklch(0.32_0.10_260/0.35)]",
    ring: "ring-[oklch(0.55_0.18_255)/30]",
    text: "text-[oklch(0.85_0.08_260)] dark:text-[oklch(0.85_0.10_260)]",
    icon: Moon,
    chip: "bg-primary/10 text-primary",
  },
  Off: {
    label: "Off",
    bg: "bg-muted/40",
    ring: "ring-border",
    text: "text-muted-foreground",
    icon: Coffee,
    chip: "bg-secondary text-secondary-foreground",
  },
};

const TEMPLATE_ICON_MAP: Record<string, LucideIcon> = {
  Sun, Sunset, Moon, Coffee, Repeat, CalendarRange, Users,
};

const TEMPLATE_TONE_CLASS: Record<string, string> = {
  primary: "bg-primary/10 text-primary ring-primary/15",
  destructive: "bg-destructive/10 text-destructive ring-destructive/20",
  warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
  info: "bg-info/10 text-info ring-info/20",
  success: "bg-success/10 text-success ring-success/20",
  emerald: "bg-accent text-accent-foreground ring-accent/30",
};

/* ----------------------------------------------------------------------------
 * Display helpers — derive ShiftType from start hour
 * -------------------------------------------------------------------------- */

function deriveShiftType(startTime: string): ShiftType {
  const hour = parseInt(startTime.split(":")[0] ?? "0", 10);
  if (hour >= 6 && hour < 12) return "Morning";
  if (hour >= 12 && hour < 18) return "Evening";
  if (hour >= 18 || hour < 6) return "Night";
  return "Off";
}

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
};

export function SchedulesModule() {
  const canExport = useCanExport("schedules");
  const queryClient = useQueryClient();

  // ─── TanStack Query data ────────────────────────────────────
  const canEdit = useCan("schedules", "edit");
  const canCreate = useCan("schedules", "create");
  const { items: schedules, isLoading } = useSchedules();
  const { items: assignments, isLoading: assignmentsLoading } = useScheduleAssignments();
  const { items: templates, isLoading: templatesLoading } = useShiftTemplates();
  const { items: rosters, isLoading: rostersLoading } = useRosters();

  const [publishing, setPublishing] = React.useState(false);

  // ─── KPI stats (computed from live data) ────────────────────
  const morningCount = schedules.filter((s) => deriveShiftType(s.startTime) === "Morning").length;
  const eveningCount = schedules.filter((s) => deriveShiftType(s.startTime) === "Evening").length;
  const nightCount = schedules.filter((s) => deriveShiftType(s.startTime) === "Night").length;
  const uniqueEmployees = new Set((assignments as ScheduleAssignment[]).map((a) => a.employeeId)).size;

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const { count } = await publishSchedules();
      queryClient.invalidateQueries({ queryKey: ["schedules"] });
      toast.success(count > 0 ? `Published ${count} shift(s) to ${uniqueEmployees} employees` : "No staffed shifts to publish yet");
    } catch (e) {
      toast.error((e instanceof Error ? e.message : undefined) ?? "Failed to publish shifts");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <ModuleScaffold>
      <PageHeader
        title="Schedules & Shifts"
        description="Roster & shift planning"
        icon={<CalendarClock className="h-5 w-5" />}
        breadcrumbs={[{ label: "Time" }, { label: "Schedules" }]}
        actions={
          <React.Fragment>
            {canEdit && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("assign-schedule")}>
                <UserPlus className="h-4 w-4" /> Assign
              </Button>
            )}
            {canEdit && (
              <Button variant="outline" size="sm" className="gap-1.5" disabled={publishing} onClick={handlePublish}>
                <Send className="h-4 w-4" /> {publishing ? "Publishing…" : "Publish"}
              </Button>
            )}
            {canCreate && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-shift")}>
                <Plus className="h-4 w-4" /> New shift
              </Button>
            )}
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Shift Definitions" value={isLoading ? "—" : schedules.length} icon={CalendarClock} tone="primary" />
        <StatCard label="Employees Scheduled" value={assignmentsLoading ? "—" : uniqueEmployees} icon={Users} tone="success" />
        <StatCard label="Assignments" value={assignmentsLoading ? "—" : assignments.length} icon={CheckCircle2} tone="info" />
        <StatCard
          label="Shift Mix"
          value={`${morningCount}/${eveningCount}/${nightCount}`}
          icon={AlertTriangle}
          tone="warning"
          footer={<div className="text-[12px] text-muted-foreground">Morning / Evening / Night</div>}
        />
      </div>

      <Tabs defaultValue="shifts" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="shifts"><Sun className="h-3.5 w-3.5" /> Shifts</TabsTrigger>
          <TabsTrigger value="assignments"><CalendarRange className="h-3.5 w-3.5" /> Assignments</TabsTrigger>
          <TabsTrigger value="rosters"><Users className="h-3.5 w-3.5" /> Rosters</TabsTrigger>
          <TabsTrigger value="templates"><Copy className="h-3.5 w-3.5" /> Templates</TabsTrigger>
        </TabsList>

        {/* SHIFTS — shift definitions (Schedule model) */}
        <TabsContent value="shifts" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Shift Definitions</CardTitle>
                <CardDescription>Reusable shift templates employees are assigned to</CardDescription>
              </div>
              {canExport && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => exportShiftsCsv(schedules as Schedule[])}
                >
                  <Download className="h-4 w-4" /> Export
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <ShiftsTable
                shifts={schedules as Schedule[]}
                isLoading={isLoading}
                morningCount={morningCount}
                eveningCount={eveningCount}
                nightCount={nightCount}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ASSIGNMENTS — who's on which shift */}
        <TabsContent value="assignments" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between max-sm:flex-wrap max-sm:gap-y-3">
              <div>
                <CardTitle>Shift Assignments</CardTitle>
                <CardDescription>Which employee is on which shift, and when</CardDescription>
              </div>
              <div className="flex max-sm:flex-wrap items-center gap-2">
                {canExport && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => exportAssignmentsCsv(assignments as ScheduleAssignment[])}
                  >
                    <Download className="h-4 w-4" /> Export
                  </Button>
                )}
                {canEdit && (
                  <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("assign-schedule")}>
                    <UserPlus className="h-4 w-4" /> Assign shift
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <AssignmentsTable assignments={assignments as ScheduleAssignment[]} isLoading={assignmentsLoading} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ROSTERS — named groups of employees applied to shifts in one action */}
        <TabsContent value="rosters" className="space-y-6">
          <RostersPanel rosters={rosters as Roster[]} isLoading={rostersLoading} />
        </TabsContent>

        {/* TEMPLATES — reusable shift-pattern bundles */}
        <TabsContent value="templates" className="space-y-6">
          <TemplatesPanel templates={templates as ShiftTemplate[]} isLoading={templatesLoading} />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

function exportShiftsCsv(shifts: Schedule[]) {
  if (shifts.length === 0) {
    toast.error("No shifts to export");
    return;
  }
  exportRowsToCsv(
    "shifts",
    [
      { header: "Name", value: (r: Schedule) => r.name },
      { header: "Type", value: (r: Schedule) => deriveShiftType(r.startTime) },
      { header: "Start", value: (r: Schedule) => r.startTime },
      { header: "End", value: (r: Schedule) => r.endTime },
      { header: "Recurrence", value: (r: Schedule) => r.recurrence },
      { header: "Assigned", value: (r: Schedule) => r.assignedCount },
      { header: "Published", value: (r: Schedule) => (r.publishedAt ? "Yes" : "No") },
    ],
    shifts,
  );
  toast.success(`${shifts.length} shift(s) exported`);
}

function exportAssignmentsCsv(assignments: ScheduleAssignment[]) {
  if (assignments.length === 0) {
    toast.error("No assignments to export");
    return;
  }
  exportRowsToCsv(
    "shift-assignments",
    [
      { header: "Employee", value: (r: ScheduleAssignment) => r.employeeName },
      { header: "Shift", value: (r: ScheduleAssignment) => r.scheduleName },
      { header: "Start", value: (r: ScheduleAssignment) => r.startTime },
      { header: "End", value: (r: ScheduleAssignment) => r.endTime },
      { header: "From", value: (r: ScheduleAssignment) => r.startDate },
      { header: "Until", value: (r: ScheduleAssignment) => r.endDate ?? "Ongoing" },
    ],
    assignments,
  );
  toast.success(`${assignments.length} assignment(s) exported`);
}

function ShiftsTable({
  shifts,
  isLoading,
  morningCount,
  eveningCount,
  nightCount,
}: {
  shifts: Schedule[];
  isLoading: boolean;
  morningCount: number;
  eveningCount: number;
  nightCount: number;
}) {
  const canExport = useCanExport("schedules");
  const columns: Column<Schedule>[] = [
    {
      key: "name",
      header: "Shift",
      width: "min-w-[200px]",
      sortValue: (r) => r.name,
      cell: (r) => {
        const type = deriveShiftType(r.startTime);
        const m = SHIFT_META[type];
        const Icon = m.icon;
        return (
          <div className="flex items-center gap-3">
            <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1", m.chip, "ring-border")}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
              <p className="truncate text-[12px] text-muted-foreground capitalize">{r.recurrence}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "type",
      header: "Type",
      width: "w-[120px]",
      sortValue: (r) => deriveShiftType(r.startTime),
      cell: (r) => {
        const type = deriveShiftType(r.startTime);
        const m = SHIFT_META[type];
        return <Badge className={cn("border-transparent", m.chip)} size="sm">{m.label}</Badge>;
      },
    },
    {
      key: "startTime",
      header: "Start",
      width: "w-[90px]",
      align: "center",
      sortValue: (r) => r.startTime,
      cell: (r) => <span className="text-[13px] font-medium tabular-nums text-foreground">{r.startTime}</span>,
    },
    {
      key: "endTime",
      header: "End",
      width: "w-[90px]",
      align: "center",
      sortValue: (r) => r.endTime,
      cell: (r) => <span className="text-[13px] font-medium tabular-nums text-foreground">{r.endTime}</span>,
    },
    {
      key: "assignedCount",
      header: "Assigned",
      width: "w-[100px]",
      align: "center",
      sortValue: (r) => r.assignedCount,
      cell: (r) => <Badge variant="secondary" size="sm">{r.assignedCount}</Badge>,
    },
    {
      key: "publishedAt",
      header: "Status",
      width: "w-[100px]",
      align: "center",
      sortValue: (r) => r.publishedAt ?? "",
      cell: (r) => (r.publishedAt ? <Badge variant="success" size="sm">Published</Badge> : <Badge variant="outline" size="sm">Draft</Badge>),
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
            entity="schedules" module="schedules"
            id={r.id}
            name={r.name}
            editActionId="create-shift"
          />
        </div>
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (shifts.length === 0) {
    return (
      <EmptyState
        icon={CalendarClock}
        title="No shifts defined yet"
        description="Create your first shift to start scheduling employees."
        primaryLabel="New shift"
        primaryAction={() => openActionById("create-shift")}
      />
    );
  }

  return (
    <React.Fragment>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[12px]">
        <Badge variant="success" dot>{morningCount} morning</Badge>
        <Badge variant="warning" dot>{eveningCount} evening</Badge>
        <Badge variant="info" dot>{nightCount} night</Badge>
      </div>
      <DataTable
        columns={columns}
        data={shifts}
        getRowId={(r) => r.id}
        searchKeys={["name", "recurrence"]}
        searchPlaceholder="Search shifts..."
        defaultSort={{ key: "startTime", dir: "asc" }}
        pageSize={10}
        bulkActions={canExport ? [{ label: "Export", icon: Download, onClick: () => exportShiftsCsv(shifts), variant: "outline" }] : undefined}
      />
    </React.Fragment>
  );
}

function AssignmentsTable({ assignments, isLoading }: { assignments: ScheduleAssignment[]; isLoading: boolean }) {
  const canEdit = useCan("schedules", "edit");
  const columns: Column<ScheduleAssignment>[] = [
    {
      key: "employeeName",
      header: "Employee",
      width: "min-w-[200px]",
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.employeeName} size="sm" />
          <p className="truncate text-[13px] font-medium text-foreground">{r.employeeName}</p>
        </div>
      ),
    },
    {
      key: "scheduleName",
      header: "Shift",
      width: "w-[160px]",
      sortValue: (r) => r.scheduleName,
      cell: (r) => <Badge variant="secondary" size="sm">{r.scheduleName}</Badge>,
    },
    {
      key: "hours",
      header: "Hours",
      width: "w-[120px]",
      align: "center",
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{r.startTime}–{r.endTime}</span>,
    },
    {
      key: "startDate",
      header: "From",
      width: "w-[110px]",
      sortValue: (r) => r.startDate,
      cell: (r) => <span className="text-[13px] tabular-nums text-foreground">{fmtDate(r.startDate)}</span>,
    },
    {
      key: "endDate",
      header: "Until",
      width: "w-[110px]",
      sortValue: (r) => r.endDate ?? "",
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{r.endDate ? fmtDate(r.endDate) : "Ongoing"}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions entity="scheduleAssignments" module="schedules" id={r.id} name={`${r.employeeName} · ${r.scheduleName}`} />
        </div>
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (assignments.length === 0) {
    return (
      <EmptyState
        icon={CalendarRange}
        title="No shift assignments yet"
        description="Assign employees to a shift to see them here."
        primaryLabel={canEdit ? "Assign shift" : undefined}
        primaryAction={() => openActionById("assign-schedule")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={assignments}
      getRowId={(r) => r.id}
      searchKeys={["employeeName", "scheduleName"]}
      searchPlaceholder="Search assignments..."
      defaultSort={{ key: "startDate", dir: "desc" }}
      pageSize={10}
    />
  );
}

/* ----------------------------------------------------------------------------
 * ROSTERS — named groups of employees applied to a set of shifts at once
 * -------------------------------------------------------------------------- */

function RostersPanel({ rosters, isLoading }: { rosters: Roster[]; isLoading: boolean }) {
  const canExport = useCanExport("schedules");
  const canCreate = useCan("schedules", "create");
  const canEdit = useCan("schedules", "edit");
  const canDelete = useCan("schedules", "delete");
  const queryClient = useQueryClient();
  const { remove } = useRosters();
  const [editing, setEditing] = React.useState<Roster | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [applyingId, setApplyingId] = React.useState<string | null>(null);

  const handleApply = async (r: Roster) => {
    setApplyingId(r.id);
    try {
      const { createdCount, skippedCount } = await applyRoster(r.id);
      queryClient.invalidateQueries({ queryKey: ["scheduleAssignments"] });
      queryClient.invalidateQueries({ queryKey: ["rosters"] });
      toast.success(
        createdCount > 0
          ? `Applied ${r.name} — ${createdCount} assignment(s) created${skippedCount ? `, ${skippedCount} already existed` : ""}`
          : `${r.name} is already fully applied`,
      );
    } catch (e) {
      toast.error((e instanceof Error ? e.message : undefined) ?? "Failed to apply roster");
    } finally {
      setApplyingId(null);
    }
  };

  const handleExport = () => {
    if (rosters.length === 0) {
      toast.error("No rosters to export");
      return;
    }
    exportRowsToCsv(
      "rosters",
      [
        { header: "Name", value: (r: Roster) => r.name },
        { header: "Team", value: (r: Roster) => r.departmentName ?? "" },
        { header: "Employees", value: (r: Roster) => r.employeeCount },
        { header: "Shifts", value: (r: Roster) => r.shiftCount },
        { header: "Coverage %", value: (r: Roster) => r.coveragePct },
        { header: "Last applied", value: (r: Roster) => (r.lastAppliedAt ? fmtDate(r.lastAppliedAt) : "Never") },
      ],
      rosters,
    );
    toast.success(`${rosters.length} roster(s) exported`);
  };

  return (
    <React.Fragment>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-[15px] font-semibold text-foreground">Rosters</h3>
          <p className="text-[13px] text-muted-foreground">Named groups of employees applied to a set of shifts in one action</p>
        </div>
        <div className="flex items-center gap-2">
          {canExport && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExport}>
              <Download className="h-4 w-4" /> Export
            </Button>
          )}
          {canCreate && (
          <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> New roster
          </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        </div>
      ) : rosters.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No rosters yet"
          description="Group employees into a roster to apply them to shifts in one action."
          primaryLabel={canCreate ? "New roster" : undefined}
          primaryAction={canCreate ? () => setCreating(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rosters.map((r) => (
            <Card key={r.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[14px] font-semibold text-foreground">{r.name}</p>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">{r.departmentName ? `${r.departmentName} team` : "No team assigned"}</p>
                </div>
                <Badge variant="outline" size="sm">{r.shiftCount} {r.shiftCount === 1 ? "shift" : "shifts"}</Badge>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-[11px] text-muted-foreground">Employees</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{r.employeeCount}</p>
                </div>
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <p className="text-[11px] text-muted-foreground">Coverage</p>
                  <p className={cn(
                    "mt-0.5 text-lg font-semibold tabular-nums",
                    r.coveragePct === 100 ? "text-success" : r.coveragePct >= 90 ? "text-warning" : "text-destructive",
                  )}>{r.coveragePct}%</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-[12px]">
                <span className="text-muted-foreground">Last applied</span>
                <span className="tabular-nums text-foreground">{r.lastAppliedAt ? fmtDate(r.lastAppliedAt) : "Never"}</span>
              </div>
              <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
                {canEdit && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-1.5"
                    disabled={applyingId === r.id}
                    onClick={() => handleApply(r)}
                  >
                    <Copy className="h-3.5 w-3.5" /> {applyingId === r.id ? "Applying…" : "Apply"}
                  </Button>
                )}
                {canEdit && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.name}`} onClick={() => setEditing(r)}>
                  <Settings2 className="h-3.5 w-3.5" />
                </Button>
                )}
                {canDelete && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${r.name}`}
                  className="text-destructive hover:text-destructive"
                  onClick={() =>
                    openConfirm({
                      title: `Delete ${r.name}?`,
                      description: "This can't be undone.",
                      onConfirm: () => remove(r.id).catch(() => undefined),
                      tone: "destructive",
                      confirmLabel: "Delete",
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {(editing || creating) && (
        <RosterFormDialog roster={editing} isNew={creating} onClose={() => { setEditing(null); setCreating(false); }} />
      )}
    </React.Fragment>
  );
}

/* ----------------------------------------------------------------------------
 * TEMPLATES — reusable shift-pattern bundles
 * -------------------------------------------------------------------------- */

function TemplatesPanel({ templates, isLoading }: { templates: ShiftTemplate[]; isLoading: boolean }) {
  const canExport = useCanExport("schedules");
  const canCreate = useCan("schedules", "create");
  const canEdit = useCan("schedules", "edit");
  const canDelete = useCan("schedules", "delete");
  const queryClient = useQueryClient();
  const { remove } = useShiftTemplates();
  const [editing, setEditing] = React.useState<ShiftTemplate | null>(null);
  const [creating, setCreating] = React.useState(false);
  const [applyingId, setApplyingId] = React.useState<string | null>(null);

  const handleUse = async (t: ShiftTemplate) => {
    setApplyingId(t.id);
    try {
      const { createdCount, reusedCount } = await applyShiftTemplate(t.id);
      queryClient.invalidateQueries({ queryKey: ["schedules"] });
      toast.success(`Applied ${t.name} — ${createdCount} shift(s) created, ${reusedCount} reused`);
    } catch (e) {
      toast.error((e instanceof Error ? e.message : undefined) ?? "Failed to apply template");
    } finally {
      setApplyingId(null);
    }
  };

  const handleExport = () => {
    if (templates.length === 0) {
      toast.error("No templates to export");
      return;
    }
    exportRowsToCsv(
      "shift-templates",
      [
        { header: "Name", value: (t: ShiftTemplate) => t.name },
        { header: "Description", value: (t: ShiftTemplate) => t.description ?? "" },
        { header: "Cycle (weeks)", value: (t: ShiftTemplate) => t.cycleWeeks },
        { header: "Shifts", value: (t: ShiftTemplate) => t.shiftsCount },
        { header: "Suggested headcount", value: (t: ShiftTemplate) => t.employeesCount },
      ],
      templates,
    );
    toast.success(`${templates.length} template(s) exported`);
  };

  return (
    <React.Fragment>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-[15px] font-semibold text-foreground">Templates</h3>
          <p className="text-[13px] text-muted-foreground">Reusable shift patterns{canEdit && ' — "Use template" creates the shifts for you'}</p>
        </div>
        <div className="flex items-center gap-2">
          {canExport && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExport}>
              <Download className="h-4 w-4" /> Export
            </Button>
          )}
          {canCreate && (
          <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> New template
          </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        </div>
      ) : templates.length === 0 ? (
        <EmptyState
          icon={Copy}
          title="No templates yet"
          description="Create a shift-pattern template to reuse across the team."
          primaryLabel={canCreate ? "New template" : undefined}
          primaryAction={canCreate ? () => setCreating(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => {
            const Icon = TEMPLATE_ICON_MAP[t.icon] ?? Sun;
            return (
              <Card key={t.id} interactive className="flex flex-col p-5">
                <div className="flex items-start justify-between">
                  <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1", TEMPLATE_TONE_CLASS[t.tone] ?? TEMPLATE_TONE_CLASS.primary)}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" size="sm">{t.cycleWeeks}w cycle</Badge>
                    {canEdit && (
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t)}>
                      <Settings2 className="h-3.5 w-3.5" />
                    </Button>
                    )}
                    {canDelete && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete ${t.name}`}
                      className="text-destructive hover:text-destructive"
                      onClick={() =>
                        openConfirm({
                          title: `Delete ${t.name}?`,
                          description: "This can't be undone.",
                          onConfirm: () => remove(t.id).catch(() => undefined),
                          tone: "destructive",
                          confirmLabel: "Delete",
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                    )}
                  </div>
                </div>
                <p className="mt-3 text-[14px] font-semibold text-foreground">{t.name}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{t.description}</p>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-[12px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><Sun className="h-3.5 w-3.5" /> {t.shiftsCount} {t.shiftsCount === 1 ? "shift" : "shifts"}</span>
                  <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {t.employeesCount} people</span>
                </div>
                {canEdit && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4 w-full gap-1.5"
                    disabled={applyingId === t.id}
                    onClick={() => handleUse(t)}
                  >
                    {applyingId === t.id ? "Applying…" : "Use template"} <Copy className="h-3.5 w-3.5" />
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {(editing || creating) && (
        <TemplateFormDialog template={editing} isNew={creating} onClose={() => { setEditing(null); setCreating(false); }} />
      )}
    </React.Fragment>
  );
}
