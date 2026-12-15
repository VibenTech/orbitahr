"use client";

import * as React from "react";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { openActionById, openEditSheet } from "@/lib/orbita/action-registry";
import { EntityRowActions } from "@/components/shared/row-actions";
import { useAuthStore } from "@/lib/stores/auth-store";
import { toast } from "sonner";
import { toastError } from "@/lib/toast-error";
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
  Download,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import { useAnnouncements } from "@/hooks/use-entities";
import { useAnnouncementAnalytics, useAnnouncementEngagement, type AnnouncementAnalytics } from "@/hooks/use-announcement-analytics";
import { audienceLabel } from "@/lib/orbita/audience";
import { performStatusChange } from "@/services/crud-dispatcher";
import { useCan } from "@/hooks/use-permission";
import type { Announcement, AnnouncementCategory } from "@/types";

/* ------------------------------------------------------------------ */
/*  Chart palette (categorical)                                        */
/* ------------------------------------------------------------------ */

const CHART_COLORS = [
  "oklch(0.55 0.18 255)",
  "oklch(0.62 0.15 150)",
  "oklch(0.74 0.16 75)",
  "oklch(0.6 0.14 240)",
  "oklch(0.6 0.14 280)",
  "oklch(0.7 0.15 200)",
  "oklch(0.58 0.21 27)",
];

const REACTION_EMOJIS = ["🚀", "❤️", "🎉", "👍", "🙌", "🧘"] as const;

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

function catOf(a: Announcement): AnnouncementCategory {
  const c = (a.category as string) || "news";
  return (["news", "policy", "event", "benefit", "alert"].includes(c) ? c : "news") as AnnouncementCategory;
}

function fmtDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function fmtDateTime(iso?: string): { date: string; time: string } {
  if (!iso) return { date: "—", time: "" };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { date: iso, time: "" };
  return {
    date: d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    time: d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
  };
}

