"use client";

import * as React from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { openActionById } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
} from "recharts";
import {
  Megaphone,
  Plus,
  Archive,
  Calendar,
  Eye,
  Heart,
  PartyPopper,
  ChevronRight,
  Pin,
  Send,
  FileEdit,
  TrendingUp,
  Users,
  Building2,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useAnnouncements } from "@/hooks/use-entities";
import type { Announcement, AnnouncementCategory } from "@/types";
import { performBulkDelete, performStatusChange } from "@/services/crud-dispatcher";

/* ------------------------------------------------------------------ */
/*  Static reference data (charts)                                     */
/* ------------------------------------------------------------------ */

const VIEWS_TREND = [
  { d: "Apr 8", v: 1820 },
  { d: "Apr 9", v: 2140 },
  { d: "Apr 10", v: 1980 },
  { d: "Apr 11", v: 2410 },
  { d: "Apr 12", v: 2260 },
  { d: "Apr 13", v: 1620 },
  { d: "Apr 14", v: 2840 },
  { d: "Apr 15", v: 3120 },
];

const REACH_BY_DEPT = [
  { name: "Engineering", value: 66, fill: "oklch(0.55 0.18 255)" },
  { name: "Sales", value: 25, fill: "oklch(0.62 0.15 150)" },
  { name: "Design", value: 12, fill: "oklch(0.74 0.16 75)" },
  { name: "Operations", value: 22, fill: "oklch(0.6 0.14 240)" },
  { name: "People", value: 8, fill: "oklch(0.6 0.14 280)" },
  { name: "Finance", value: 15, fill: "oklch(0.7 0.15 200)" },
];

const REACTION_BREAKDOWN = [
  { name: "🚀 Rocket", value: 167, fill: "oklch(0.55 0.18 255)" },
  { name: "❤️ Heart", value: 150, fill: "oklch(0.58 0.21 27)" },
  { name: "🎉 Party", value: 104, fill: "oklch(0.74 0.16 75)" },
  { name: "👍 Thumbs", value: 73, fill: "oklch(0.6 0.14 240)" },
  { name: "🙌 Hands", value: 46, fill: "oklch(0.62 0.15 150)" },
  { name: "🧘 Wellness", value: 41, fill: "oklch(0.6 0.14 280)" },
];

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const categoryMeta: Record<AnnouncementCategory, { variant: "default" | "info" | "warning" | "success" | "destructive"; icon: LucideIcon }> = {
  news: { variant: "default", icon: Building2 },
  policy: { variant: "warning", icon: FileEdit },
  event: { variant: "destructive", icon: PartyPopper },
  benefit: { variant: "success", icon: Heart },
  alert: { variant: "info", icon: Sparkles },
};

const CATEGORY_LABEL: Record<AnnouncementCategory, string> = {
  news: "News",
  policy: "Policy",
  event: "Event",
  benefit: "Benefit",
  alert: "Alert",
};

function fmtDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function fmtDateTime(iso: string): { date: string; time: string } {
  if (!iso) return { date: "—", time: "" };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { date: iso, time: "" };
  return {
    date: d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    time: d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
  };
}

