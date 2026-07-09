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
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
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
  BookOpen,
  Video,
  Phone,
  Activity,
  Users,
  Star,
  Sparkles,
  ChevronRight,
  Footprints,
  Clock,
  Dumbbell,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useWellness } from "@/hooks/use-entities";
import type { WellnessProgram } from "@/types";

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
};

function getTypeMeta(t: string) {
  return TYPE_META[t] ?? { icon: HeartPulse, tone: "primary" as const, label: t.charAt(0).toUpperCase() + t.slice(1) };
}

const STATUS_VARIANT: Record<string, "success" | "info" | "secondary"> = {
  active: "success",
  upcoming: "info",
  completed: "secondary",
};

const STATUS_LABEL: Record<string, string> = {
  active: "Active",
  upcoming: "Upcoming",
  completed: "Completed",
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
};

/* ------------------------------------------------------------------ */
/*  Reference data (not backed by WellnessProgram CRUD)                */
/* ------------------------------------------------------------------ */

interface Challenge {
  id: string;
  name: string;
  icon: LucideIcon;
  tone: keyof typeof TONE_MAP;
  endsIn: string;
  participants: number;
  leader: { name: string; score: string }[];
  myRank: number;
  myScore: string;
  progress: number;
}

const CHALLENGES: Challenge[] = [
  {
    id: "CH-01",
    name: "Spring Step Challenge",
    icon: Footprints,
    tone: "success",
    endsIn: "8 days left",
    participants: 142,
    leader: [
      { name: "Marcus Reid", score: "184,200 steps" },
      { name: "Sarah Chen", score: "176,800 steps" },
      { name: "Diego Torres", score: "168,400 steps" },
    ],
    myRank: 18,
    myScore: "112,400 steps",
    progress: 78,
  },
  {
    id: "CH-02",
    name: "Hydration Streak",
    icon: Apple,
    tone: "info",
    endsIn: "14 days left",
    participants: 96,
    leader: [
      { name: "Priya Patel", score: "28 days streak" },
      { name: "Emma Wilson", score: "26 days streak" },
      { name: "Lena Müller", score: "24 days streak" },
    ],
    myRank: 7,
    myScore: "21 days streak",
    progress: 64,
  },
];

interface Resource {
  id: string;
  title: string;
  description: string;
  type: "Article" | "Video" | "Hotline" | "Toolkit";
  icon: LucideIcon;
  tone: keyof typeof TONE_MAP;
  readTime: string;
}

const RESOURCES: Resource[] = [
  { id: "WR-01", title: "Managing Workplace Burnout", description: "A practical guide to recognizing and preventing burnout on your team.", type: "Article", icon: BookOpen, tone: "primary", readTime: "8 min read" },
  { id: "WR-02", title: "5-Minute Breathing Exercises", description: "Video series of guided breathing techniques you can do at your desk.", type: "Video", icon: Video, tone: "info", readTime: "5 min" },
  { id: "WR-03", title: "Mental Health Crisis Line", description: "24/7 confidential support. Available in 12 languages, free of charge.", type: "Hotline", icon: Phone, tone: "destructive", readTime: "24/7" },
  { id: "WR-04", title: "Manager Wellness Toolkit", description: "Templates for check-ins, workload reviews, and team wellbeing rituals.", type: "Toolkit", icon: BookOpen, tone: "success", readTime: "12 templates" },
  { id: "WR-05", title: "Better Sleep, Better Work", description: "Evidence-based sleep hygiene practices with a 4-week improvement plan.", type: "Article", icon: Moon, tone: "warning", readTime: "10 min read" },
  { id: "WR-06", title: "Mindful Movement Library", description: "30 guided stretch and movement videos for desk-bound professionals.", type: "Video", icon: Activity, tone: "primary", readTime: "5–20 min" },
];

interface ParticipationRow {
  id: string;
  employee: string;
  department: string;
  program: string;
  status: "Enrolled" | "Completed" | "Dropped" | "Waitlist";
  score: number;
  streak: number;
  lastActivity: string;
}