function downloadCsv(rows: Announcement[]) {
  const headers = ["Title", "Category", "Audience", "Status", "Author", "Publish date", "Views", "Reactions"];
  const escape = (v: unknown) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    headers.join(","),
    ...rows.map((a) =>
      [
        a.title,
        CATEGORY_LABEL[catOf(a)],
        a.audience ?? "all",
        a.status ?? "",
        a.author ?? "",
        fmtDate(a.publishDate),
        a.views ?? 0,
        a.reactions ?? 0,
      ]
        .map(escape)
        .join(","),
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `announcements-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/*  Reaction control (real toggle via API)                             */
/* ------------------------------------------------------------------ */

function ReactionBar({ announcement: a, size = "default" }: { announcement: Announcement; size?: "default" | "sm" }) {
  const { react } = useAnnouncementEngagement();
  const pad = size === "sm" ? "px-2 py-0.5" : "px-2 py-1";

  const doReact = (emoji: string) => {
    react.mutate(
      { id: a.id, emoji },
      {
        onSuccess: (data) => toast.success(data?.reacted ? `Reacted ${emoji}` : `Removed ${emoji}`),
        onError: toastError("Failed to react"),
      },
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      {/* One chip per emoji; yours is highlighted and clicking it takes your reaction back. */}
      {Object.entries(a.reactionCounts ?? {})
        .filter(([, n]) => n > 0)
        .map(([emoji, n]) => {
          const mine = (a.myReactions ?? []).includes(emoji);
          return (
            <button
              key={emoji}
              onClick={() => doReact(emoji)}
              disabled={react.isPending}
              aria-pressed={mine}
              title={mine ? `Remove your ${emoji}` : `React ${emoji}`}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border text-[12px] transition-colors hover:border-primary/30 hover:bg-primary/5 disabled:opacity-60",
                mine ? "border-primary/40 bg-primary/10" : "border-border bg-card",
                pad,
              )}
            >
              <span>{emoji}</span>
              <span className="tabular-nums text-muted-foreground">{n}</span>
            </button>
          );
        })}
      <Popover>
        <PopoverTrigger asChild>
          <button
            disabled={react.isPending}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border border-dashed border-border text-[12px] text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/5 disabled:opacity-60",
              pad,
            )}
          >
            <Heart className="h-3.5 w-3.5" /> React
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-1.5" align="start">
          <div className="flex items-center gap-1">
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => doReact(emoji)}
                className="flex h-8 w-8 items-center justify-center rounded-md text-base transition-transform hover:scale-125 hover:bg-muted"
                aria-label={`React ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Detail dialog (records a view when opened)                         */
/* ------------------------------------------------------------------ */

function AnnouncementDetailDialog({
  announcement: a,
  open,
  onOpenChange,
}: {
  announcement: Announcement | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  if (!a) return null;
  const cat = categoryMeta[catOf(a)];
  const Icon = cat.icon;
  const dt = fmtDateTime(a.publishDate);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="mb-2 flex items-center gap-2">
            <Badge variant={cat.variant} size="sm" className="gap-1">
              <Icon className="h-3 w-3" /> {CATEGORY_LABEL[catOf(a)]}
            </Badge>
            {a.pinToTop && (
              <Badge variant="secondary" size="sm" className="gap-1">
                <Pin className="h-2.5 w-2.5" /> Pinned
              </Badge>
            )}
          </div>
          <DialogTitle className="text-xl">{a.title}</DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            <EmployeeAvatar name={a.author ?? "Unknown"} size="xs" /> {a.author} · {dt.date} {dt.time}
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap text-[14px] leading-relaxed text-foreground">
          {a.body}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" size="sm" className="gap-1">
            <Users className="h-3 w-3" /> {audienceLabel(a.audience)}
          </Badge>
          <Badge variant="secondary" size="sm" className="gap-1">
            <Eye className="h-3 w-3" /> {a.views} {a.views === 1 ? "view" : "views"}
          </Badge>
          <Badge variant="secondary" size="sm" className="gap-1">
            <Heart className="h-3 w-3" /> {a.reactions} {a.reactions === 1 ? "reaction" : "reactions"}
          </Badge>
        </div>
        <DialogFooter className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <ReactionBar announcement={a} />
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/*  Module                                                             */
/* ------------------------------------------------------------------ */

export function AnnouncementsModule() {
  const { items: announcements, isLoading } = useAnnouncements();
  const { analytics } = useAnnouncementAnalytics();
  const { recordView } = useAnnouncementEngagement();
  const canExport = useCan("announcements", "export");
  const canPost = useCan("announcements", "create");
  const canEdit = useCan("announcements", "edit");
  const canApprove = useCan("announcements", "approve");
  // Scheduled, drafts, archive and analytics are for people who run announcements; readers get the feed.
  const canManage = canPost || canEdit || canApprove;

  const [tab, setTab] = React.useState("feed");
  const [detail, setDetail] = React.useState<Announcement | null>(null);

  const feedItems = announcements.filter((a) => (a.status ?? "published") === "published");
  const scheduledItems = announcements.filter((a) => a.status === "scheduled");
  const draftItems = announcements.filter((a) => a.status === "draft");
  const archivedItems = announcements.filter((a) => a.status === "archived");

  const totals = analytics.totals;

  const openDetail = (a: Announcement) => {
    setDetail(a);
    recordView.mutate(a.id);
  };

  return (
    <ModuleScaffold>
      <PageHeader
        title="Announcements"
        description={"Company-wide news and updates"}
        icon={<Megaphone className="h-5 w-5" />}
        breadcrumbs={[{ label: "Work" }, { label: "Announcements" }]}
        actions={
          <React.Fragment>
            {canManage && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setTab("archived")}>
                <Archive className="h-4 w-4" /> Archive
              </Button>
            )}
            {canExport && (
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  if (announcements.length === 0) {
                    toast.error("Nothing to export yet");
                    return;
                  }
                  downloadCsv(announcements);
                  toast.success("Exported announcements to CSV");
                }}
              >
                <Download className="h-4 w-4" /> Export
              </Button>
            )}
            {canPost && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openActionById("create-announcement", { title: "Schedule announcement", submitLabel: "Schedule", initialValues: { status: "scheduled" } })}>
                <Calendar className="h-4 w-4" /> Schedule
              </Button>
            )}
            {canPost && (
              <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-announcement")}>
                <Plus className="h-4 w-4" /> New announcement
              </Button>
            )}
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live analytics */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Published"
          value={isLoading ? "—" : feedItems.length}
          icon={Megaphone}
          tone="primary"
        />
        {canManage && (
          <StatCard
            label="Scheduled"
            value={isLoading ? "—" : scheduledItems.length}
            icon={Calendar}
            tone="info"
            footer={
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-muted-foreground">{totals.drafts} drafts</span>
                <button className="font-medium text-primary hover:underline" onClick={() => setTab("drafts")}>
                  View →
                </button>
              </div>
            }
          />
        )}
        <StatCard
          label="Views Avg"
          value={isLoading ? "—" : totals.viewsAvg}
          icon={Eye}
          tone="success"
        />
        <StatCard
          label="Reactions"
          value={isLoading ? "—" : totals.totalReactions}
          icon={Heart}
          tone="destructive"
        />
      </div>

      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="feed" className="gap-1.5">
            <Megaphone className="h-4 w-4" /> Feed
          </TabsTrigger>
          {canManage && (
            <>
              <TabsTrigger value="scheduled" className="gap-1.5">
                <Calendar className="h-4 w-4" /> Scheduled
              </TabsTrigger>
              <TabsTrigger value="drafts" className="gap-1.5">
                <FileEdit className="h-4 w-4" /> Drafts
              </TabsTrigger>
              <TabsTrigger value="archived" className="gap-1.5">
                <Archive className="h-4 w-4" /> Archived
              </TabsTrigger>
              <TabsTrigger value="analytics" className="gap-1.5">
                <TrendingUp className="h-4 w-4" /> Analytics
              </TabsTrigger>
            </>
          )}
        </TabsList>

        <TabsContent value="feed">
          <FeedView items={feedItems} isLoading={isLoading} onOpen={openDetail} />
        </TabsContent>
        <TabsContent value="scheduled">
          <ScheduledView items={scheduledItems} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="drafts">
          <DraftsView items={draftItems} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="archived">
          <ArchivedView items={archivedItems} isLoading={isLoading} />
        </TabsContent>
        <TabsContent value="analytics">
          <AnalyticsView analytics={analytics} />
        </TabsContent>
      </Tabs>

      {/* Read the live row so views and reactions update while it's open. */}
      <AnnouncementDetailDialog
        announcement={detail ? (announcements.find((x) => x.id === detail.id) ?? detail) : null}
        open={!!detail}
        onOpenChange={(v) => !v && setDetail(null)}
      />
    </ModuleScaffold>
  );
}

