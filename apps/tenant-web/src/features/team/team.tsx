"use client";

import type { Employee } from "@/types";

import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar, EmployeeAvatarGroup } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  UsersRound,
  Calendar,
  Sparkles,
  Download,
  FileSpreadsheet,
  FileText,
  ChevronDown,
  Clock,
  CalendarClock,
} from "lucide-react";
import * as React from "react";
import { openActionById, openEditSheet } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useEmployees, useOneOnOnes } from "@/hooks/use-entities";
import { useAuthStore } from "@/lib/stores/auth-store";
import { usePermission } from "@/hooks/use-permission";
import { openEmployeeProfile } from "@/components/shell/employee-profile-sheet";
import { openOneOnOneCalendar } from "@/components/shell/one-on-one-calendar-sheet";
import { exportEmployees } from "@/lib/employee-io";
import { exportOneOnOneReport } from "@/lib/one-on-one-report";
import Link from "next/link";

const STATUS_TONE: Record<string, "success" | "warning" | "destructive" | "info" | "secondary"> = {
  active: "success",
  "on-leave": "warning",
  notice: "destructive",
  offboarding: "destructive",
  terminated: "secondary",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  "on-leave": "On Leave",
  notice: "On Notice",
  offboarding: "Offboarding",
  terminated: "Terminated",
};

/** Average tenure across active direct reports, formatted like "2.4y". */
function averageTenure(members: Array<Employee>): string {
  const activeMembers = members.filter((m) => m.status !== "terminated" && m.status !== "offboarding");
  if (activeMembers.length === 0) return "—";
  const now = Date.now();
  const years = activeMembers.map((m) => {
    const start = new Date(m.startDate ?? m.hireDate ?? now).getTime();
    const diff = Math.max(0, now - start);
    return diff / (365.25 * 86_400_000);
  });
  const avg = years.reduce((s, y) => s + y, 0) / years.length;
  return `${avg.toFixed(1)}y`;
}

