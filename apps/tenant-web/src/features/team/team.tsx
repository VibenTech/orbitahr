"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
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
  Activity,
  Target,
  Gauge,
  Plus,
  MessageSquare,
  Sparkles,
  Download,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { toast } from "sonner";

type TeamMember = {
  id: string;
  name: string;
  role: string;
  status: "online" | "away" | "busy" | "offline";
  utilization: number; // %
  project: string;
  lastOneOnOne: string; // ISO date
};

const TEAM: TeamMember[] = [
  { id: "t1", name: "Diego Torres", role: "Senior Frontend Engineer", status: "online", utilization: 92, project: "Design System v2", lastOneOnOne: "2025-04-02" },
  { id: "t2", name: "Marcus Reid", role: "Frontend Engineer", status: "online", utilization: 78, project: "Onboarding flow redesign", lastOneOnOne: "2025-04-04" },
  { id: "t3", name: "Ravi Deshpande", role: "Staff Backend Engineer", status: "busy", utilization: 96, project: "Payroll service migration", lastOneOnOne: "2025-03-28" },
  { id: "t4", name: "Lila Park", role: "Frontend Engineer", status: "online", utilization: 84, project: "Mobile app shell", lastOneOnOne: "2025-04-01" },
  { id: "t5", name: "Tomás Álvarez", role: "Backend Engineer", status: "away", utilization: 64, project: "API rate limiter", lastOneOnOne: "2025-03-26" },
  { id: "t6", name: "Nadia Rahman", role: "Engineering Manager", status: "online", utilization: 88, project: "Q2 planning", lastOneOnOne: "2025-04-05" },
  { id: "t7", name: "Pavel Novák", role: "DevOps Engineer", status: "online", utilization: 90, project: "Kubernetes rollout", lastOneOnOne: "2025-03-30" },
  { id: "t8", name: "Mei Lin", role: "QA Engineer", status: "online", utilization: 72, project: "E2E test coverage", lastOneOnOne: "2025-04-03" },
  { id: "t9", name: "Jordan Blake", role: "Mobile Engineer", status: "offline", utilization: 56, project: "iOS 18 migration", lastOneOnOne: "2025-03-22" },
  { id: "t10", name: "Sofia Marques", role: "Junior Frontend Engineer", status: "online", utilization: 80, project: "Component library docs", lastOneOnOne: "2025-04-06" },
];

const OKRS = [
  { title: "Ship Design System v2", progress: 72, owner: "Diego Torres", tone: "primary" },
  { title: "Reduce API p95 latency 30%", progress: 48, owner: "Ravi Deshpande", tone: "info" },
  { title: "Onboarding NPS ≥ 60", progress: 85, owner: "Marcus Reid", tone: "success" },
  { title: "Mobile app beta launch", progress: 35, owner: "Jordan Blake", tone: "warning" },
];

const UPCOMING_ONE_ON_ONES = [
  { id: "u1", name: "Diego Torres", time: "Today · 14:00", agenda: "Design System v2 launch plan" },
  { id: "u2", name: "Marcus Reid", time: "Tomorrow · 10:30", agenda: "30-day check-in" },
  { id: "u3", name: "Ravi Deshpande", time: "Thu · 16:00", agenda: "Payroll migration risks" },
  { id: "u4", name: "Nadia Rahman", time: "Fri · 11:00", agenda: "Q2 hiring headcount" },
];

