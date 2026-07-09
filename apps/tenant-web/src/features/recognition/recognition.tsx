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
  Award,
  Plus,
  Download,
  Heart,
  Trophy,
  Gift,
  Users,
  Star,
  ThumbsUp,
  PartyPopper,
  Zap,
  Smile,
  Medal,
  Crown,
  Sparkles,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { openActionById, quickExport } from "@/lib/orbita/action-registry";
import { EntityRowActions, RowActions, RowActionPresets } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useRecognition } from "@/hooks/use-entities";
import type { Recognition } from "@/types";

/* ------------------------------------------------------------------ */
/*  Display helpers                                                    */
/* ------------------------------------------------------------------ */

type KudosType = "Teamwork" | "Innovation" | "Above & Beyond" | "Customer Focus" | "Leadership" | "Mentorship";

const KUDOS_TYPE_VARIANT: Record<KudosType, "primary" | "info" | "warning" | "success" | "default" | "secondary"> = {
  Teamwork: "primary",
  Innovation: "info",
  "Above & Beyond": "warning",
  "Customer Focus": "success",
  Leadership: "default",
  Mentorship: "secondary",
};

const KUDOS_TYPE_ICON: Record<KudosType, LucideIcon> = {
  Teamwork: Users,
  Innovation: Zap,
  "Above & Beyond": Star,
  "Customer Focus": Smile,
  Leadership: Crown,
  Mentorship: Heart,
};

/** Derive a KudosType from the badge string by keyword matching (with fallback) */
function deriveKudosType(badge: string): KudosType {
  const b = badge.toLowerCase();
  if (b.includes("team") || b.includes("player")) return "Teamwork";
  if (b.includes("idea") || b.includes("innovat")) return "Innovation";
  if (b.includes("above") || b.includes("beyond")) return "Above & Beyond";
  if (b.includes("customer") || b.includes("client")) return "Customer Focus";
  if (b.includes("leader") || b.includes("lead")) return "Leadership";
  if (b.includes("mentor") || b.includes("coach")) return "Mentorship";
  return "Above & Beyond";
}

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
};

/* ------------------------------------------------------------------ */
/*  Reference data (not backed by Recognition CRUD)                    */
/* ------------------------------------------------------------------ */

const LEADERBOARD = [
  { rank: 1, name: "Sarah Chen", dept: "Engineering", kudos: 42, badges: 8, points: 1840 },
  { rank: 2, name: "Diego Torres", dept: "Engineering", kudos: 38, badges: 7, points: 1620 },
  { rank: 3, name: "Priya Patel", dept: "People", kudos: 31, badges: 6, points: 1380 },
  { rank: 4, name: "Marcus Reid", dept: "Sales", kudos: 28, badges: 5, points: 1240 },
  { rank: 5, name: "Aisha Khan", dept: "Design", kudos: 24, badges: 5, points: 1080 },
  { rank: 6, name: "James Okafor", dept: "Sales", kudos: 21, badges: 4, points: 940 },
  { rank: 7, name: "Emma Wilson", dept: "Design", kudos: 19, badges: 4, points: 880 },
  { rank: 8, name: "Hiroshi Tanaka", dept: "Engineering", kudos: 17, badges: 3, points: 760 },
];

interface AwardCard {
  id: string;
  name: string;
  description: string;
  criteria: string;
  recipients: number;
  icon: LucideIcon;
  tone: "primary" | "success" | "warning" | "info" | "destructive";
}

const AWARDS: AwardCard[] = [
  { id: "AW-01", name: "Founders Award", description: "Highest honor for embodying OrbitaHR values.", criteria: "Nominated by leadership · annual", recipients: 3, icon: Crown, tone: "warning" },
  { id: "AW-02", name: "Innovator of the Quarter", description: "Recognizes outstanding product or process innovation.", criteria: "Quarterly · peer + manager nomination", recipients: 12, icon: Zap, tone: "info" },
  { id: "AW-03", name: "Customer Champion", description: "Goes above and beyond for our customers.", criteria: "Quarterly · CSAT-driven", recipients: 8, icon: Smile, tone: "success" },
  { id: "AW-04", name: "Team Player", description: "Always puts the team first, helps others succeed.", criteria: "Monthly · peer nomination", recipients: 24, icon: Users, tone: "primary" },
  { id: "AW-05", name: "Mentor of the Year", description: "Outstanding mentorship and growth of others.", criteria: "Annual · 360 feedback", recipients: 5, icon: Heart, tone: "destructive" },
  { id: "AW-06", name: "Rising Star", description: "Outstanding impact within first 12 months.", criteria: "Annual · manager nomination", recipients: 7, icon: Star, tone: "warning" },
];