/* ------------------------------------------------------------------ */
/*  Feed view                                                          */
/* ------------------------------------------------------------------ */

function FeedView({ items, isLoading, onOpen }: { items: Announcement[]; isLoading: boolean; onOpen: (a: Announcement) => void }) {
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
      <FeaturedCard announcement={featured} onOpen={onOpen} />
      {rest.map((a) => (
        <FeedCard key={a.id} announcement={a} onOpen={onOpen} />
      ))}
    </div>
  );
}

function FeaturedCard({ announcement: a, onOpen }: { announcement: Announcement; onOpen: (a: Announcement) => void }) {
  const cat = categoryMeta[catOf(a)];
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
            <Icon className="h-3.5 w-3.5" /> {CATEGORY_LABEL[catOf(a)]}
          </Badge>
        </div>
      </div>

      <CardHeader className="flex-row items-start gap-3 pt-4">
        <EmployeeAvatar name={a.author ?? "Unknown"} size="default" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-foreground">{a.author}</span>
            <span className="text-[12px] text-muted-foreground">· {dt.date} {dt.time}</span>
          </div>
        </div>
        <div onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="announcements" module="announcements"
            id={a.id}
            name={a.title}
            editActionId="create-announcement"
          />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <h3 className="text-xl font-semibold tracking-tight text-foreground">{a.title}</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{a.body}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge variant="outline" size="sm" className="gap-1">
            <Users className="h-3 w-3" /> {audienceLabel(a.audience)}
          </Badge>
          <Badge variant="secondary" size="sm" className="gap-1">
            <Eye className="h-3 w-3" /> {a.views} {a.views === 1 ? "view" : "views"}
          </Badge>
        </div>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
        <ReactionBar announcement={a} />
        <div className="flex items-center gap-2">
          <Button variant="subtle" size="sm" className="gap-1.5" onClick={() => onOpen(a)}>
            Read more <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}

