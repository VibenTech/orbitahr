"use client";

import * as React from "react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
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
import { EntityRowActions, RowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useRecognition, useAwards, useRewardItems, useRewardRedemptions } from "@/hooks/use-entities";
import { useRecognitionStats, useRecognitionLeaderboard, useDeptLeaderboard, useNominateAward, usePendingNominations, useDecideNomination, useRedeemReward, useRewardBalance, useUpdateRedemption } from "@/hooks/use-recognition-data";
import { useCan } from "@/hooks/use-permission";
import { useCanDecide } from "@/hooks/use-can-decide";
import { openAction, openConfirm } from "@/lib/orbita/modal-store";
import { useUser } from "@/lib/stores/auth-store";
import type { Recognition, Award as AwardType, RewardRedemption, LeaderboardEntry, DeptLeaderboardEntry } from "@/types";

/* ------------------------------------------------------------------ */
/*  Badge display maps                                                 */
/* ------------------------------------------------------------------ */

const BADGE_LABEL: Record<string, string> = {
  ABOVE_AND_BEYOND: "Above & Beyond",
  GREAT_IDEA: "Great Idea",
  TEAM_PLAYER: "Team Player",
  GOAL_CRUSHER: "Goal Crusher",
  HELPING_HAND: "Helping Hand",
};

const BADGE_TONE: Record<string, "warning" | "info" | "default" | "success" | "secondary"> = {
  ABOVE_AND_BEYOND: "warning",
  GREAT_IDEA: "info",
  TEAM_PLAYER: "default",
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

function normalizeBadge(badge?: string): string {
  if (!badge) return "ABOVE_AND_BEYOND";
  if (BADGE_LABEL[badge]) return badge;
  const b = badge.toLowerCase().replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").trim();
  if (b.includes("above") || b.includes("beyond")) return "ABOVE_AND_BEYOND";
  if (b.includes("idea") || b.includes("innovat")) return "GREAT_IDEA";
  if (b.includes("team") || b.includes("player")) return "TEAM_PLAYER";
  if (b.includes("goal")) return "GOAL_CRUSHER";
  if (b.includes("help") || b.includes("hand") || b.includes("mentor")) return "HELPING_HAND";
  return "ABOVE_AND_BEYOND";
}

const fmtDate = (iso?: string | null) => {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }); } catch { return iso; }
};

const RANK_TONE: Record<number, string> = {
  1: "bg-warning/15 text-warning ring-warning/30",
  2: "bg-muted text-foreground ring-border",
  3: "bg-orange-500/15 text-orange-500 ring-orange-500/25",
};

const AWARD_TONE: Record<string, { ring: string; bg: string; text: string }> = {
  primary: { ring: "ring-primary/15", bg: "bg-primary/10", text: "text-primary" },
  success: { ring: "ring-success/20", bg: "bg-success/10", text: "text-success" },
  warning: { ring: "ring-warning/25", bg: "bg-warning/15", text: "text-[oklch(0.42_0.08_75)] dark:text-warning" },
  info: { ring: "ring-info/20", bg: "bg-info/10", text: "text-info" },
  destructive: { ring: "ring-destructive/20", bg: "bg-destructive/10", text: "text-destructive" },
};

const AWARD_ICON: Record<string, LucideIcon> = {
  Crown, Zap, Smile, Users, Heart, Star, Trophy, Medal, Gift, Sparkles, ThumbsUp,
};

const REWARD_STATUS_VARIANT: Record<string, "warning" | "info" | "success" | "destructive"> = {
  PENDING: "warning",
  APPROVED: "info",
  REDEEMED: "success",
  REJECTED: "destructive",
};

const DEPT_TONES = ["bg-primary", "bg-success", "bg-warning", "bg-info", "bg-destructive", "bg-secondary"];

/* ------------------------------------------------------------------ */
/*  Module root                                                        */
/* ------------------------------------------------------------------ */