const PARTICIPATION: ParticipationRow[] = [
  { id: "PA-1", employee: "Sarah Chen", department: "Engineering", program: "Step Challenge", status: "Enrolled", score: 9, streak: 28, lastActivity: "Today" },
  { id: "PA-2", employee: "Marcus Reid", department: "Sales", program: "Step Challenge", status: "Enrolled", score: 10, streak: 30, lastActivity: "Today" },
  { id: "PA-3", employee: "Priya Patel", department: "People", program: "Mindfulness Series", status: "Enrolled", score: 8, streak: 14, lastActivity: "Yesterday" },
  { id: "PA-4", employee: "Diego Torres", department: "Engineering", program: "Step Challenge", status: "Enrolled", score: 9, streak: 26, lastActivity: "Today" },
  { id: "PA-5", employee: "Aisha Khan", department: "Design", program: "Yoga at HQ", status: "Completed", score: 9, streak: 0, lastActivity: "Apr 5, 2026" },
  { id: "PA-6", employee: "Tom Walsh", department: "Engineering", program: "Mindfulness Series", status: "Dropped", score: 4, streak: 0, lastActivity: "Mar 22, 2026" },
  { id: "PA-7", employee: "Emma Wilson", department: "Design", program: "Nutrition Coaching", status: "Enrolled", score: 8, streak: 12, lastActivity: "Yesterday" },
  { id: "PA-8", employee: "James Okafor", department: "Sales", program: "Step Challenge", status: "Enrolled", score: 7, streak: 21, lastActivity: "2 days ago" },
  { id: "PA-9", employee: "Lena Müller", department: "Finance", program: "Yoga at HQ", status: "Enrolled", score: 9, streak: 8, lastActivity: "Today" },
  { id: "PA-10", employee: "Hiroshi Tanaka", department: "Engineering", program: "Sleep Wellness", status: "Waitlist", score: 0, streak: 0, lastActivity: "—" },
  { id: "PA-11", employee: "Maria Santos", department: "Operations", program: "Annual Health Check", status: "Completed", score: 10, streak: 0, lastActivity: "Apr 2, 2026" },
  { id: "PA-12", employee: "Raj Sharma", department: "Engineering", program: "Mindfulness Series", status: "Enrolled", score: 7, streak: 9, lastActivity: "Yesterday" },
];

