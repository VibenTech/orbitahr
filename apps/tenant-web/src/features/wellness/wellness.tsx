"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { Column } from "@/components/shared/data-table";
import { cn } from "@/lib/utils";
import {
  HeartPulse,
  Plus,
  Download,
  Brain,
  Apple,
  Moon,
  Trophy,
  Flame,
  Activity,
  Users,
  Star,
  ChevronRight,
  Footprints,
  Dumbbell,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { toastError } from "@/lib/toast-error";
import { useWellness } from "@/hooks/use-entities";
import { useCan } from "@/hooks/use-permission";
import { useUser } from "@/lib/stores/auth-store";
import { Input } from "@/components/ui/input";
import {
  OrbitaDialog, OrbitaDialogContent, OrbitaDialogHeader, OrbitaDialogBody, OrbitaDialogFooter,
} from "@/components/ui/orbita-dialog";
import {
  useWellnessStats,
  useWellnessParticipation,
  useWellnessLeaderboard,
  useEnrollInProgram,
  useUpdateParticipation,
} from "@/hooks/use-wellness-data";
import type { WellnessProgram, WellnessParticipationRow } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

const TONE_MAP: Record<string, { ring: string; bg: string; text: string }> = {
  primary: { ring: "ring-primary/15", bg: "bg-primary/10", text: "text-primary" },
  success: { ring: "ring-success/20", bg: "bg-success/10", text: "text-success" },
  warning: { ring: "ring-warning/25", bg: "bg-warning/15", text: "text-[oklch(0.42_0.08_75)] dark:text-warning" },
  info: { ring: "ring-info/20", bg: "bg-info/10", text: "text-info" },
  destructive: { ring: "ring-destructive/20", bg: "bg-destructive/10", text: "text-destructive" },
};

const TYPE_META: Record<string, { icon: LucideIcon; tone: keyof typeof TONE_MAP; label: string }> = {
  physical: { icon: Footprints, tone: "success", label: "Physical" },
  mental: { icon: Brain, tone: "primary", label: "Mental" },
  nutrition: { icon: Apple, tone: "destructive", label: "Nutrition" },
  sleep: { icon: Moon, tone: "info", label: "Sleep" },
  fitness: { icon: Dumbbell, tone: "warning", label: "Fitness" },
  social: { icon: Users, tone: "primary", label: "Social" },
  financial: { icon: Star, tone: "warning", label: "Financial" },
};

function getTypeMeta(t: string) {
  return TYPE_META[t] ?? { icon: HeartPulse, tone: "primary" as const, label: t.charAt(0).toUpperCase() + t.slice(1) };
}

const STATUS_VARIANT: Record<string, "success" | "info" | "secondary"> = {
  active: "success",
  paused: "info",
  ended: "secondary",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  paused: "Paused",
  ended: "Ended",
};

const PARTICIPATION_STATUS_VARIANT: Record<string, "success" | "info" | "destructive" | "warning"> = {
  ENROLLED: "success",
  COMPLETED: "info",
  DROPPED: "destructive",
  WAITLIST: "warning",
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

const fmtActivity = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return fmtDate(iso);
};

/* ------------------------------------------------------------------ */
/*  Static resources (no DB backing — curated links)                   */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function WellnessModule() {
  const { items: programs, isLoading } = useWellness();
  const canExport = useCan("wellness", "export");
  const { data: stats } = useWellnessStats();

  const activeCount = stats?.activePrograms ?? programs.filter((p) => p.status === "active").length;
  const totalParticipants = stats?.totalParticipants ?? programs.reduce((s, p) => s + (p.participants ?? 0), 0);
  const avgScore = stats?.avgScore ?? 0;
  const topStreak = stats?.topStreak ?? 0;
  const topStreakDept = stats?.topStreakDept ?? null;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Wellness"
        description="Programs, challenges and wellbeing"
        icon={<HeartPulse className="h-5 w-5" />}
        breadcrumbs={[{ label: "Resources" }, { label: "Wellness" }]}
        actions={
          <React.Fragment>
{canExport && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("wellness", programs)}>
              <Download className="h-4 w-4" /> Export
            </Button>
            )}
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-wellness")}>
              <Plus className="h-4 w-4" /> New program
            </Button>
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active Programs" value={activeCount} icon={Activity} tone="primary" />
        <StatCard label="Participants" value={totalParticipants.toLocaleString()} icon={Users} tone="success" />
        <StatCard label="Avg Score" value={`${avgScore.toFixed(1)} / 10`} icon={Star} tone="info" />
        <StatCard
          label="Org Streak"
          value={`${topStreak}d`}
          icon={Flame}
          tone="warning"
          footer={
            topStreakDept ? (
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-muted-foreground">Most active team</span>
                <Badge variant="warning" dot>{topStreakDept}</Badge>
              </div>
            ) : undefined
          }
        />
      </div>

      <Tabs defaultValue="programs" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="programs" className="gap-1.5"><HeartPulse className="h-4 w-4" /> Programs</TabsTrigger>
          <TabsTrigger value="challenges" className="gap-1.5"><Trophy className="h-4 w-4" /> Challenges</TabsTrigger>
          <TabsTrigger value="participation" className="gap-1.5"><Users className="h-4 w-4" /> Participation</TabsTrigger>
        </TabsList>

        <TabsContent value="programs">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : programs.length === 0 ? (
            <EmptyState
              icon={HeartPulse}
              title="No wellness programs"
              description="Create your first wellness program to engage employees in wellbeing initiatives."
              primaryLabel="New program"
              primaryAction={() => openActionById("create-wellness")}
            />
          ) : (
            <ProgramsGrid programs={programs} />
          )}
        </TabsContent>

        <TabsContent value="challenges">
          <ChallengesTab programs={programs} isLoading={isLoading} />
        </TabsContent>


        <TabsContent value="participation">
          <ParticipationTab />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Programs grid                                                      */