interface RewardRow {
  id: string;
  employee: string;
  department: string;
  reward: string;
  points: number;
  date: string;
  status: "Pending" | "Approved" | "Redeemed" | "Rejected";
}

const REWARDS: RewardRow[] = [
  { id: "RW-92", employee: "Sarah Chen", department: "Engineering", reward: "Apple AirPods Pro", points: 800, date: "Apr 12, 2026", status: "Redeemed" },
  { id: "RW-91", employee: "Diego Torres", department: "Engineering", reward: "Patagonia jacket", points: 500, date: "Apr 10, 2026", status: "Approved" },
  { id: "RW-90", employee: "Marcus Reid", department: "Sales", reward: "$200 charity donation", points: 400, date: "Apr 9, 2026", status: "Redeemed" },
  { id: "RW-89", employee: "Priya Patel", department: "People", reward: "Extra day off", points: 600, date: "Apr 8, 2026", status: "Approved" },
  { id: "RW-88", employee: "James Okafor", department: "Sales", reward: "Apple Watch", points: 1200, date: "Apr 7, 2026", status: "Pending" },
  { id: "RW-87", employee: "Aisha Khan", department: "Design", reward: "Wacom tablet", points: 700, date: "Apr 5, 2026", status: "Redeemed" },
  { id: "RW-86", employee: "Hiroshi Tanaka", department: "Engineering", reward: "Kindle Paperwhite", points: 350, date: "Apr 3, 2026", status: "Redeemed" },
  { id: "RW-85", employee: "Emma Wilson", department: "Design", reward: "Conference ticket (Config)", points: 900, date: "Apr 2, 2026", status: "Rejected" },
  { id: "RW-84", employee: "Lena Müller", department: "Finance", reward: "Extra day off", points: 600, date: "Mar 30, 2026", status: "Redeemed" },
  { id: "RW-83", employee: "Tom Walsh", department: "Engineering", reward: "$100 gift card", points: 200, date: "Mar 28, 2026", status: "Redeemed" },
];

const REWARD_STATUS_VARIANT: Record<RewardRow["status"], "warning" | "info" | "success" | "destructive"> = {
  Pending: "warning",
  Approved: "info",
  Redeemed: "success",
  Rejected: "destructive",
};

const AWARD_TONE: Record<AwardCard["tone"], { ring: string; bg: string; text: string }> = {
  primary: { ring: "ring-primary/15", bg: "bg-primary/10", text: "text-primary" },
  success: { ring: "ring-success/20", bg: "bg-success/10", text: "text-success" },
  warning: { ring: "ring-warning/25", bg: "bg-warning/15", text: "text-[oklch(0.42_0.08_75)] dark:text-warning" },
  info: { ring: "ring-info/20", bg: "bg-info/10", text: "text-info" },
  destructive: { ring: "ring-destructive/20", bg: "bg-destructive/10", text: "text-destructive" },
};