const PARTICIPATION_STATUS_VARIANT: Record<ParticipationRow["status"], "success" | "info" | "destructive" | "warning"> = {
  Enrolled: "success",
  Completed: "info",
  Dropped: "destructive",
  Waitlist: "warning",
};

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function WellnessModule() {
  const { items: programs, isLoading } = useWellness();

  const activeCount = programs.filter((p) => p.status === "active").length;
  const totalParticipants = programs.reduce((s, p) => s + (p.participants || 0), 0);
  const avgScore = programs.length > 0 ? programs.reduce((s, p) => s + (p.score || 0), 0) / programs.length : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Wellness"
        description="Programs, challenges and wellbeing"
        icon={<HeartPulse className="h-5 w-5" />}
        breadcrumbs={[{ label: "Resources" }, { label: "Wellness" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("wellness")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-wellness")}>
              <Plus className="h-4 w-4" /> New program
            </Button>
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active Programs" value={activeCount} icon={Activity} tone="primary" change={2} changeLabel="vs last qtr" />
        <StatCard label="Participants" value={totalParticipants.toLocaleString()} icon={Users} tone="success" change={8} changeLabel="vs last qtr" trend={[148, 156, 168, 176, 186, 192]} />
        <StatCard label="Avg Score" value={`${avgScore.toFixed(1)} / 10`} icon={Star} tone="info" change={0.4} changeLabel="vs last qtr" trend={[7.1, 7.3, 7.4, 7.5, 7.6, 7.8]} />
        <StatCard
          label="Org Streak"
          value="12d"
          icon={Flame}
          tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Most active team</span>
              <Badge variant="warning" dot>Engineering</Badge>
            </div>
          }
        />
      </div>

      <Tabs defaultValue="programs" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="programs" className="gap-1.5"><HeartPulse className="h-4 w-4" /> Programs</TabsTrigger>
          <TabsTrigger value="challenges" className="gap-1.5"><Trophy className="h-4 w-4" /> Challenges</TabsTrigger>
          <TabsTrigger value="resources" className="gap-1.5"><BookOpen className="h-4 w-4" /> Resources</TabsTrigger>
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
          <ChallengesTab />
        </TabsContent>
        <TabsContent value="resources">
          <ResourcesTab />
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
  const resourcesCount = (r: WellnessProgram) => {
    const res = r.resources as any;
    if (Array.isArray(res)) return res.length;
    if (res && typeof res === "object") return Object.keys(res).length;
    return 0;
  };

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
      key: "resources",
      header: "Resources",
      width: "110px",
      align: "right",
      sortValue: (r) => resourcesCount(r),
      cell: (r) => {
        const count = resourcesCount(r);
        return (
          <span className="tabular-nums text-[13px] text-muted-foreground">
            {count > 0 ? <Badge variant="info" size="sm">{count}</Badge> : "—"}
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
            entity="wellness"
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
/*  Challenges with mini leaderboard                                   */
/* ------------------------------------------------------------------ */

function ChallengesTab() {
  return (
    <div className="space-y-4">
      {CHALLENGES.map((c) => {
        const t = TONE_MAP[c.tone];
        const Icon = c.icon;
        return (
          <Card key={c.id}>
            <CardHeader className="flex-row items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1", t.bg, t.text, t.ring)}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-[15px]">{c.name}</CardTitle>
                    <Badge variant="success" dot>Active</Badge>
                  </div>
                  <CardDescription className="mt-0.5 text-[12px]">
                    {c.participants} participants · <span className="font-medium text-foreground">{c.endsIn}</span>
                  </CardDescription>
                </div>
              </div>
              <Button variant="outline" size="sm" className="gap-1.5 text-[13px]" onClick={() => toast.success(`Viewing ${c.name} leaderboard`)}>
                View leaderboard <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* Leaderboard */}
                <div className="lg:col-span-2">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Top 3</p>
                  <div className="mt-2 space-y-2">
                    {c.leader.map((p, i) => (
                      <div
                        key={p.name}
                        className={cn(
                          "flex items-center gap-3 rounded-xl border p-3",
                          i === 0 ? "border-warning/30 bg-warning/5" : "border-border",
                        )}
                      >
                        <span className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ring-1",
                          i === 0 ? "bg-warning/15 text-warning ring-warning/30" :
                          i === 1 ? "bg-muted text-foreground ring-border" :
                          "bg-orange-500/15 text-orange-500 ring-orange-500/25",
                        )}>
                          {i === 0 ? <Trophy className="h-3.5 w-3.5" /> : i + 1}
                        </span>
                        <Avatar name={p.name} size="sm" />
                        <span className="flex-1 truncate text-[13px] font-medium text-foreground">{p.name}</span>
                        <span className="text-[13px] font-semibold tabular-nums text-foreground">{p.score}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Your status */}
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Your status</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-[13px] font-bold text-primary ring-1 ring-primary/15">
                      #{c.myRank}
                    </span>
                    <div>
                      <p className="text-[12px] text-muted-foreground">Your rank</p>
                      <p className="text-[13px] font-semibold text-foreground">{c.myScore}</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-semibold tabular-nums text-foreground">{c.progress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${c.progress}%` }} />
                    </div>
                  </div>
                  <Button variant="subtle" size="sm" className="mt-3 w-full gap-1.5 text-[13px]" onClick={() => toast.success("Activity logged for today")}>
                    <Flame className="h-3.5 w-3.5" /> Log today
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Resources grid                                                     */
/* ------------------------------------------------------------------ */

function ResourcesTab() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {RESOURCES.map((r) => {
        const t = TONE_MAP[r.tone];
        const Icon = r.icon;
        const typeVariant: Record<Resource["type"], "default" | "info" | "destructive" | "success"> = {
          Article: "default",
          Video: "info",
          Hotline: "destructive",
          Toolkit: "success",
        };
        return (
          <Card key={r.id} interactive>
            <CardHeader className="flex-row items-start justify-between gap-2">
              <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1", t.bg, t.text, t.ring)}>
                <Icon className="h-5 w-5" />
              </div>
              <Badge variant={typeVariant[r.type]} size="sm">{r.type}</Badge>
            </CardHeader>
            <CardContent className="space-y-2">
              <div>
                <CardTitle className="text-[15px] leading-snug">{r.title}</CardTitle>
                <CardDescription className="mt-1 text-[12px] leading-snug">{r.description}</CardDescription>
              </div>
              <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                <Activity className="h-3 w-3" />
                <span>{r.readTime}</span>
              </div>
            </CardContent>
            <CardFooter className="border-t border-border/60">
              <Button variant="ghost" size="sm" className="w-full gap-1 text-[13px]" onClick={() => toast.success(r.type === "Hotline" ? "Connecting…" : `Opening ${r.title}`)}>
                {r.type === "Hotline" ? "Call now" : r.type === "Toolkit" ? "Open toolkit" : r.type === "Video" ? "Watch" : "Read"}
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Participation DataTable                                            */
/* ------------------------------------------------------------------ */

function ParticipationTab() {
  const columns: Column<ParticipationRow>[] = [
    {
      key: "employee",
      header: "Employee",
      sticky: true,
      width: "minmax(200px, 1.4fr)",
      sortValue: (r) => r.employee,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.employee} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employee}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.department}</p>
          </div>
        </div>
      ),
    },
    {
      key: "program",
      header: "Program",
      width: "minmax(180px, 1fr)",
      sortValue: (r) => r.program,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
            <HeartPulse className="h-3.5 w-3.5" />
          </div>
          <span className="text-[13px] text-foreground">{r.program}</span>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "120px",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={PARTICIPATION_STATUS_VARIANT[r.status]} dot>{r.status}</Badge>,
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
      sortValue: (r) => r.lastActivity,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{r.lastActivity}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: () => (
        <div className="flex items-center justify-end">
          <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => toast.success("Opening participant profile")}>
            View <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={PARTICIPATION}
      getRowId={(r) => r.id}
      searchKeys={["employee", "program", "status", "department"]}
      searchPlaceholder="Search participants..."
      defaultSort={{ key: "streak", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        { label: "Send nudge", icon: Sparkles, onClick: (sel) => toast.success(`Nudged ${sel.length} participants`) },
        { label: "Export", icon: Download, onClick: () => quickExport("wellness-participation") },
      ]}
    />
  );
}
