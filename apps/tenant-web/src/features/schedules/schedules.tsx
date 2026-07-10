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
  CalendarClock,
  Plus,
  UserPlus,
  Send,
  ChevronLeft,
  ChevronRight,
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
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useSchedules, useScheduleAssignments } from "@/hooks/use-entities";
import type { Schedule, ScheduleAssignment } from "@/types";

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

type Roster = {
  id: string;
  name: string;
  team: string;
  employees: number;
  shifts: number;
  lastApplied: string;
  coverage: number;
};

const ROSTERS: Roster[] = [
  { id: "ro1", name: "Eng 24/7 Support", team: "Engineering", employees: 18, shifts: 4, lastApplied: "Apr 12", coverage: 100 },
  { id: "ro2", name: "Sales APAC Coverage", team: "Sales", employees: 12, shifts: 3, lastApplied: "Apr 10", coverage: 96 },
  { id: "ro3", name: "Ops Night Watch", team: "Operations", employees: 8, shifts: 2, lastApplied: "Apr 08", coverage: 100 },
  { id: "ro4", name: "People Standard", team: "People", employees: 8, shifts: 1, lastApplied: "Apr 01", coverage: 100 },
  { id: "ro5", name: "Finance Month-End", team: "Finance", employees: 15, shifts: 2, lastApplied: "Mar 28", coverage: 88 },
];

type Template = {
  id: string;
  name: string;
  description: string;
  weeks: number;
  shifts: number;
  employees: number;
  tone: "primary" | "success" | "warning" | "info" | "destructive" | "emerald";
  icon: LucideIcon;
};