export function RecognitionModule() {
  const { items: kudos, isLoading: feedLoading } = useRecognition();
  const { data: stats, isLoading: statsLoading } = useRecognitionStats();
  const canExport = useCan("recognition", "export");
  const canManage = useCan("recognition", "edit");

  const totalPoints = stats?.pointsThisMonth ?? kudos.reduce((s, k) => s + (k.points ?? 0), 0);

  return (
    <ModuleScaffold>
      <PageHeader
        title="Recognition"
        description="Kudos, awards and rewards"
        icon={<Award className="h-5 w-5" />}
        breadcrumbs={[{ label: "Talent" }, { label: "Recognition" }]}
        actions={
          <React.Fragment>
            {canExport && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("recognition", kudos)}>
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            {canManage && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-award")}>
                <Plus className="h-4 w-4" /> New award
              </Button>
            )}
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-kudos")}>
              <Heart className="h-4 w-4" /> Give kudos
            </Button>
          </React.Fragment>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Kudos This Month"
          value={statsLoading ? "—" : String(stats?.kudosThisMonth ?? kudos.length)}
          icon={Heart}
          tone="primary"
          change={stats?.monthChange}
          changeLabel="vs last mo"
        />
        <StatCard
          label="Top Contributors"
          value={statsLoading ? "—" : String(stats?.activeGiversCount ?? "—")}
          icon={Trophy}
          tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Gave kudos this mo</span>
            </div>
          }
        />
        <StatCard
          label="Points Awarded"
          value={statsLoading ? "—" : totalPoints.toLocaleString()}
          icon={Gift}
          tone="success"
        />
        <StatCard
          label="Participation"
          value={statsLoading ? "—" : `${stats?.participationPct ?? 0}%`}
          icon={Users}
          tone="info"
        />
      </div>

      <Tabs defaultValue="feed" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="feed" className="gap-1.5"><Heart className="h-4 w-4" /> Feed</TabsTrigger>
          <TabsTrigger value="leaderboard" className="gap-1.5"><Trophy className="h-4 w-4" /> Leaderboard</TabsTrigger>
          <TabsTrigger value="awards" className="gap-1.5"><Medal className="h-4 w-4" /> Awards</TabsTrigger>
          <TabsTrigger value="rewards" className="gap-1.5"><Gift className="h-4 w-4" /> Rewards</TabsTrigger>
        </TabsList>

        <TabsContent value="feed">
          <FeedTab kudos={kudos} isLoading={feedLoading} />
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
/*  Feed tab                                                           */
/* ------------------------------------------------------------------ */

function FeedTab({ kudos, isLoading }: { kudos: Recognition[]; isLoading: boolean }) {
  const { data: leaderboard = [] } = useRecognitionLeaderboard(30);

  const badgeCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const k of kudos) {
      const b = normalizeBadge(k.badge);
      map.set(b, (map.get(b) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([badge, count]) => ({ badge, count, label: BADGE_LABEL[badge] ?? badge }))
      .sort((a, b) => b.count - a.count);
  }, [kudos]);

  const maxBadgeCount = Math.max(...badgeCounts.map((t) => t.count), 1);
  const totalPoints = kudos.reduce((s, k) => s + (k.points ?? 0), 0);
  const uniqueGivers = new Set(kudos.map((k) => k.fromUserId)).size;

  const BADGE_BAR_TONE: Record<string, string> = {
    ABOVE_AND_BEYOND: "bg-warning",
    GREAT_IDEA: "bg-info",
    TEAM_PLAYER: "bg-primary",
    GOAL_CRUSHER: "bg-success",
    HELPING_HAND: "bg-secondary",
  };

  const columns: Column<Recognition>[] = [
    {
      key: "fromUserId",
      header: "From",
      width: "minmax(160px, 1fr)",
      sortValue: (r) => r.giver ?? r.fromUserId ?? "",
      cell: (r) => {
        const name = r.giver ?? r.giverEmployee ? `${r.giverEmployee!.firstName} ${r.giverEmployee!.lastName}` : r.fromUserId ?? "—";
        const dept = r.giverEmployee?.department?.name;
        return (
          <div className="flex items-center gap-2">
            <EmployeeAvatar name={name} size="xs" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground">{name}</p>
              {dept && <p className="truncate text-[11px] text-muted-foreground">{dept}</p>}
            </div>
          </div>
        );
      },
    },
    {
      key: "toUserId",
      header: "To",
      width: "minmax(160px, 1fr)",
      sortValue: (r) => r.recipient ?? r.toUserId ?? "",
      cell: (r) => {
        const name = r.recipient ?? r.recipientEmployee ? `${r.recipientEmployee!.firstName} ${r.recipientEmployee!.lastName}` : r.toUserId ?? "—";
        const dept = r.recipientEmployee?.department?.name;
        return (
          <div className="flex items-center gap-2">
            <EmployeeAvatar name={name} size="xs" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-foreground">{name}</p>
              {dept && <p className="truncate text-[11px] text-muted-foreground">{dept}</p>}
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
      cell: (r) => <p className="line-clamp-2 text-[13px] text-foreground">{r.message ?? "—"}</p>,
    },
    {
      key: "points",
      header: "Pts",
      width: "80px",
      align: "right",
      sortValue: (r) => r.points ?? 0,
      cell: (r) => (
        <span className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums text-primary">
          <Sparkles className="h-3 w-3" /> {r.points ?? 0}
        </span>
      ),
    },
    {
      key: "isPublic",
      header: "Visibility",
      width: "100px",
      align: "center",
      sortValue: (r) => (r.isPublic ? 1 : 0),
      cell: (r) => <Badge variant={r.isPublic ? "success" : "secondary"} size="sm" dot>{r.isPublic ? "Public" : "Private"}</Badge>,
    },
    {
      key: "date",
      header: "Date",
      width: "110px",
      sortValue: (r) => r.date ?? r.createdAt ?? "",
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.date ?? r.createdAt)}</span>,
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions entity="recognition" module="recognition" id={r.id} name={`kudos to ${r.recipient ?? r.toUserId ?? ""}`} editActionId="create-kudos" />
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
          searchPlaceholder="Search kudos…"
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
            <Stat label="Unique givers" value={String(uniqueGivers)} icon={Users} />
            <Stat label="Top badge" value={badgeCounts[0] ? BADGE_LABEL[badgeCounts[0].badge] ?? badgeCounts[0].badge : "—"} icon={Star} />
            <Stat label="Pts awarded" value={totalPoints.toLocaleString()} icon={Sparkles} />
          </CardContent>
        </Card>

        {leaderboard.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-[15px]">Top receivers (30d)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {leaderboard.slice(0, 5).map((p) => (
                <div key={p.rank} className="flex items-center gap-3">
                  <span className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ring-1",
                    RANK_TONE[p.rank] ?? "bg-muted text-muted-foreground ring-border",
                  )}>
                    {p.rank}
                  </span>
                  <EmployeeAvatar name={p.name} size="xs" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-foreground">{p.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{p.dept}</p>
                  </div>
                  <span className="text-[12px] font-semibold tabular-nums text-foreground">{p.kudos}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {badgeCounts.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-[15px]">Kudos by badge</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {badgeCounts.map((t) => (
                <div key={t.badge} className="flex items-center gap-3 text-[12px]">
                  <span className="w-28 truncate text-muted-foreground">{t.label}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("h-full rounded-full", BADGE_BAR_TONE[t.badge] ?? "bg-primary")}
                      style={{ width: `${(t.count / maxBadgeCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-6 text-right font-semibold tabular-nums text-foreground">{t.count}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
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
/*  Leaderboard tab                                                    */
/* ------------------------------------------------------------------ */

function LeaderboardTab() {
  const { data: leaderboard = [], isLoading: lbLoading } = useRecognitionLeaderboard(90);
  const { data: deptData = [], isLoading: deptLoading } = useDeptLeaderboard();

  const maxDeptCount = Math.max(...deptData.map((d) => d.count), 1);
  const top = leaderboard[0];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Leaderboard</CardTitle>
            <CardDescription>Ranked by kudos received · last 90 days</CardDescription>
          </div>
          {leaderboard.length > 0 && <Badge variant="secondary">{leaderboard.length} contributors</Badge>}
        </CardHeader>
        <CardContent className="space-y-2">
          {lbLoading ? (
            <div className="flex items-center justify-center py-10">
              <span className="h-7 w-7 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : leaderboard.length === 0 ? (
            <EmptyState icon={Trophy} title="No data yet" description="Leaderboard will populate once kudos are given." />
          ) : (
            leaderboard.map((p) => (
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
                <EmployeeAvatar name={p.name} size="sm" />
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
            ))
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        {top && (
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
                <EmployeeAvatar name={top.name} size="md" />
                <div>
                  <p className="text-[14px] font-semibold text-foreground">{top.name}</p>
                  <p className="text-[12px] text-muted-foreground">{top.dept} · {top.kudos} kudos · {top.badges} badges</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-[15px]">By department</CardTitle>
            <CardDescription>Kudos received this month</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {deptLoading ? (
              <div className="flex items-center justify-center py-6">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
              </div>
            ) : deptData.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">No department data yet.</p>
            ) : (
              deptData.map((d, i) => (
                <div key={d.name} className="flex items-center gap-3 text-[12px]">
                  <span className="w-24 truncate text-muted-foreground">{d.name}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", DEPT_TONES[i % DEPT_TONES.length])} style={{ width: `${(d.count / maxDeptCount) * 100}%` }} />
                  </div>
                  <span className="w-8 text-right font-semibold tabular-nums text-foreground">{d.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Awards tab                                                         */
/* ------------------------------------------------------------------ */

/** Nominations HR still has to decide. Renders nothing when there are none. */
function PendingNominations() {
  const canApprove = useCan("recognition", "approve");
  const canDecide = useCanDecide();
  const { data: waiting = [] } = usePendingNominations(canApprove);
  const decide = useDecideNomination();
  if (!canApprove || waiting.length === 0) return null;

  const onDecide = (id: string, status: "APPROVED" | "REJECTED") =>
    decide.mutate({ id, status }, {
      onSuccess: () => toast.success(status === "APPROVED" ? "Award given" : "Nomination declined"),
      onError: (e) => toast.error(e.message),
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-[15px]">Nominations waiting</CardTitle>
        <CardDescription className="text-xs">Approve to give the award. The person is told when they win.</CardDescription>
      </CardHeader>
      <CardContent className="divide-y divide-border pt-0">
        {waiting.map((n) => {
          const who = `${n.nominee?.firstName ?? ""} ${n.nominee?.lastName ?? ""}`.trim();
          return (
            <div key={n.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <EmployeeAvatar name={who || "—"} size="sm" />
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-foreground">{who} · {n.award?.name}</p>
                  <p className="text-[12px] text-muted-foreground">
                    Nominated by {n.nominatedBy?.firstName} {n.nominatedBy?.lastName}
                    {n.note ? ` — ${n.note}` : ""}
                  </p>
                </div>
              </div>
              {canDecide(n.nomineeId) && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => onDecide(n.id, "REJECTED")}>Decline</Button>
                  <Button size="sm" disabled={decide.isPending} onClick={() => onDecide(n.id, "APPROVED")}>Approve</Button>
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function AwardsTab() {
  const { items: awards, isLoading } = useAwards();
  const canManage = useCan("recognition", "edit");
  const { mutateAsync: nominate } = useNominateAward();

  const openNomination = (award: AwardType) =>
    openAction({
      id: "nominate-award",
      title: `Nominate for ${award.name}`,
      description: award.criteria || award.description || undefined,
      icon: Medal,
      iconTone: "warning",
      submitLabel: "Send nomination",
      fields: [
        { name: "nomineeId", label: "Who", type: "select", optionsSource: "colleagues", required: true, colSpan: 2 },
        { name: "note", label: "Why they deserve it", type: "textarea", colSpan: 2 },
      ],
      onSubmit: async (values) => {
        await nominate({ awardId: award.id, nomineeId: String(values.nomineeId), note: String(values.note ?? "") });
        return "Nomination sent.";
      },
    });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (awards.length === 0) {
    return (
      <EmptyState
        icon={Medal}
        title="No awards yet"
        description="Create your first award program to start recognizing outstanding contributions."
        primaryLabel={canManage ? "Create award" : undefined}
        primaryAction={canManage ? () => openActionById("create-award") : undefined}
      />
    );
  }

  return (
    <div className="space-y-4">
    <PendingNominations />
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {awards.map((a) => {
        const tone = a.tone && AWARD_TONE[a.tone] ? a.tone : "primary";
        const t = AWARD_TONE[tone]!;
        const Icon = (a.iconName && AWARD_ICON[a.iconName]) ? AWARD_ICON[a.iconName]! : Award;
        return (
          <Card key={a.id} interactive>
            <CardHeader className="flex-row items-start justify-between gap-2">
              <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl ring-1", t.bg, t.text, t.ring)}>
                <Icon className="h-6 w-6" />
              </div>
              <Badge variant="secondary" size="sm">{a.recipients ?? 0} {a.recipients === 1 ? "recipient" : "recipients"}</Badge>
            </CardHeader>
            <CardContent className="space-y-2">
              <div>
                <CardTitle className="text-[15px]">{a.name}</CardTitle>
                <CardDescription className="mt-0.5 text-[12px]">{a.description}</CardDescription>
              </div>
              {a.criteria && (
                <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Criteria</p>
                  <p className="mt-0.5 text-[12px] text-foreground">{a.criteria}</p>
                </div>
              )}
              {!!a.nominations?.length && (
                <p className="text-[12px] text-muted-foreground">
                  Latest: {a.nominations.map((n) => `${n.nominee?.firstName ?? ""} ${n.nominee?.lastName ?? ""}`).join(", ")}
                </p>
              )}
            </CardContent>
            <CardFooter className="gap-2 border-t border-border/60">
              <Button
                variant="subtle"
                size="sm"
                className="flex-1 text-[13px]"
                onClick={() => openNomination(a)}
              >
                Nominate
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Rewards tab                                                        */
/* ------------------------------------------------------------------ */

function RewardsTab() {
  const { items: redemptions, isLoading } = useRewardRedemptions();
  const updateRedemption = useUpdateRedemption();
  const canDecide = useCanDecide();
  const decide = (id: string, status: string, done: string) =>
    updateRedemption.mutate({ id, status }, { onSuccess: () => toast.success(done), onError: (e) => toast.error(e.message) });
  const canApprove = useCan("recognition", "approve");
  const canExport = useCan("recognition", "export");

  const columns: Column<RewardRedemption>[] = [
    {
      key: "employee",
      header: "Employee",
      sticky: true,
      width: "minmax(200px, 1.4fr)",
      sortValue: (r) => r.employee ?? "",
      cell: (r) => (
        <div className="flex items-center gap-3">
          <EmployeeAvatar name={r.employee ?? "—"} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.employee ?? "—"}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.department ?? "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "reward",
      header: "Reward",
      width: "minmax(200px, 1fr)",
      sortValue: (r) => r.reward ?? "",
      cell: (r) => (
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-success/10 text-success ring-1 ring-success/15">
            <Gift className="h-4 w-4" />
          </div>
          <span className="text-[13px] text-foreground">{r.reward ?? r.rewardItem?.name ?? "—"}</span>
        </div>
      ),
    },
    {
      key: "points",
      header: "Points",
      width: "110px",
      align: "right",
      sortValue: (r) => r.points ?? r.pointsSpent ?? 0,
      cell: (r) => (
        <span className="inline-flex items-center gap-1 text-[13px] font-semibold tabular-nums text-primary">
          <Sparkles className="h-3 w-3" /> {(r.points ?? r.pointsSpent ?? 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      width: "130px",
      sortValue: (r) => r.date ?? r.createdAt ?? "",
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.date ?? r.createdAt)}</span>,
    },
    {
      key: "status",
      header: "Status",
      width: "120px",
      sortValue: (r) => r.status,
      cell: (r) => (
        <Badge variant={REWARD_STATUS_VARIANT[r.status] ?? "secondary"} dot>
          {r.status.charAt(0) + r.status.slice(1).toLowerCase()}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      width: "60px",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end">
          {(r.status === "PENDING" || r.status === "APPROVED") && canDecide(r.employeeId) && (
            <RowActions module="recognition" items={[
              ...(r.status === "PENDING" ? [{ label: "Approve", permissionAction: "approve" as const, onClick: () => decide(r.id, "APPROVED", "Approved") }] : []),
              { label: "Mark redeemed", permissionAction: "approve", onClick: () => decide(r.id, "REDEEMED", "Marked as redeemed") },
              { label: "Reject", permissionAction: "approve", onClick: () => decide(r.id, "REJECTED", "Rejected. The points went back to the employee."), tone: "destructive" },
            ]} />
          )}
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

  return (
    <div className="space-y-6">
      <RewardStore />
      <DataTable
      columns={columns}
      data={redemptions}
      emptyTitle="No requests yet"
      emptyDescription="Rewards people ask for with their points appear here."
      getRowId={(r) => r.id}
      searchKeys={["employee", "reward", "status"]}
      searchPlaceholder="Search rewards..."
      defaultSort={{ key: "date", dir: "desc" }}
      pageSize={10}
      bulkActions={[
        ...(canApprove ? [{
          label: "Approve",
          icon: ThumbsUp,
          onClick: (sel: RewardRedemption[]) => {
            sel.forEach((r) => updateRedemption.mutate({ id: r.id, status: "APPROVED" }));
            toast.success(`${sel.length} rewards approved`);
          },
        }] : []),
        ...(canExport ? [{ label: "Export", icon: Download, onClick: (sel: RewardRedemption[]) => quickExport("rewards", sel) }] : []),
      ]}
      />
    </div>
  );
}

/** What points can buy, and how many the signed-in employee has. */
function RewardStore() {
  const { items: rewards, isLoading } = useRewardItems();
  const canManage = useCan("recognition", "edit");
  const hasProfile = !!useUser()?.employeeId;
  const { data: balance } = useRewardBalance(hasProfile);
  const { mutate: redeem, isPending } = useRedeemReward();

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="text-[15px]">Rewards you can get</CardTitle>
          <CardDescription>
            {hasProfile ? `You have ${(balance?.available ?? 0).toLocaleString()} points to spend.` : "Employees spend the points they earn from kudos here."}
          </CardDescription>
        </div>
        {canManage && (
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-reward-item")}>
            <Plus className="h-4 w-4" /> Add reward
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {!isLoading && rewards.length === 0 && <p className="text-[13px] text-muted-foreground">No rewards have been added yet.</p>}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rewards.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-foreground">{item.name}</p>
                <p className="text-[12px] tabular-nums text-muted-foreground">{item.pointsCost.toLocaleString()} points</p>
              </div>
              {hasProfile && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isPending || (balance?.available ?? 0) < item.pointsCost}
                  onClick={() =>
                    openConfirm({
                      title: `Request ${item.name}?`,
                      description: `${item.pointsCost.toLocaleString()} points are set aside until HR decides.`,
                      confirmLabel: "Request",
                      onConfirm: () =>
                        redeem(item.id, {
                          onSuccess: () => toast.success("Request sent to HR."),
                          onError: (err) => toast.error(err.message),
                        }),
                    })
                  }
                >
                  Request
                </Button>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
