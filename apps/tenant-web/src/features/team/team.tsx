"use client";

import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
  UsersRound,
  Calendar,
  Sparkles,
  Download,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useEmployees } from "@/hooks/use-entities";
import { useAuthStore } from "@/lib/stores/auth-store";
import { openEmployeeProfile } from "@/components/shell/employee-profile-sheet";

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

/** Average tenure across a set of employees, formatted like "2.4y". */
function averageTenure(members: Array<any>): string {
  if (members.length === 0) return "—";
  const now = Date.now();
  const years = members.map((m) => {
    const start = new Date(m.startDate ?? m.hireDate ?? now).getTime();
    return (now - start) / (365.25 * 86_400_000);
  });
  const avg = years.reduce((s, y) => s + y, 0) / years.length;
  return `${avg.toFixed(1)}y`;
}

export function TeamModule() {
  const user = useAuthStore((s) => s.user);
  const managerId = user?.employeeId ?? undefined;

  // Direct reports of the signed-in manager — the backend intersects this
  // with the caller's own employee:view permission scope.
  const { items: reports, isLoading } = useEmployees(managerId ? { managerId } : undefined);
  const team = managerId ? reports : [];

  const columns: Column<any>[] = [
    {
      key: "name",
      header: "Member",
      width: "min-w-[260px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" />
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
          <RowActions items={RowActionPresets.generic(r.name)} />
        </div>
      ),
    },
  ];

  return (
    <ModuleScaffold>
      <PageHeader
        title="My Team"
        description={`${team.length} direct report${team.length === 1 ? "" : "s"}`}
        icon={<UsersRound className="h-5 w-5" />}
        breadcrumbs={[{ label: "People" }, { label: "My Team" }]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("team")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Schedule 1:1 — opened")}>
              <Calendar className="h-4 w-4" /> Schedule 1:1
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-employee")}>
              <UsersRound className="h-4 w-4" /> Add report
            </Button>
          </>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Team Size" value={team.length} icon={UsersRound} tone="primary" />
        <StatCard label="Avg Tenure" value={averageTenure(team)} icon={Calendar} tone="info" />
        <StatCard label="On Leave" value={team.filter((m: any) => m.status === "on-leave").length} icon={Calendar} tone="warning" />
        <StatCard label="Active" value={team.filter((m: any) => m.status === "active").length} icon={UsersRound} tone="success" />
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
              {team.length > 0 && <AvatarGroup names={team.map((t: any) => ({ name: t.name }))} max={5} size="sm" />}
            </CardHeader>
            <CardContent className="pt-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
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
                  onRowClick={(r) => openEmployeeProfile(r as any)}
                  searchKeys={["name", "role", "department"]}
                  searchPlaceholder="Search team members…"
                  pageSize={8}
                  defaultSort={{ key: "name", dir: "asc" }}
                  exportable={false}
                  bulkActions={[
                    { label: "Export", icon: Download, onClick: () => quickExport("team") },
                  ]}
                  caption="Team members"
                />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right rail — pulse/OKRs/1:1 tracking isn't backed by a module yet. */}
        <div className="flex flex-col gap-6">
          <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
            <CardHeader className="flex-row items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-indigo-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-[15px]">Team Pulse</CardTitle>
                <CardDescription className="text-xs">Coming soon</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-[13px] text-muted-foreground">
                Pulse surveys for this team will show here once the Team Pulse module is wired up.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="text-[15px]">Upcoming 1:1s</CardTitle>
              <Button variant="ghost" size="sm" className="gap-1 text-[12px]" onClick={() => toast.success("Calendar opened")}>
                <Calendar className="h-3.5 w-3.5" /> Calendar
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              {team.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">No reports to schedule 1:1s with yet.</p>
              ) : (
                team.slice(0, 4).map((m: any) => (
                  <div key={m.id} className="flex items-center gap-3">
                    <Avatar name={m.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-foreground">{m.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{m.role}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="shrink-0 text-[11px]"
                      onClick={() => toast.success(`1:1 scheduled with ${m.name}`)}
                    >
                      Schedule
                    </Button>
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