const TEMPLATES: Template[] = [
  { id: "t1", name: "Standard 9-5", description: "Classic Mon-Fri 9am-5pm. Weekends off. Best for office-based teams.", weeks: 1, shifts: 1, employees: 68, tone: "primary", icon: Sun },
  { id: "t2", name: "Rotating 3-Shift", description: "24/7 coverage with morning, evening, and night shifts rotating weekly.", weeks: 3, shifts: 3, employees: 18, tone: "warning", icon: Repeat },
  { id: "t3", name: "4-Day Compressed", description: "10-hour days, Mon-Thu. Fridays off. Popular with engineering teams.", weeks: 1, shifts: 1, employees: 24, tone: "success", icon: CalendarRange },
  { id: "t4", name: "Weekend Coverage", description: "Saturday & Sunday day shifts. Best for customer support and ops.", weeks: 1, shifts: 2, employees: 10, tone: "info", icon: Users },
  { id: "t5", name: "Follow-the-Sun", description: "Global timezone coverage across APAC, EMEA, Americas.", weeks: 2, shifts: 3, employees: 22, tone: "destructive", icon: Sunset },
  { id: "t6", name: "On-Call Rotation", description: "After-hours on-call rotation with comp-time payout. 1-week cycles.", weeks: 4, shifts: 1, employees: 6, tone: "emerald", icon: Moon },
];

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
  // ─── TanStack Query data ────────────────────────────────────
  const { items: schedules, isLoading } = useSchedules();
  const { items: assignments, isLoading: assignmentsLoading } = useScheduleAssignments();

  // ─── KPI stats (computed from live data) ────────────────────
  const morningCount = schedules.filter((s: any) => deriveShiftType(s.startTime) === "Morning").length;
  const eveningCount = schedules.filter((s: any) => deriveShiftType(s.startTime) === "Evening").length;
  const nightCount = schedules.filter((s: any) => deriveShiftType(s.startTime) === "Night").length;
  const uniqueEmployees = new Set((assignments as ScheduleAssignment[]).map((a) => a.employeeId)).size;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Schedules & Shifts"
        description="Roster & shift planning"
        icon={<CalendarClock className="h-5 w-5" />}
        breadcrumbs={[{ label: "Time" }, { label: "Schedules" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("assign-schedule")}>
              <UserPlus className="h-4 w-4" /> Assign
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success(`Schedule published to ${uniqueEmployees} employees`)}>
              <Send className="h-4 w-4" /> Publish
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-shift")}>
              <Plus className="h-4 w-4" /> New shift
            </Button>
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
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("shifts")}>
                <Download className="h-4 w-4" /> Export
              </Button>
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
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Shift Assignments</CardTitle>
                <CardDescription>Which employee is on which shift, and when</CardDescription>
              </div>
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("assign-schedule")}>
                <UserPlus className="h-4 w-4" /> Assign shift
              </Button>
            </CardHeader>
            <CardContent>
              <AssignmentsTable assignments={assignments as ScheduleAssignment[]} isLoading={assignmentsLoading} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ROSTERS — illustrative, no backing module yet */}
        <TabsContent value="rosters" className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROSTERS.map((r) => (
              <Card key={r.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[14px] font-semibold text-foreground">{r.name}</p>
                    <p className="mt-0.5 text-[12px] text-muted-foreground">{r.team} team</p>
                  </div>
                  <Badge variant="outline" size="sm">{r.shifts} shifts</Badge>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">Employees</p>
                    <p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{r.employees}</p>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">Coverage</p>
                    <p className={cn(
                      "mt-0.5 text-lg font-semibold tabular-nums",
                      r.coverage === 100 ? "text-success" : r.coverage >= 90 ? "text-warning" : "text-destructive",
                    )}>{r.coverage}%</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between text-[12px]">
                  <span className="text-muted-foreground">Last applied</span>
                  <span className="tabular-nums text-foreground">{r.lastApplied}</span>
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
                  <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={() => toast.success(`Applying ${r.name} roster…`)}>
                    <Copy className="h-3.5 w-3.5" /> Apply
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* TEMPLATES — illustrative, no backing module yet */}
        <TabsContent value="templates" className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATES.map((t) => {
              const Icon = t.icon;
              return (
                <Card key={t.id} interactive className="flex flex-col p-5">
                  <div className="flex items-start justify-between">
                    <div className={cn(
                      "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1",
                      t.tone === "primary" && "bg-primary/10 text-primary ring-primary/15",
                      t.tone === "destructive" && "bg-destructive/10 text-destructive ring-destructive/20",
                      t.tone === "warning" && "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-warning/25",
                      t.tone === "info" && "bg-info/10 text-info ring-info/20",
                      t.tone === "success" && "bg-success/10 text-success ring-success/20",
                      t.tone === "emerald" && "bg-accent text-accent-foreground ring-accent/30",
                    )}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge variant="outline" size="sm">{t.weeks}w cycle</Badge>
                  </div>
                  <p className="mt-3 text-[14px] font-semibold text-foreground">{t.name}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{t.description}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-[12px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5"><Sun className="h-3.5 w-3.5" /> {t.shifts} shifts</span>
                    <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" /> {t.employees} people</span>
                  </div>
                  <Button variant="outline" size="sm" className="mt-4 w-full gap-1.5" onClick={() => openActionById("create-shift")}>
                    Use template <Copy className="h-3.5 w-3.5" />
                  </Button>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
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
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="schedules"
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
        bulkActions={[
          { label: "Export", icon: Download, onClick: () => quickExport("shifts"), variant: "outline" },
        ]}
      />
    </React.Fragment>
  );
}

function AssignmentsTable({ assignments, isLoading }: { assignments: ScheduleAssignment[]; isLoading: boolean }) {
  const columns: Column<ScheduleAssignment>[] = [
    {
      key: "employeeName",
      header: "Employee",
      width: "min-w-[200px]",
      sortValue: (r) => r.employeeName,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.employeeName} size="sm" />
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
          <EntityRowActions entity="scheduleAssignments" id={r.id} name={`${r.employeeName} · ${r.scheduleName}`} />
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
        primaryLabel="Assign shift"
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