export function TeamModule() {
  const columns: Column<TeamMember>[] = [
    {
      key: "name",
      header: "Member",
      width: "min-w-[260px]",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" status={r.status} />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate text-[12px] text-muted-foreground">{r.role}</p>
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "w-[110px]",
      sortValue: (r) => r.status,
      cell: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "utilization",
      header: "Utilization",
      width: "w-[180px]",
      sortValue: (r) => r.utilization,
      cell: (r) => <UtilizationBar value={r.utilization} />,
    },
    {
      key: "project",
      header: "Current Project",
      width: "min-w-[200px]",
      sortValue: (r) => r.project,
      cell: (r) => (
        <span className="inline-flex items-center gap-1.5 text-[13px] text-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary/60" />
          {r.project}
        </span>
      ),
    },
    {
      key: "lastOneOnOne",
      header: "Last 1:1",
      width: "w-[140px]",
      sortValue: (r) => r.lastOneOnOne,
      cell: (r) => {
        const d = new Date(r.lastOneOnOne);
        const today = new Date("2025-04-07");
        const days = Math.round((today.getTime() - d.getTime()) / 86400000);
        return (
          <div className="flex flex-col">
            <span className="text-[13px] text-foreground">
              {d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </span>
            <span className={cn("text-[11px]", days > 14 ? "text-destructive" : "text-muted-foreground")}>
              {days === 0 ? "today" : `${days}d ago`}
            </span>
          </div>
        );
      },
    },
    {
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end">
          <RowActions items={RowActionPresets.generic(r.name)} />
        </div>
      ),
    },
  ];

  return (
    <ModuleScaffold>
      <PageHeader
        title="My Team"
        description="Engineering · 12 direct and indirect reports"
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
              <Plus className="h-4 w-4" /> Add report
            </Button>
          </>
        }
      />

      {/* KPI row */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Team Size" value="12" change={2} changeLabel="vs last quarter" icon={UsersRound} tone="primary" trend={[10, 11, 11, 12]} />
        <StatCard label="Avg Tenure" value="2.4y" change={6} changeLabel="org avg 2.1y" icon={Calendar} tone="info" trend={[2.1, 2.2, 2.3, 2.4]} />
        <StatCard label="Engagement" value="84" change={4} changeLabel="pulse score" icon={Activity} tone="success" trend={[78, 80, 82, 84]} />
        <StatCard label="On Track" value="10/12" change={8} changeLabel="OKR attainment" icon={Target} tone="warning" trend={[8, 9, 9, 10]} />
      </div>

      {/* Main layout: 2/3 + 1/3 */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Team Members</CardTitle>
                <CardDescription>10 direct reports · utilization across active projects</CardDescription>
              </div>
              <AvatarGroup names={TEAM.map((t) => ({ name: t.name }))} max={5} size="sm" />
            </CardHeader>
            <CardContent className="pt-0">
              <DataTable
                columns={columns}
                data={TEAM}
                getRowId={(r) => r.id}
                searchKeys={["name", "role", "project"]}
                searchPlaceholder="Search team members…"
                pageSize={8}
                defaultSort={{ key: "name", dir: "asc" }}
                exportable={false}
                bulkActions={[
                  { label: "Export", icon: Download, onClick: () => quickExport("team") },
                  { label: "Message", icon: MessageSquare, onClick: (sel) => toast.success(`Messaged ${sel.length} members`) },
                ]}
                caption="Team members"
              />
            </CardContent>
          </Card>
        </div>

        {/* Right rail */}
        <div className="flex flex-col gap-6">
          {/* Team Pulse */}
          <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
            <CardHeader className="flex-row items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-indigo-600 text-white">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-[15px]">Team Pulse</CardTitle>
                <CardDescription className="text-xs">Updated 2h ago · 9 responses</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              <PulseItem label="Workload balance" value={72} tone="bg-success" />
              <PulseItem label="Recognition" value={88} tone="bg-primary" />
              <PulseItem label="Career growth" value={64} tone="bg-warning" />
              <PulseItem label="Team collaboration" value={91} tone="bg-success" />
            </CardContent>
          </Card>

          {/* Upcoming 1:1s */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="text-[15px]">Upcoming 1:1s</CardTitle>
              <Button variant="ghost" size="sm" className="gap-1 text-[12px]" onClick={() => toast.success("Calendar opened")}>
                <Calendar className="h-3.5 w-3.5" /> Calendar
              </Button>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              {UPCOMING_ONE_ON_ONES.map((u) => (
                <div key={u.id} className="flex items-center gap-3">
                  <Avatar name={u.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-foreground">{u.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{u.agenda}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-medium text-primary">{u.time.split(" · ")[0]}</p>
                    <p className="text-[11px] tabular-nums text-muted-foreground">{u.time.split(" · ")[1]}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Team OKRs */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="text-[15px]">Team OKRs</CardTitle>
                <CardDescription className="text-xs">Q2 progress · 60% avg</CardDescription>
              </div>
              <Target className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              {OKRS.map((o) => (
                <div key={o.title}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <p className="truncate text-[13px] font-medium text-foreground">{o.title}</p>
                    <span className="shrink-0 text-[12px] font-medium tabular-nums text-foreground">{o.progress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        o.tone === "primary" && "bg-primary",
                        o.tone === "success" && "bg-success",
                        o.tone === "warning" && "bg-warning",
                        o.tone === "info" && "bg-info",
                      )}
                      style={{ width: `${o.progress}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">Owner · {o.owner}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Workload balance */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="text-[15px]">Workload Balance</CardTitle>
                <CardDescription className="text-xs">Capacity allocation this sprint</CardDescription>
              </div>
              <Gauge className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="pt-0">
              <div className="grid grid-cols-3 gap-3">
                <WorkloadTile label="Under" count={2} tone="text-info" />
                <WorkloadTile label="Healthy" count={6} tone="text-success" />
                <WorkloadTile label="Over" count={2} tone="text-destructive" />
              </div>
              <div className="mt-4 space-y-2">
                {TEAM.slice(0, 4).map((m) => (
                  <div key={m.id} className="flex items-center gap-2">
                    <span className="w-20 shrink-0 truncate text-[11px] text-muted-foreground">{m.name.split(" ")[0]}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          m.utilization > 90 ? "bg-destructive" : m.utilization < 65 ? "bg-info" : "bg-success",
                        )}
                        style={{ width: `${m.utilization}%` }}
                      />
                    </div>
                    <span className="w-8 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">{m.utilization}%</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </ModuleScaffold>
  );
}

function StatusBadge({ status }: { status: TeamMember["status"] }) {
  const map: Record<TeamMember["status"], { label: string; tone: "success" | "warning" | "destructive" | "secondary" }> = {
    online: { label: "Online", tone: "success" },
    away: { label: "Away", tone: "warning" },
    busy: { label: "Do not disturb", tone: "destructive" },
    offline: { label: "Offline", tone: "secondary" },
  };
  const cfg = map[status];
  return (
    <Badge variant={cfg.tone} dot size="sm">
      {cfg.label}
    </Badge>
  );
}

function UtilizationBar({ value }: { value: number }) {
  const tone = value > 90 ? "bg-destructive" : value < 65 ? "bg-info" : "bg-success";
  const text = value > 90 ? "text-destructive" : value < 65 ? "text-info" : "text-success";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${value}%` }} />
      </div>
      <span className={cn("text-[12px] font-medium tabular-nums", text)}>{value}%</span>
    </div>
  );
}

function PulseItem({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[12px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums text-foreground">{value}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function WorkloadTile({ label, count, tone }: { label: string; count: number; tone: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/20 p-3 text-center">
      <p className={cn("text-xl font-semibold tabular-nums", tone)}>{count}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}