function ProgressBar({ value, tone = "primary" }: { value: number; tone?: "primary" | "info" | "success" | "warning" | "destructive" }) {
  const toneClass: Record<string, string> = {
    primary: "bg-primary",
    info: "bg-info",
    success: "bg-success",
    warning: "bg-warning",
    destructive: "bg-destructive",
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full rounded-full transition-all", toneClass[tone])} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function AnnouncementsModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: announcements, isLoading } = useAnnouncements();

  // ─── Filter by status ───────────────────────────────────────
  const feedItems = announcements.filter((a) => a.status === "published");
  const scheduledItems = announcements.filter((a) => a.status === "scheduled");
  const draftItems = announcements.filter((a) => a.status === "draft");

  // ─── KPI stats (computed from live data) ────────────────────
  const totalViews = announcements.reduce((s, a) => s + (a.views || 0), 0);
  const totalReactions = announcements.reduce((s, a) => s + (a.reactions || 0), 0);
  const viewsAvg = feedItems.length > 0 ? Math.round(totalViews / feedItems.length) : 0;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Announcements"
        description={`${announcements.length} company-wide news and updates`}
        icon={<Megaphone className="h-5 w-5" />}
        breadcrumbs={[{ label: "Work" }, { label: "Announcements" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Archive opened")}>
              <Archive className="h-4 w-4" /> Archive
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("Scheduler opened")}>
              <Calendar className="h-4 w-4" /> Schedule
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-announcement")}>
              <Plus className="h-4 w-4" /> New announcement
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Published"
          value={isLoading ? "—" : feedItems.length}
          change={2}
          changeLabel="vs last mo"
          icon={Megaphone}
          tone="primary"
          trend={[4, 5, 6, 7, 7, 8]}
        />
        <StatCard
          label="Scheduled"
          value={isLoading ? "—" : scheduledItems.length}
          icon={Calendar}
          tone="info"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{draftItems.length} drafts</span>
              <button className="font-medium text-primary hover:underline">View →</button>
            </div>
          }
        />
        <StatCard
          label="Views Avg"
          value={isLoading ? "—" : viewsAvg}
          change={4}
          changeLabel="vs last mo"
          icon={Eye}
          tone="success"
          trend={[84, 86, 88, 89, 90, 92]}
        />
        <StatCard
          label="Reactions"
          value={isLoading ? "—" : totalReactions}
          change={18}
          changeLabel="vs last mo"
          icon={Heart}
          tone="destructive"
          trend={[280, 310, 340, 370, 395, 412]}
        />
      </div>

      <Tabs defaultValue="feed" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="feed" className="gap-1.5">
            <Megaphone className="h-4 w-4" /> Feed
          </TabsTrigger>
          <TabsTrigger value="scheduled" className="gap-1.5">
            <Calendar className="h-4 w-4" /> Scheduled
          </TabsTrigger>
          <TabsTrigger value="drafts" className="gap-1.5">
            <FileEdit className="h-4 w-4" /> Drafts
          </TabsTrigger>
          <TabsTrigger value="analytics" className="gap-1.5">
            <TrendingUp className="h-4 w-4" /> Analytics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="feed">
          <FeedView items={feedItems} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="scheduled">
          <ScheduledView items={scheduledItems} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="drafts">
          <DraftsView items={draftItems} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="analytics">
          <AnalyticsView />
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Feed view                                                          */
/* ------------------------------------------------------------------ */

function FeedView({ items, isLoading }: { items: Announcement[]; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <EmptyState
        icon={Megaphone}
        title="No published announcements"
        description="Published announcements will appear here. Create a new announcement to get started."
        primaryLabel="New announcement"
        primaryAction={() => openActionById("create-announcement")}
      />
    );
  }
  const [featured, ...rest] = items;
  return (
    <div className="flex flex-col gap-4">
      <FeaturedCard announcement={featured} />
      {rest.map((a) => (
        <FeedCard key={a.id} announcement={a} />
      ))}
    </div>
  );
}

function FeaturedCard({ announcement: a }: { announcement: Announcement }) {
  const cat = categoryMeta[a.category];
  const Icon = cat.icon;
  const dt = fmtDateTime(a.publishDate);
  return (
    <Card className="overflow-hidden border-primary/20">
      {/* Gradient header banner */}
      <div className="relative h-24 bg-gradient-to-br from-primary/15 via-primary/5 to-card">
        <div className="absolute inset-0 flex items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-white shadow-md">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <Badge variant="default" size="sm" className="gap-1">
                <Pin className="h-2.5 w-2.5" /> Featured
              </Badge>
              <p className="mt-1 text-[11px] text-muted-foreground">Pinned for everyone</p>
            </div>
          </div>
          <Badge variant={cat.variant} size="lg" className="gap-1">
            <Icon className="h-3.5 w-3.5" /> {CATEGORY_LABEL[a.category]}
          </Badge>
        </div>
      </div>

      <CardHeader className="flex-row items-start gap-3 pt-4">
        <Avatar name={a.author} size="default" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-foreground">{a.author}</span>
            <span className="text-[12px] text-muted-foreground">· {dt.date} {dt.time}</span>
          </div>
        </div>
        <div onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="announcements"
            id={a.id}
            name={a.title}
            editActionId="create-announcement"
            approveStatus="published"
            rejectStatus="archived"
          />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <h3 className="text-xl font-semibold tracking-tight text-foreground">{a.title}</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{a.body}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge variant="outline" size="sm" className="gap-1">
            <Users className="h-3 w-3" /> {a.audience}
          </Badge>
          <Badge variant="secondary" size="sm" className="gap-1">
            <Eye className="h-3 w-3" /> {a.views} views
          </Badge>
        </div>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {a.reactions > 0 && (
            <button
              onClick={() => toast.success(`You reacted ❤️`)}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[12px] transition-colors hover:border-primary/30 hover:bg-primary/5"
            >
              <span>❤️</span>
              <span className="tabular-nums text-muted-foreground">{a.reactions}</span>
            </button>
          )}
          <button
            onClick={() => toast.success("Pick a reaction")}
            className="inline-flex items-center rounded-md border border-dashed border-border px-2 py-1 text-[12px] text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/5"
          >
            <Heart className="h-3.5 w-3.5" /> React
          </button>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="subtle" size="sm" className="gap-1.5" onClick={() => toast.success("Opening full announcement…")}>
            Read more <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}

function FeedCard({ announcement: a }: { announcement: Announcement }) {
  const cat = categoryMeta[a.category];
  const Icon = cat.icon;
  const dt = fmtDateTime(a.publishDate);
  return (
    <Card interactive>
      <CardHeader className="flex-row items-start gap-3">
        <Avatar name={a.author} size="default" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-foreground">{a.author}</span>
            <span className="text-[12px] text-muted-foreground">· {dt.date} {dt.time}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <Badge variant={cat.variant} size="sm" className="gap-1">
              <Icon className="h-3 w-3" /> {CATEGORY_LABEL[a.category]}
            </Badge>
            {a.pinToTop && (
              <Badge variant="secondary" size="sm" className="gap-1">
                <Pin className="h-2.5 w-2.5" /> Pinned
              </Badge>
            )}
          </div>
        </div>
        <div onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="announcements"
            id={a.id}
            name={a.title}
            editActionId="create-announcement"
            approveStatus="published"
            rejectStatus="archived"
          />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <h3 className="text-[16px] font-semibold tracking-tight text-foreground">{a.title}</h3>
        <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
          {a.body.length > 220 ? a.body.slice(0, 220) + "…" : a.body}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge variant="outline" size="sm" className="gap-1">
            <Users className="h-3 w-3" /> {a.audience}
          </Badge>
          <Badge variant="secondary" size="sm" className="gap-1">
            <Eye className="h-3 w-3" /> {a.views} views
          </Badge>
        </div>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {a.reactions > 0 && (
            <button
              onClick={() => toast.success(`You reacted ❤️`)}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[12px] transition-colors hover:border-primary/30 hover:bg-primary/5"
            >
              <span>❤️</span>
              <span className="tabular-nums text-muted-foreground">{a.reactions}</span>
            </button>
          )}
          <button
            onClick={() => toast.success("Pick a reaction")}
            className="inline-flex items-center rounded-md border border-dashed border-border px-2 py-0.5 text-[12px] text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/5"
          >
            <Heart className="h-3.5 w-3.5" /> React
          </button>
        </div>
        <Button variant="ghost" size="sm" className="gap-1.5 text-[13px]" onClick={() => toast.success("Opening full announcement…")}>
          Read more <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </CardFooter>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Scheduled view                                                     */
/* ------------------------------------------------------------------ */

function ScheduledView({ items, isLoading }: { items: Announcement[]; isLoading: boolean }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle>Scheduled</CardTitle>
          <CardDescription>Announcements queued to publish automatically</CardDescription>
        </div>
        <Button variant="subtle" size="sm" className="gap-1.5" onClick={() => openActionById("create-announcement")}>
          <Plus className="h-3.5 w-3.5" /> Schedule new
        </Button>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No scheduled announcements"
            description="Schedule an announcement to publish automatically at a future date."
            primaryLabel="Schedule new"
            primaryAction={() => openActionById("create-announcement")}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((a) => {
              const cat = categoryMeta[a.category];
              const Icon = cat.icon;
              const dt = fmtDateTime(a.publishDate);
              return (
                <div
                  key={a.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/30 sm:flex-row sm:items-center"
                >
                  {/* Date block */}
                  <div className="flex items-center gap-3 sm:w-44 sm:shrink-0">
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[12px] font-medium text-foreground">{dt.date}</p>
                      <p className="text-[11px] tabular-nums text-muted-foreground">{dt.time}</p>
                    </div>
                  </div>
                  <div className="hidden h-12 w-px bg-border sm:block" />
                  {/* Title + meta */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={cat.variant} size="sm" className="gap-1">
                        <Icon className="h-3 w-3" /> {CATEGORY_LABEL[a.category]}
                      </Badge>
                      <Badge variant="info" size="sm" dot>Scheduled</Badge>
                    </div>
                    <p className="mt-1 truncate text-[13px] font-medium text-foreground">{a.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      <Users className="mr-1 inline h-3 w-3" />
                      {a.audience} · by {a.author}
                    </p>
                  </div>
                  {/* Actions */}
                  <div className="flex items-center gap-2 sm:shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-[13px]"
                      onClick={async () => {
                        await performStatusChange("announcements", a.id, "published");
                      }}
                    >
                      <Send className="h-3.5 w-3.5" /> Publish now
                    </Button>
                    <div onClick={(e) => e.stopPropagation()}>
                      <EntityRowActions
                        entity="announcements"
                        id={a.id}
                        name={a.title}
                        editActionId="create-announcement"
                        rejectStatus="archived"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Drafts view                                                        */
/* ------------------------------------------------------------------ */

function DraftsView({ items, isLoading }: { items: Announcement[]; isLoading: boolean }) {
  return (
    <>
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={FileEdit}
          title="No drafts"
          description="Draft announcements will appear here. Start writing to save a draft."
          primaryLabel="New announcement"
          primaryAction={() => openActionById("create-announcement")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((d) => {
            const cat = categoryMeta[d.category];
            const Icon = cat.icon;
            const progress = d.body ? Math.min(100, Math.round((d.body.length / 400) * 100)) : 0;
            return (
              <Card key={d.id} interactive className="flex flex-col">
                <CardHeader className="flex-row items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-[oklch(0.42_0.08_75)] ring-1 ring-warning/25 dark:text-warning">
                    <FileEdit className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <CardTitle className="truncate text-[15px]">{d.title || "Untitled draft"}</CardTitle>
                    <CardDescription className="mt-0.5">Updated {fmtDate(d.updatedAt)}</CardDescription>
                  </div>
                  <div onClick={(e) => e.stopPropagation()}>
                    <EntityRowActions
                      entity="announcements"
                      id={d.id}
                      name={d.title || "Untitled draft"}
                      editActionId="create-announcement"
                      approveStatus="published"
                      rejectStatus="archived"
                    />
                  </div>
                </CardHeader>
                <CardContent className="flex-1 pt-0">
                  <div className="flex items-center justify-between text-[12px] text-muted-foreground">
                    <span>Completion</span>
                    <span className="font-medium tabular-nums text-foreground">{progress}%</span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar value={progress} tone={progress >= 75 ? "success" : progress >= 50 ? "info" : "warning"} />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Avatar name={d.author} size="xs" />
                    <span className="text-[12px] text-muted-foreground">{d.author}</span>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Badge variant="outline" size="sm" className="gap-1">
                      <Icon className="h-3 w-3" /> {CATEGORY_LABEL[d.category]}
                    </Badge>
                    <Badge variant="outline" size="sm" className="gap-1">
                      <Users className="h-3 w-3" /> {d.audience}
                    </Badge>
                  </div>
                </CardContent>
                <CardFooter className="justify-between border-t border-border/60 pt-4">
                  <Button variant="ghost" size="sm" className="gap-1.5 text-[13px]" onClick={() => openActionById("create-announcement")}>
                    <FileEdit className="h-3.5 w-3.5" /> Continue
                  </Button>
                  <Button
                    variant="subtle"
                    size="sm"
                    className="gap-1.5"
                    onClick={async () => {
                      await performStatusChange("announcements", d.id, "published");
                    }}
                  >
                    <Send className="h-3.5 w-3.5" /> Publish
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Analytics view                                                     */
/* ------------------------------------------------------------------ */

function AnalyticsView() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Views over time */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Views over time</CardTitle>
              <CardDescription>Total announcement views · last 8 days</CardDescription>
            </div>
            <Badge variant="success" dot>
              <TrendingUp className="h-3 w-3" /> +18% vs last wk
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={VIEWS_TREND} margin={{ left: -16, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                  <Area
                    type="monotone"
                    dataKey="v"
                    stroke="oklch(0.55 0.18 255)"
                    strokeWidth={2.5}
                    fill="url(#viewsGrad)"
                    dot={{ r: 3, fill: "oklch(0.55 0.18 255)" }}
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-4 border-t border-border pt-4">
              <div>
                <p className="text-[13px] text-muted-foreground">Total views (8d)</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums">18,190</p>
              </div>
              <div>
                <p className="text-[13px] text-muted-foreground">Avg / day</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums">2,274</p>
              </div>
              <div>
                <p className="text-[13px] text-muted-foreground">Peak day</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums text-success">3,120</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Reaction breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Reaction breakdown</CardTitle>
            <CardDescription>412 reactions this month</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={REACTION_BREAKDOWN}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="58%"
                    outerRadius="100%"
                    paddingAngle={2}
                    stroke="var(--card)"
                    strokeWidth={2}
                  >
                    {REACTION_BREAKDOWN.map((d, i) => (
                      <Cell key={i} fill={d.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-semibold tabular-nums">412</span>
                <span className="text-[11px] text-muted-foreground">reactions</span>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-1.5">
              {REACTION_BREAKDOWN.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-[12px]">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} />
                    {d.name}
                  </span>
                  <span className="font-medium tabular-nums">{d.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Reach by department */}
      <Card>
        <CardHeader>
          <CardTitle>Reach by department</CardTitle>
          <CardDescription>Unique viewers per department · last 30 days</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={REACH_BY_DEPT} margin={{ left: -16, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {REACH_BY_DEPT.map((d, i) => (
                    <Cell key={i} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-3 lg:grid-cols-6">
            {REACH_BY_DEPT.map((d) => {
              const pct = Math.round((d.value / 248) * 100);
              return (
                <div key={d.name} className="rounded-lg border border-border bg-muted/30 p-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} />
                    <span className="truncate text-[12px] font-medium text-foreground">{d.name}</span>
                  </div>
                  <p className="mt-1.5 text-lg font-semibold tabular-nums">{d.value}</p>
                  <p className="text-[11px] text-muted-foreground">{pct}% of org</p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