function FeedCard({ announcement: a, onOpen }: { announcement: Announcement; onOpen: (a: Announcement) => void }) {
  const cat = categoryMeta[catOf(a)];
  const Icon = cat.icon;
  const dt = fmtDateTime(a.publishDate);
  const body = a.body ?? "";
  return (
    <Card interactive>
      <CardHeader className="flex-row items-start gap-3">
        <EmployeeAvatar name={a.author ?? "Unknown"} size="default" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-foreground">{a.author}</span>
            <span className="text-[12px] text-muted-foreground">· {dt.date} {dt.time}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <Badge variant={cat.variant} size="sm" className="gap-1">
              <Icon className="h-3 w-3" /> {CATEGORY_LABEL[catOf(a)]}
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
            entity="announcements" module="announcements"
            id={a.id}
            name={a.title}
            editActionId="create-announcement"
          />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <h3 className="text-[16px] font-semibold tracking-tight text-foreground">{a.title}</h3>
        <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
          {body.length > 220 ? body.slice(0, 220) + "…" : body}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge variant="outline" size="sm" className="gap-1">
            <Users className="h-3 w-3" /> {audienceLabel(a.audience)}
          </Badge>
          <Badge variant="secondary" size="sm" className="gap-1">
            <Eye className="h-3 w-3" /> {a.views} {a.views === 1 ? "view" : "views"}
          </Badge>
        </div>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
        <ReactionBar announcement={a} size="sm" />
        <Button variant="ghost" size="sm" className="gap-1.5 text-[13px]" onClick={() => onOpen(a)}>
          Read more <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </CardFooter>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Scheduled view                                                     */
/* ------------------------------------------------------------------ */

/** Whether the signed-in user may change a post that isn't live yet: any with the edit right, otherwise their own. */
function useCanChangePost(): (a: Announcement) => boolean {
  const canEdit = useCan("announcements", "edit");
  const userId = useAuthStore((s) => s.user?.id);
  return (a) => canEdit || (!!userId && a.authorId === userId);
}

function ScheduledView({ items, isLoading }: { items: Announcement[]; isLoading: boolean }) {
  const canApprove = useCan("announcements", "approve");
  const canPost = useCan("announcements", "create");
  const canEdit = useCan("announcements", "edit");
  const canChange = useCanChangePost();
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle>Scheduled</CardTitle>
          <CardDescription>Announcements queued to publish automatically</CardDescription>
        </div>
        {canPost && (
          <Button variant="subtle" size="sm" className="gap-1.5" onClick={() => openActionById("create-announcement", { title: "Schedule announcement", submitLabel: "Schedule", initialValues: { status: "scheduled" } })}>
            <Plus className="h-3.5 w-3.5" /> Schedule new
          </Button>
        )}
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
            primaryLabel={canPost ? "Schedule new" : undefined}
            primaryAction={canPost ? () => openActionById("create-announcement") : undefined}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((a) => {
              const cat = categoryMeta[catOf(a)];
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
                        <Icon className="h-3 w-3" /> {CATEGORY_LABEL[catOf(a)]}
                      </Badge>
                      <Badge variant="info" size="sm" dot>Scheduled</Badge>
                    </div>
                    <p className="mt-1 truncate text-[13px] font-medium text-foreground">{a.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      <Users className="mr-1 inline h-3 w-3" />
                      {audienceLabel(a.audience)} · by {a.author}
                    </p>
                  </div>
                  {/* Actions */}
                  <div className="flex items-center gap-2 sm:shrink-0">
                    {/* People with the edit right have Edit in the row menu. */}
                    {!canEdit && canChange(a) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 text-[13px]"
                        onClick={() => openEditSheet("create-announcement", a.id, "announcements", { title: "Edit scheduled announcement", submitLabel: "Save" })}
                      >
                        <FileEdit className="h-3.5 w-3.5" /> Edit
                      </Button>
                    )}
                    {(canApprove || canChange(a)) && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-[13px]"
                        onClick={async () => {
                          await performStatusChange("announcements", a.id, "published");
                          toast.success("Published");
                        }}
                      >
                        <Send className="h-3.5 w-3.5" /> Publish now
                      </Button>
                    )}
                    <div onClick={(e) => e.stopPropagation()}>
                      <EntityRowActions
                        entity="announcements" module="announcements"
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
  const canApprove = useCan("announcements", "approve");
  const canPost = useCan("announcements", "create");
  const canChange = useCanChangePost();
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
          primaryLabel={canPost ? "New announcement" : undefined}
          primaryAction={() => openActionById("create-announcement")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((d) => {
            const cat = categoryMeta[catOf(d)];
            const Icon = cat.icon;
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
                      entity="announcements" module="announcements"
                      id={d.id}
                      name={d.title || "Untitled draft"}
                      editActionId="create-announcement"
                      approveStatus="published"
                      approveCopy={{ label: "Publish", done: "published" }}
                    />
                  </div>
                </CardHeader>
                <CardContent className="flex-1 pt-0">
                  <p className="line-clamp-2 text-[13px] text-muted-foreground">{d.body || "No message yet"}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <EmployeeAvatar name={d.author ?? "Unknown"} size="xs" />
                    <span className="text-[12px] text-muted-foreground">{d.author}</span>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Badge variant="outline" size="sm" className="gap-1">
                      <Icon className="h-3 w-3" /> {CATEGORY_LABEL[catOf(d)]}
                    </Badge>
                    <Badge variant="outline" size="sm" className="gap-1">
                      <Users className="h-3 w-3" /> {audienceLabel(d.audience)}
                    </Badge>
                  </div>
                </CardContent>
                {(canApprove || canChange(d)) && <CardFooter className="justify-between border-t border-border/60 pt-4">
                  {canChange(d) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 text-[13px]"
                      onClick={() => openEditSheet("create-announcement", d.id, "announcements", { title: "Edit draft", submitLabel: "Save" })}
                    >
                      <FileEdit className="h-3.5 w-3.5" /> Continue
                    </Button>
                  )}
                  {(canApprove || canChange(d)) && (
                    <Button
                      variant="subtle"
                      size="sm"
                      className="gap-1.5"
                      onClick={async () => {
                        await performStatusChange("announcements", d.id, "published");
                        toast.success("Published");
                      }}
                    >
                      <Send className="h-3.5 w-3.5" /> Publish
                    </Button>
                  )}
                </CardFooter>}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Archived view                                                      */
/* ------------------------------------------------------------------ */

function ArchivedView({ items, isLoading }: { items: Announcement[]; isLoading: boolean }) {
  const canApprove = useCan("announcements", "approve");
  return (
    <Card>
      <CardHeader>
        <CardTitle>Archived</CardTitle>
        <CardDescription>Announcements removed from the feed — restore to publish again</CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState icon={Archive} title="Nothing archived" description="Archived announcements will appear here." />
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((a) => {
              const cat = categoryMeta[catOf(a)];
              const Icon = cat.icon;
              return (
                <div
                  key={a.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-muted/20 p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={cat.variant} size="sm" className="gap-1">
                        <Icon className="h-3 w-3" /> {CATEGORY_LABEL[catOf(a)]}
                      </Badge>
                      <Badge variant="secondary" size="sm">Archived</Badge>
                    </div>
                    <p className="mt-1 truncate text-[13px] font-medium text-foreground">{a.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">by {a.author} · {fmtDate(a.publishDate)}</p>
                  </div>
                  <div className="flex items-center gap-2 sm:shrink-0">
                    {canApprove && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 text-[13px]"
                        onClick={async () => {
                          await performStatusChange("announcements", a.id, "published");
                          toast.success("Restored & published");
                        }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Restore
                      </Button>
                    )}
                    <div onClick={(e) => e.stopPropagation()}>
                      <EntityRowActions entity="announcements" module="announcements" id={a.id} name={a.title} editActionId="create-announcement" />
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
/*  Analytics view                                                     */
/* ------------------------------------------------------------------ */

function AnalyticsView({ analytics }: { analytics: AnnouncementAnalytics }) {
  const { viewsTrend, reachByDept, reactionBreakdown, totals } = analytics;

  const reactionData = reactionBreakdown.map((r, i) => ({ ...r, fill: CHART_COLORS[i % CHART_COLORS.length] }));
  const reachData = reachByDept.map((r, i) => ({ ...r, fill: CHART_COLORS[i % CHART_COLORS.length] }));
  const totalTrendViews = viewsTrend.reduce((s, d) => s + d.v, 0);
  const avgPerDay = viewsTrend.length ? Math.round(totalTrendViews / viewsTrend.length) : 0;
  const peakDay = viewsTrend.reduce((m, d) => Math.max(m, d.v), 0);
  const reachTotal = reachByDept.reduce((s, d) => s + d.value, 0);
  const hasEngagement = totals.totalViews > 0 || totals.totalReactions > 0;

  if (!hasEngagement) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No engagement data yet"
        description="Once employees view and react to published announcements, views-over-time, reach by department, and reaction analytics appear here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Views over time */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between">
            <div>
              <CardTitle>Views over time</CardTitle>
              <CardDescription>Unique announcement views · last 8 days</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={viewsTrend} margin={{ left: -16, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                  <Area
                    type="monotone"
                    dataKey="v"
                    name="Views"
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
                <p className="mt-0.5 text-xl font-semibold tabular-nums">{totalTrendViews.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-[13px] text-muted-foreground">Avg / day</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums">{avgPerDay.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-[13px] text-muted-foreground">Peak day</p>
                <p className="mt-0.5 text-xl font-semibold tabular-nums text-success">{peakDay.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Reaction breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Reaction breakdown</CardTitle>
            <CardDescription>{totals.totalReactions} reactions total</CardDescription>
          </CardHeader>
          <CardContent>
            {reactionData.length === 0 ? (
              <div className="flex h-[180px] items-center justify-center text-[13px] text-muted-foreground">
                No reactions yet
              </div>
            ) : (
              <>
                <div className="relative h-[180px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={reactionData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="58%"
                        outerRadius="100%"
                        paddingAngle={2}
                        stroke="var(--card)"
                        strokeWidth={2}
                      >
                        {reactionData.map((d, i) => (
                          <Cell key={i} fill={d.fill} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-2xl font-semibold tabular-nums">{totals.totalReactions}</span>
                    <span className="text-[11px] text-muted-foreground">reactions</span>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-1.5">
                  {reactionData.map((d) => (
                    <div key={d.name} className="flex items-center justify-between text-[12px]">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} />
                        {d.name}
                      </span>
                      <span className="font-medium tabular-nums">{d.value}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Reach by department */}
      <Card>
        <CardHeader>
          <CardTitle>Reach by department</CardTitle>
          <CardDescription>Unique viewers per department</CardDescription>
        </CardHeader>
        <CardContent>
          {reachData.length === 0 ? (
            <div className="flex h-[200px] items-center justify-center text-[13px] text-muted-foreground">
              No department reach data yet
            </div>
          ) : (
            <>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reachData} margin={{ left: -16, right: 8, top: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} allowDecimals={false} />
                    <Tooltip
                      cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                      contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }}
                    />
                    <Bar dataKey="value" name="Viewers" radius={[6, 6, 0, 0]} maxBarSize={56}>
                      {reachData.map((d, i) => (
                        <Cell key={i} fill={d.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-3 lg:grid-cols-6">
                {reachData.map((d) => {
                  const pct = reachTotal > 0 ? Math.round((d.value / reachTotal) * 100) : 0;
                  return (
                    <div key={d.name} className="rounded-lg border border-border bg-muted/30 p-3">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} />
                        <span className="truncate text-[12px] font-medium text-foreground">{d.name}</span>
                      </div>
                      <p className="mt-1.5 text-lg font-semibold tabular-nums">{d.value}</p>
                      <p className="text-[11px] text-muted-foreground">{pct}% of reach</p>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