export function TeamModule() {
  const user = useAuthStore((s) => s.user);
  const managerId = user?.employeeId ?? undefined;

  const canExport = usePermission("employee", "export").allowed || usePermission("team", "export").allowed;
  const canCreateEmployee = usePermission("employee", "create").allowed;
  const canViewPulse = usePermission("team-pulse", "view").allowed;

  // Direct reports of the signed-in manager — only fetched if managerId exists
  const { items: reports, isLoading, error, refetch } = useEmployees(
    managerId ? { managerId } : undefined,
    { enabled: !!managerId },
  );
  const team = managerId ? reports : [];
  const activeTeam = team.filter((m) => m.status !== "terminated");

  // Full 1:1 history (any status) — powers the upcoming card and the cadence report.
  const { items: oneOnOnes } = useOneOnOnes();

  const handleExport = React.useCallback(
    (format: "csv" | "xlsx") => {
      if (team.length === 0) {
        toast.error("No team members to export");
        return;
      }
      exportEmployees(team, format);
      toast.success(`Exported ${team.length} team member${team.length === 1 ? "" : "s"} as ${format.toUpperCase()}`);
    },
    [team],
  );

  const handleReportExport = React.useCallback(
    (format: "csv" | "xlsx") => {
      if (team.length === 0) {
        toast.error("No team members to report on");
        return;
      }
      exportOneOnOneReport(team, oneOnOnes, format);
      toast.success(`1:1 cadence report exported as ${format.toUpperCase()}`);
    },
    [team, oneOnOnes],
  );

  const scheduleOneOnOne = (attendeeId?: string) =>
    openActionById("create-one-on-one", attendeeId ? { initialValues: { attendeeId } } : undefined);

  const rescheduleOneOnOne = (meetingId: string, attendeeName: string) => {
    openEditSheet("create-one-on-one", meetingId, "oneOnOnes", {
      title: `Reschedule 1:1 with ${attendeeName}`,
    });
  };

  // Next upcoming scheduled 1:1 per report, for the upcoming card.
  const nextByAttendee = React.useMemo(() => {
    const now = new Date();
    const map = new Map<string, (typeof oneOnOnes)[number]>();
    for (const m of oneOnOnes) {
      if (m.status !== "SCHEDULED" || new Date(m.scheduledAt) < now) continue;
      // Either side can book a 1:1, so file it under the other person.
      const reportId = m.attendeeId === managerId ? m.organizerId : m.attendeeId;
      const existing = map.get(reportId);
      if (!existing || new Date(m.scheduledAt) < new Date(existing.scheduledAt)) map.set(reportId, m);
    }
    return map;
  }, [oneOnOnes, managerId]);

  const columns: Column<Employee>[] = [
    {
      key: "name",
      header: "Member",
      width: "min-w-[260px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate text-[12px] text-muted-foreground">{r.role}</p>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      sortValue: (r) => r.department,
      cell: (r) => <span className="text-[13px] text-foreground">{r.department}</span>,
    },
    {
      key: "status",
      header: "Status",
      width: "w-[120px]",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={STATUS_TONE[r.status] ?? "secondary"} dot size="sm">{STATUS_LABEL[r.status] ?? r.status}</Badge>,
    },
    {
      key: "employmentType",
      header: "Type",
      width: "w-[120px]",
      sortValue: (r) => r.employmentType ?? "FULL_TIME",
      cell: (r) => (
        <Badge variant="secondary" size="sm">
          {String(r.employmentType ?? "FULL_TIME").replace("_", " ").toLowerCase()}
        </Badge>
      ),
    },
    {
      key: "startDate",
      header: "Start Date",
      width: "w-[140px]",
      sortValue: (r) => r.hireDate ?? r.startDate,
      cell: (r) => (
        <span className="tabular-nums text-[13px] text-muted-foreground">
          {new Date(r.hireDate ?? r.startDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
        </span>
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
            entity="employees"
            id={r.id}
            name={r.name}
            module="employee"
            editActionId="create-employee"
          />
        </div>
      ),
    },
  ];

  return (
    <ModuleScaffold>
      <PageHeader
        title="My Team"
        description={`${activeTeam.length} direct report${team.length === 1 ? "" : "s"}`}
        icon={<UsersRound className="h-5 w-5" />}
        breadcrumbs={[{ label: "People" }, { label: "My Team" }]}
        actions={
          <>
            {canExport && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <Download className="h-4 w-4" /> Export <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>Team roster</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => handleExport("xlsx")} className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> Roster — Excel (.xlsx)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExport("csv")} className="gap-2">
                    <FileText className="h-4 w-4" /> Roster — CSV
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>1:1 cadence report</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => handleReportExport("xlsx")} className="gap-2">
                    <CalendarClock className="h-4 w-4" /> 1:1 report — Excel (.xlsx)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleReportExport("csv")} className="gap-2">
                    <CalendarClock className="h-4 w-4" /> 1:1 report — CSV
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => scheduleOneOnOne()}>
              <Calendar className="h-4 w-4" /> Schedule 1:1
            </Button>
            {canCreateEmployee && (
              <Button
                variant="gradient"
                size="sm"
                className="gap-1.5"
                onClick={() =>
                  openActionById(
                    "create-employee",
                    managerId
                      ? {
                          title: "Add Direct Report",
                          description: "Create a new employee reporting to you.",
                          initialValues: { managerId },
                        }
                      : undefined,
                  )
                }
              >
                <UsersRound className="h-4 w-4" /> Add report
              </Button>
            )}
          </>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Team Size" value={activeTeam.length} icon={UsersRound} tone="primary" />
        <StatCard label="Avg Tenure" value={averageTenure(team)} icon={Calendar} tone="info" />
        <StatCard label="On Leave" value={team.filter((m) => m.status === "on-leave").length} icon={Calendar} tone="warning" />
        <StatCard label="Active" value={team.filter((m) => m.status === "active").length} icon={UsersRound} tone="success" />
      </div>

      {/* Main layout: 2/3 + 1/3 */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Team Members</CardTitle>
                <CardDescription>Your direct reports</CardDescription>
              </div>
              {team.length > 0 && <EmployeeAvatarGroup names={team.map((t) => ({ name: t.name, src: t.avatarUrl ?? undefined }))} max={5} size="sm" />}
            </CardHeader>
            <CardContent className="pt-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                </div>
              ) : error ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <p className="text-[14px] font-medium text-destructive">Failed to load team members</p>
                  <p className="mt-1 text-[13px] text-muted-foreground">{error.message || "An error occurred while fetching your team."}</p>
                  <Button variant="outline" size="sm" className="mt-4" onClick={() => refetch()}>
                    Retry
                  </Button>
                </div>
              ) : team.length === 0 ? (
                <EmptyState
                  icon={UsersRound}
                  title="No direct reports"
                  description="Employees you manage will appear here once they're assigned to you."
                />
              ) : (
                <DataTable
                  columns={columns}
                  data={team}
                  getRowId={(r) => r.id}
                  onRowClick={(r) => openEmployeeProfile(r)}
                  searchKeys={["name", "role", "department"]}
                  searchPlaceholder="Search team members…"
                  pageSize={8}
                  defaultSort={{ key: "name", dir: "asc" }}
                  exportable={false}
                  bulkActions={
                    canExport
                      ? [
                          {
                            label: "Export",
                            icon: Download,
                            onClick: (rows: Employee[]) => {
                              exportEmployees(rows, "xlsx");
                              toast.success(`Exported ${rows.length} member${rows.length === 1 ? "" : "s"}`);
                            },
                          },
                        ]
                      : undefined
                  }
                  caption="Team members"
                />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right rail */}
        <div className="flex flex-col gap-6">
          {canViewPulse && <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
            <CardHeader className="flex-row items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-indigo-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-[15px]">Team Pulse</CardTitle>
                <CardDescription className="text-xs">Continuous Feedback</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-[13px] text-muted-foreground">
                Monitor team engagement, sentiment trends, and anonymous survey results.
              </p>
              <div className="mt-3">
                <Button variant="outline" size="sm" asChild className="gap-1.5 text-xs">
                  <Link href="/pulse">View Pulse Dashboard</Link>
                </Button>
              </div>
            </CardContent>
          </Card>}

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="text-[15px]">Upcoming 1:1s</CardTitle>
              <Button variant="ghost" size="sm" className="gap-1 text-[12px]" onClick={() => openOneOnOneCalendar()}>
                <Calendar className="h-3.5 w-3.5" /> Calendar
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              {activeTeam.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">No reports to schedule 1:1s with yet.</p>
              ) : (
                activeTeam.map((m) => {
                  const next = nextByAttendee.get(m.id);
                  return (
                    <div key={m.id} className="flex items-center gap-3">
                      <EmployeeAvatar name={m.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-foreground">{m.name}</p>
                        {next ? (
                          <p className="flex items-center gap-1 truncate text-[11px] text-primary">
                            <Clock className="h-3 w-3" />
                            {new Date(next.scheduledAt).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                          </p>
                        ) : (
                          <p className="truncate text-[11px] text-muted-foreground">No 1:1 scheduled</p>
                        )}
                      </div>
                      <Button
                        variant={next ? "ghost" : "outline"}
                        size="sm"
                        className="shrink-0 text-[11px]"
                        onClick={() => (next ? rescheduleOneOnOne(next.id, m.name) : scheduleOneOnOne(m.id))}
                      >
                        {next ? "Reschedule" : "Schedule"}
                      </Button>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </ModuleScaffold>
  );
}