const RANK_TONE: Record<number, string> = {
  1: "bg-warning/15 text-warning ring-warning/30",
  2: "bg-muted text-foreground ring-border",
  3: "bg-orange-500/15 text-orange-500 ring-orange-500/25",
};

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function RecognitionModule() {
  const { items: kudos, isLoading } = useRecognition();

  const totalPoints = kudos.reduce((s, k) => s + (k.points || 0), 0);

  return (
    <ModuleScaffold>
      <PageHeader
        title="Recognition"
        description="Kudos, awards and rewards"
        icon={<Award className="h-5 w-5" />}
        breadcrumbs={[{ label: "Talent" }, { label: "Recognition" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("recognition")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("New award — opened")}>
              <Plus className="h-4 w-4" /> New award
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-kudos")}>
              <Heart className="h-4 w-4" /> Give kudos
            </Button>
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Kudos This Month" value={kudos.length} icon={Heart} tone="primary" change={12} changeLabel="vs last mo" trend={[120, 138, 152, 168, 176, 184]} />
        <StatCard label="Top Contributors" value="5" icon={Trophy} tone="warning" footer={
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-muted-foreground">≥ 20 kudos / mo</span>
            <button className="font-medium text-primary hover:underline">View →</button>
          </div>
        } />
        <StatCard label="Points Awarded" value={totalPoints.toLocaleString()} icon={Gift} tone="success" change={8} changeLabel="vs last mo" trend={[1800, 1950, 2050, 2200, 2300, 2400]} />
        <StatCard label="Participation" value="78%" icon={Users} tone="info" change={5} changeLabel="vs last qtr" trend={[68, 71, 73, 75, 76, 78]} />
      </div>

      <Tabs defaultValue="feed" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="feed" className="gap-1.5"><Heart className="h-4 w-4" /> Feed</TabsTrigger>
          <TabsTrigger value="leaderboard" className="gap-1.5"><Trophy className="h-4 w-4" /> Leaderboard</TabsTrigger>
          <TabsTrigger value="awards" className="gap-1.5"><Medal className="h-4 w-4" /> Awards</TabsTrigger>
          <TabsTrigger value="rewards" className="gap-1.5"><Gift className="h-4 w-4" /> Rewards</TabsTrigger>
        </TabsList>

        <TabsContent value="feed">
          <FeedTab kudos={kudos} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="leaderboard">
          <LeaderboardTab />
        </TabsContent>
        <TabsContent value="awards">
          <AwardsTab />
        </TabsContent>
        <TabsContent value="rewards">
          <RewardsTab />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Feed                                                               */
/* ------------------------------------------------------------------ */

// ─── Production BadgeType enum ───
const BADGE_LABEL: Record<string, string> = {
  ABOVE_AND_BEYOND: "Above & Beyond",
  GREAT_IDEA: "Great Idea",
  TEAM_PLAYER: "Team Player",
  GOAL_CRUSHER: "Goal Crusher",
  HELPING_HAND: "Helping Hand",
};

const BADGE_TONE: Record<string, "warning" | "info" | "primary" | "success" | "secondary"> = {
  ABOVE_AND_BEYOND: "warning",
  GREAT_IDEA: "info",
  TEAM_PLAYER: "primary",
  GOAL_CRUSHER: "success",
  HELPING_HAND: "secondary",
};

const BADGE_ICON: Record<string, LucideIcon> = {
  ABOVE_AND_BEYOND: Star,
  GREAT_IDEA: Zap,
  TEAM_PLAYER: Users,
  GOAL_CRUSHER: Trophy,
  HELPING_HAND: Heart,
};

// Map legacy badge string (emoji + label) to production BadgeType enum
const LEGACY_BADGE_TO_PROD: Record<string, string> = {
  "above & beyond": "ABOVE_AND_BEYOND",
  "above and beyond": "ABOVE_AND_BEYOND",
  "great idea": "GREAT_IDEA",
  innovation: "GREAT_IDEA",
  "team player": "TEAM_PLAYER",
  teamwork: "TEAM_PLAYER",
  "goal crusher": "GOAL_CRUSHER",
  "helping hand": "HELPING_HAND",
  mentorship: "HELPING_HAND",
  leadership: "GOAL_CRUSHER",
  "customer focus": "HELPING_HAND",
};

function normalizeBadge(badge?: string): string {
  if (!badge) return "ABOVE_AND_BEYOND";
  if (BADGE_LABEL[badge]) return badge;
  const cleaned = badge.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").trim().toLowerCase();
  if (LEGACY_BADGE_TO_PROD[cleaned]) return LEGACY_BADGE_TO_PROD[cleaned];
  // Try keyword matching
  if (cleaned.includes("above") || cleaned.includes("beyond")) return "ABOVE_AND_BEYOND";
  if (cleaned.includes("idea") || cleaned.includes("innovat")) return "GREAT_IDEA";
  if (cleaned.includes("team") || cleaned.includes("player")) return "TEAM_PLAYER";
  if (cleaned.includes("goal")) return "GOAL_CRUSHER";
  if (cleaned.includes("help") || cleaned.includes("hand") || cleaned.includes("mentor")) return "HELPING_HAND";
  return "ABOVE_AND_BEYOND";
}

function FeedTab({ kudos, isLoading }: { kudos: Recognition[]; isLoading: boolean }) {
  // Aggregate stats from live kudos
  const typeCounts = React.useMemo(() => {
    const map = new Map<KudosType, number>();
    for (const k of kudos) {
      const t = deriveKudosType(k.badge);
      map.set(t, (map.get(t) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([type, count]) => ({ type, count }));
  }, [kudos]);

  const topType = typeCounts.sort((a, b) => b.count - a.count)[0];
  const totalPoints = kudos.reduce((s, k) => s + (k.points || 0), 0);

  const TYPE_TONE: Record<KudosType, string> = {
    Teamwork: "bg-primary",
    Innovation: "bg-info",
    "Above & Beyond": "bg-warning",
    "Customer Focus": "bg-success",
    Leadership: "bg-secondary",
    Mentorship: "bg-destructive",
  };
  const maxCount = Math.max(...typeCounts.map((t) => t.count), 1);

  const columns: Column<Recognition>[] = [
    {
      key: "fromUserId",
      header: "From",
      width: "minmax(160px, 1fr)",
      sortValue: (r) => r.fromUserId ?? r.giver ?? "",
      cell: (r) => {
        const from = r.fromUserId ?? r.giver ?? "";
        if (!from) return <span className="text-[12px] text-muted-foreground">—</span>;
        return (
          <div className="flex items-center gap-2">
            <Avatar name={from} size="xs" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground">{from}</p>
              <p className="truncate font-mono text-[11px] text-muted-foreground">{r.fromUserId ?? "—"}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "toUserId",
      header: "To",
      width: "minmax(160px, 1fr)",
      sortValue: (r) => r.toUserId ?? r.recipient ?? "",
      cell: (r) => {
        const to = r.toUserId ?? r.recipient ?? "";
        if (!to) return <span className="text-[12px] text-muted-foreground">—</span>;
        return (
          <div className="flex items-center gap-2">
            <Avatar name={to} size="xs" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground">{to}</p>
              <p className="truncate font-mono text-[11px] text-muted-foreground">{r.toUserId ?? "—"}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "badge",
      header: "Badge",
      width: "170px",
      sortValue: (r) => normalizeBadge(r.badge),
      cell: (r) => {
        const b = normalizeBadge(r.badge);
        const Icon = BADGE_ICON[b] ?? Star;
        return (
          <Badge variant={BADGE_TONE[b] ?? "secondary"} size="sm">
            <Icon className="h-3 w-3" /> {BADGE_LABEL[b] ?? b}
          </Badge>
        );
      },
    },
    {
      key: "message",
      header: "Message",
      width: "minmax(220px, 1.6fr)",
      sortValue: (r) => r.message ?? "",
      cell: (r) => (
        <p className="line-clamp-2 text-[13px] text-foreground">{r.message ?? "—"}</p>
      ),
    },
    {
      key: "isPublic",
      header: "Visibility",
      width: "110px",
      align: "center",
      sortValue: (r) => (r.isPublic ?? true) ? 1 : 0,
      cell: (r) => {
        const pub = r.isPublic ?? true;
        return (
          <Badge variant={pub ? "success" : "secondary"} size="sm" dot>
            {pub ? "Public" : "Private"}
          </Badge>
        );
      },
    },
    {
      key: "date",
      header: "Date",
      width: "110px",
      sortValue: (r) => r.date ?? "",
      cell: (r) => (
        <span className="text-[13px] tabular-nums text-muted-foreground">
          {r.date ? fmtDate(r.date) : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="recognition"
            id={r.id}
            name={`kudos to ${r.toUserId ?? r.recipient ?? ""}`}
            editActionId="create-kudos"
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

  if (kudos.length === 0) {
    return (
      <EmptyState
        icon={Heart}
        title="No kudos yet"
        description="Spread some love — give kudos to a teammate to see it appear here."
        primaryLabel="Give kudos"
        primaryAction={() => openActionById("create-kudos")}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <DataTable<Recognition>
          columns={columns}
          data={kudos}
          getRowId={(r) => r.id}
          searchKeys={["fromUserId", "giver", "toUserId", "recipient", "badge", "message"]}
          searchPlaceholder="Search kudos by giver, recipient, badge…"
          pageSize={10}
          defaultSort={{ key: "date", dir: "desc" }}
        />
      </div>

      <div className="space-y-4">
        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
          <CardHeader>
            <CardTitle className="text-[15px]">This month</CardTitle>
            <CardDescription>Across the org</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Stat label="Kudos sent" value={String(kudos.length)} icon={Heart} />
            <Stat label="Avg per employee" value={(kudos.length / Math.max(1, new Set(kudos.map((k) => k.fromUserId ?? k.giver)).size)).toFixed(1)} icon={Users} />
            <Stat label="Top type" value={topType?.type ?? "—"} icon={Users} />
            <Stat label="Pts awarded" value={totalPoints.toLocaleString()} icon={Sparkles} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Top receivers</CardTitle>
            <CardDescription>This month</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {LEADERBOARD.slice(0, 5).map((p) => (
              <div key={p.rank} className="flex items-center gap-3">
                <span className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ring-1",
                  RANK_TONE[p.rank] ?? "bg-muted text-muted-foreground ring-border",
                )}>
                  {p.rank}
                </span>
                <Avatar name={p.name} size="xs" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-foreground">{p.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{p.dept}</p>
                </div>
                <span className="text-[12px] font-semibold tabular-nums text-foreground">{p.kudos}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">Kudos by type</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {typeCounts.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">No data yet.</p>
            ) : (
              typeCounts.map((t) => (
                <div key={t.type} className="flex items-center gap-3 text-[12px]">
                  <span className="w-28 text-muted-foreground">{t.type}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", TYPE_TONE[t.type])} style={{ width: `${(t.count / maxCount) * 100}%` }} />
                  </div>
                  <span className="w-8 text-right font-semibold tabular-nums text-foreground">{t.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1">
        <p className="text-[12px] text-muted-foreground">{label}</p>
        <p className="text-[14px] font-semibold text-foreground">{value}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Leaderboard                                                        */
/* ------------------------------------------------------------------ */

function LeaderboardTab() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Leaderboard</CardTitle>
            <CardDescription>Ranked by kudos received · last 90 days</CardDescription>
          </div>
          <Badge variant="secondary">8 contributors</Badge>
        </CardHeader>
        <CardContent className="space-y-2">
          {LEADERBOARD.map((p) => (
            <div
              key={p.rank}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/40",
                p.rank <= 3 ? "border-warning/30 bg-warning/5" : "border-border",
              )}
            >
              <span className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ring-1",
                RANK_TONE[p.rank] ?? "bg-muted text-muted-foreground ring-border",
              )}>
                {p.rank === 1 ? <Crown className="h-4 w-4" /> : p.rank}
              </span>
              <Avatar name={p.name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-foreground">{p.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{p.dept}</p>
              </div>
              <div className="flex items-center gap-4 text-[13px]">
                <div className="text-center">
                  <p className="text-[11px] text-muted-foreground">Kudos</p>
                  <p className="font-semibold tabular-nums text-foreground">{p.kudos}</p>
                </div>
                <div className="text-center">
                  <p className="text-[11px] text-muted-foreground">Badges</p>
                  <p className="font-semibold tabular-nums text-foreground">{p.badges}</p>
                </div>
                <div className="text-center">
                  <p className="text-[11px] text-muted-foreground">Points</p>
                  <p className="font-semibold tabular-nums text-primary">{p.points.toLocaleString()}</p>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card className="border-warning/30 bg-gradient-to-br from-warning/10 via-card to-card">
          <CardHeader className="flex-row items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-[15px]">#1 this quarter</CardTitle>
              <CardDescription>Top contributor</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-center gap-3 rounded-xl border border-warning/30 bg-card p-3">
              <Avatar name="Sarah Chen" size="md" />
              <div>
                <p className="text-[14px] font-semibold text-foreground">Sarah Chen</p>
                <p className="text-[12px] text-muted-foreground">Engineering · 42 kudos · 8 badges</p>
              </div>
            </div>
            <Button variant="subtle" size="sm" className="mt-3 w-full gap-1.5" onClick={() => toast.success("Opening Sarah Chen's profile")}>
              View profile <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">By department</CardTitle>
            <CardDescription>Kudos received this month</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              { dept: "Engineering", count: 78, tone: "bg-primary" },
              { dept: "Sales", count: 42, tone: "bg-success" },
              { dept: "Design", count: 26, tone: "bg-warning" },
              { dept: "People", count: 18, tone: "bg-info" },
              { dept: "Operations", count: 12, tone: "bg-destructive" },
              { dept: "Finance", count: 8, tone: "bg-secondary" },
            ].map((d) => (
              <div key={d.dept} className="flex items-center gap-3 text-[12px]">
                <span className="w-24 text-muted-foreground">{d.dept}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className={cn("h-full rounded-full", d.tone)} style={{ width: `${(d.count / 78) * 100}%` }} />
                </div>
                <span className="w-8 text-right font-semibold tabular-nums text-foreground">{d.count}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Awards grid                                                        */
/* ------------------------------------------------------------------ */

function AwardsTab() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {AWARDS.map((a) => {
        const t = AWARD_TONE[a.tone];
        const Icon = a.icon;
        return (
          <Card key={a.id} interactive>
            <CardHeader className="flex-row items-start justify-between gap-2">
              <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl ring-1", t.bg, t.text, t.ring)}>
                <Icon className="h-6 w-6" />
              </div>
              <Badge variant="secondary" size="sm">{a.recipients} recipients</Badge>
            </CardHeader>
            <CardContent className="space-y-2">
              <div>
                <CardTitle className="text-[15px]">{a.name}</CardTitle>
                <CardDescription className="mt-0.5 text-[12px]">{a.description}</CardDescription>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Criteria</p>
                <p className="mt-0.5 text-[12px] text-foreground">{a.criteria}</p>
              </div>
            </CardContent>
            <CardFooter className="gap-2 border-t border-border/60">
              <Button variant="outline" size="sm" className="flex-1 text-[13px]" onClick={() => toast.success(`Viewing ${a.name} recipients`)}>Recipients</Button>
              <Button variant="subtle" size="sm" className="flex-1 text-[13px]" onClick={() => toast.success(`Nominating for ${a.name}`)}>Nominate</Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Rewards DataTable                                                  */
/* ------------------------------------------------------------------ */

function RewardsTab() {
  const columns: Column<RewardRow>[] = [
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
      key: "reward",
      header: "Reward",
      width: "minmax(200px, 1fr)",
      sortValue: (r) => r.reward,
      cell: (r) => (
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-success/10 text-success ring-1 ring-success/15">
            <Gift className="h-4 w-4" />
          </div>
          <span className="text-[13px] text-foreground">{r.reward}</span>
        </div>
      ),
    },
    {
      key: "points",
      header: "Points",
      width: "110px",
      align: "right",
      sortValue: (r) => r.points,
      cell: (r) => (
        <span className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums text-primary">
          <Sparkles className="h-3 w-3" /> {r.points.toLocaleString()}
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      width: "130px",
      sortValue: (r) => r.date,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{r.date}</span>,
    },
    {
      key: "status",
      header: "Status",
      width: "120px",
      sortValue: (r) => r.status,
      cell: (r) => <Badge variant={REWARD_STATUS_VARIANT[r.status]} dot>{r.status}</Badge>,
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end">
          <RowActions items={RowActionPresets.generic(r.employee)} />
        </div>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={REWARDS}
      getRowId={(r) => r.id}
      searchKeys={["employee", "reward", "status"]}
      searchPlaceholder="Search rewards..."
      defaultSort={{ key: "date", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        { label: "Approve", icon: ThumbsUp, onClick: (sel) => toast.success(`${sel.length} rewards approved`) },
        { label: "Export", icon: Download, onClick: () => quickExport("rewards") },
      ]}
    />
  );
}