/* ------------------------------------------------------------------ */

function ProgramsGrid({ programs }: { programs: WellnessProgram[] }) {
  const columns: Column<WellnessProgram>[] = [
    {
      key: "title",
      header: "Program",
      width: "minmax(220px, 1.5fr)",
      sortValue: (r) => r.title ?? r.name ?? "",
      cell: (r) => {
        const meta = getTypeMeta(r.category ?? r.type ?? "");
        const Icon = meta.icon;
        const t = TONE_MAP[meta.tone];
        return (
          <div className="flex items-center gap-3">
            <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1", t.bg, t.text, t.ring)}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground">{r.title ?? r.name ?? "—"}</p>
              <p className="truncate text-[11px] text-muted-foreground">{r.description ?? meta.label}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "category",
      header: "Category",
      width: "120px",
      sortValue: (r) => r.category ?? r.type ?? "",
      cell: (r) => {
        const meta = getTypeMeta(r.category ?? r.type ?? "");
        return <Badge variant="secondary" size="sm">{meta.label}</Badge>;
      },
    },
    {
      key: "isActive",
      header: "Active",
      width: "100px",
      sortValue: (r) => (r.isActive ?? r.status === "active") ? 1 : 0,
      cell: (r) => {
        const active = r.isActive ?? r.status === "active";
        return <Badge variant={active ? "success" : "secondary"} size="sm" dot>{active ? "Active" : "Inactive"}</Badge>;
      },
    },
    {
      key: "status",
      header: "Status",
      width: "120px",
      sortValue: (r) => r.status ?? "",
      cell: (r) => (
        <Badge variant={STATUS_VARIANT[r.status ?? ""] ?? "secondary"} size="sm" dot>
          {STATUS_LABEL[r.status ?? ""] ?? capitalize(r.status ?? "—")}
        </Badge>
      ),
    },
    {
      key: "participants",
      header: "Participants",
      width: "120px",
      align: "right",
      sortValue: (r) => r.participants ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-[13px] font-medium text-foreground">{r.participants ?? 0}</span>
      ),
    },
    {
      key: "score",
      header: "Score",
      width: "110px",
      align: "right",
      sortValue: (r) => r.score ?? 0,
      cell: (r) => {
        const s = r.score ?? 0;
        const tone = s >= 8 ? "text-success" : s >= 6 ? "text-foreground" : "text-warning";
        return (
          <span className={cn("inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums", tone)}>
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {s.toFixed(1)}
          </span>
        );
      },
    },
    {
      key: "startDate",
      header: "Start",
      width: "120px",
      sortValue: (r) => r.startDate ?? "",
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{r.startDate ? fmtDate(r.startDate) : "—"}</span>,
    },
    {
      key: "endDate",
      header: "End",
      width: "120px",
      sortValue: (r) => r.endDate ?? "",
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{r.endDate ? fmtDate(r.endDate) : "—"}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="wellness" module="wellness"
            id={r.id}
            name={r.title ?? r.name ?? r.id}
            editActionId="create-wellness"
          />
        </div>
      ),
    },
  ];

  return (
    <DataTable<WellnessProgram>
      columns={columns}
      data={programs}
      getRowId={(r) => r.id}
      searchKeys={["title", "name", "category", "type", "status", "description"]}
      searchPlaceholder="Search programs by title, category…"
      pageSize={8}
      defaultSort={{ key: "participants", dir: "desc" }}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Challenges — real programs with leaderboard                        */
/* ------------------------------------------------------------------ */

function ChallengesTab({ programs, isLoading }: { programs: WellnessProgram[]; isLoading: boolean }) {
  const activePrograms = programs.filter((p) => p.status === "active" || p.isActive);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const { mutate: enroll, isPending: enrolling } = useEnrollInProgram();
  const canEnroll = useCan("wellness", "create");
  const myEmployeeId = useUser()?.employeeId;
  const { data: participation = [] } = useWellnessParticipation();
  const joined = new Set(
    participation.filter((p) => p.employeeId === myEmployeeId && p.participationStatus !== "DROPPED").map((p) => p.wellnessProgramId),
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (activePrograms.length === 0) {
    return (
      <EmptyState
        icon={Trophy}
        title="No active challenges"
        description="Active wellness programs will appear here as challenges."
        primaryLabel="New program"
        primaryAction={() => openActionById("create-wellness")}
      />
    );
  }

  return (
    <div className="space-y-4">
      {activePrograms.map((prog) => {
        const meta = getTypeMeta(prog.type ?? prog.category ?? "");
        const Icon = meta.icon;
        const t = TONE_MAP[meta.tone];
        const isExpanded = selectedId === prog.id;

        return (
          <Card key={prog.id}>
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1", t.bg, t.text, t.ring)}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-[15px]">{prog.title ?? prog.name}</CardTitle>
                    <Badge variant="success" dot>Active</Badge>
                  </div>
                  <CardDescription className="mt-0.5 text-[12px]">
                    {prog.participants ?? 0} {prog.participants === 1 ? "participant" : "participants"}
                    {prog.endDate ? <> · ends <span className="font-medium text-foreground">{fmtDate(prog.endDate)}</span></> : null}
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-[13px]"
                  onClick={() => setSelectedId(isExpanded ? null : prog.id)}
                >
                  {isExpanded ? "Hide" : "Leaderboard"} <ChevronRight className={cn("h-3.5 w-3.5 transition-transform", isExpanded && "rotate-90")} />
                </Button>
                {myEmployeeId && canEnroll && (
                <Button
                  variant="subtle"
                  size="sm"
                  className="gap-1.5 text-[13px]"
                  disabled={enrolling || joined.has(prog.id)}
                  onClick={() => enroll(prog.id, { onSuccess: () => toast.success(`Enrolled in ${prog.title ?? prog.name}`), onError: toastError() })}
                >
                  <Flame className="h-3.5 w-3.5" /> {joined.has(prog.id) ? "Enrolled" : "Enroll"}
                </Button>
                )}
              </div>
            </CardHeader>

            {isExpanded && (
              <CardContent>
                <ProgramLeaderboard programId={prog.id} />
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function ProgramLeaderboard({ programId }: { programId: string }) {
  const { data: leaderboard = [], isLoading } = useWellnessLeaderboard(programId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (leaderboard.length === 0) {
    return <p className="py-6 text-center text-[13px] text-muted-foreground">No participants yet.</p>;
  }

  return (
    <div className="space-y-2">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Leaderboard</p>
      {leaderboard.map((entry) => (
        <div
          key={entry.employeeId}
          className={cn(
            "flex items-center gap-3 rounded-xl border p-3",
            entry.rank === 1 ? "border-warning/30 bg-warning/5" : "border-border",
          )}
        >
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ring-1",
              entry.rank === 1 ? "bg-warning/15 text-warning ring-warning/30" :
              entry.rank === 2 ? "bg-muted text-foreground ring-border" :
              entry.rank === 3 ? "bg-orange-500/15 text-orange-500 ring-orange-500/25" :
              "bg-muted text-muted-foreground ring-border",
            )}
          >
            {entry.rank === 1 ? <Trophy className="h-3.5 w-3.5" /> : entry.rank}
          </span>
          <Avatar name={entry.name} src={entry.avatarUrl ?? undefined} size="sm" />
          <span className="flex-1 truncate text-[13px] font-medium text-foreground">{entry.name}</span>
          <div className="flex items-center gap-3 text-[13px] font-semibold tabular-nums">
            <span className="inline-flex items-center gap-1 text-foreground">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />{entry.score.toFixed(1)}
            </span>
            {entry.streak > 0 && (
              <span className="inline-flex items-center gap-0.5 text-warning">
                <Flame className="h-3 w-3" />{entry.streak}d
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Participation DataTable — real data                                */
/* ------------------------------------------------------------------ */

function ParticipationTab() {
  const { data: rows = [], isLoading } = useWellnessParticipation();
  const canEdit = useCan("wellness", "edit");
  const [editing, setEditing] = React.useState<WellnessParticipationRow | null>(null);

  const columns: Column<WellnessParticipationRow>[] = [
    {
      key: "employeeName",
      header: "Employee",
      sticky: true,
      width: "minmax(200px, 1.4fr)",
      sortValue: (r) => r.employeeName ?? "",
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.employeeName ?? "?"} src={r.employee?.avatarUrl ?? undefined} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employeeName ?? "—"}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.department ?? "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "programName",
      header: "Program",
      width: "minmax(180px, 1fr)",
      sortValue: (r) => r.programName ?? "",
      cell: (r) => {
        const meta = getTypeMeta(r.programType ?? "");
        const Icon = meta.icon;
        const t = TONE_MAP[meta.tone];
        return (
          <div className="flex items-center gap-2">
            <div className={cn("flex h-7 w-7 items-center justify-center rounded-lg ring-1", t.bg, t.text, t.ring)}>
              <Icon className="h-3.5 w-3.5" />
            </div>
            <span className="text-[13px] text-foreground">{r.programName ?? "—"}</span>
          </div>
        );
      },
    },
    {
      key: "participationStatus",
      header: "Status",
      width: "120px",
      sortValue: (r) => r.participationStatus,
      cell: (r) => (
        <Badge variant={PARTICIPATION_STATUS_VARIANT[r.participationStatus] ?? "secondary"} dot>
          {r.participationStatus.charAt(0) + r.participationStatus.slice(1).toLowerCase()}
        </Badge>
      ),
    },
    {
      key: "score",
      header: "Score",
      width: "100px",
      align: "right",
      sortValue: (r) => r.score,
      cell: (r) => {
        if (!r.score) return <span className="text-[13px] text-muted-foreground">—</span>;
        const tone = r.score >= 8 ? "text-success" : r.score >= 6 ? "text-foreground" : "text-warning";
        return (
          <span className={cn("inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums", tone)}>
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {r.score}
          </span>
        );
      },
    },
    {
      key: "streak",
      header: "Streak",
      width: "100px",
      align: "right",
      sortValue: (r) => r.streak,
      cell: (r) => {
        if (!r.streak) return <span className="text-[13px] text-muted-foreground">—</span>;
        return (
          <span className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums text-foreground">
            <Flame className="h-3 w-3 text-warning" />
            {r.streak}d
          </span>
        );
      },
    },
    {
      key: "lastActivity",
      header: "Last activity",
      width: "130px",
      sortValue: (r) => r.lastActivity ?? "",
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-muted-foreground">{fmtActivity(r.lastActivity)}</span>
      ),
    },
    ...(canEdit
      ? [{
          key: "actions",
          header: "",
          align: "right" as const,
          hideable: false,
          width: "130px",
          cell: (r: WellnessParticipationRow) => (
            <Button variant="ghost" size="sm" className="text-[13px]" onClick={() => setEditing(r)}>Log progress</Button>
          ),
        }]
      : []),
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No participation records"
        description="Employee wellness participation will appear here once they enroll in programs."
      />
    );
  }

  return (
    <>
      <DataTable<WellnessParticipationRow>
        columns={columns}
        data={rows}
        getRowId={(r) => r.id}
        searchKeys={["employeeName", "programName", "participationStatus", "department"]}
        searchPlaceholder="Search participants..."
        defaultSort={{ key: "streak", dir: "desc" }}
        pageSize={10}
        bulkActions={[
          { label: "Export", icon: Download, onClick: (sel) => quickExport("wellness-participation", sel) },
        ]}
      />
      {editing && <ProgressDialog key={editing.id} row={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function ProgressDialog({ row, onClose }: { row: WellnessParticipationRow; onClose: () => void }) {
  const { mutate: save, isPending } = useUpdateParticipation();
  const [status, setStatus] = React.useState<string>(row.participationStatus);
  const [score, setScore] = React.useState(String(row.score || 0));
  const [streak, setStreak] = React.useState(String(row.streak || 0));
  const valid = Number(score) >= 0 && Number(score) <= 10 && Number.isInteger(Number(streak)) && Number(streak) >= 0;

  return (
    <OrbitaDialog open onOpenChange={(v) => !v && onClose()}>
      <OrbitaDialogContent size="sm">
        <OrbitaDialogHeader title={row.employeeName ?? "Participant"} description={row.programName ?? undefined} icon={<Activity className="h-5 w-5" />} />
        <OrbitaDialogBody>
          <div className="grid grid-cols-1 gap-4">
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-9 rounded-lg border border-input bg-card px-3 text-sm font-normal text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="ENROLLED">Enrolled</option>
                <option value="WAITLIST">Waitlist</option>
                <option value="COMPLETED">Completed</option>
                <option value="DROPPED">Dropped</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                Score (0–10)
                <Input type="number" min={0} max={10} step="0.1" value={score} onChange={(e) => setScore(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                Streak (days)
                <Input type="number" min={0} step="1" value={streak} onChange={(e) => setStreak(e.target.value)} />
              </label>
            </div>
            {!valid && <p className="text-[12px] text-destructive">Score goes from 0 to 10, and the streak is a whole number of days.</p>}
          </div>
        </OrbitaDialogBody>
        <OrbitaDialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            disabled={!valid || isPending}
            onClick={() =>
              save(
                { participationId: row.id, data: { participationStatus: status, score: Number(score), streak: Number(streak) } },
                { onSuccess: () => { toast.success("Progress saved"); onClose(); }, onError: toastError() },
              )
            }
          >
            Save
          </Button>
        </OrbitaDialogFooter>
      </OrbitaDialogContent>
    </OrbitaDialog>
  );
}
