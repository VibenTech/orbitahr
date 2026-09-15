"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Bell, CheckCheck, Mail, AtSign, CheckCircle2, Server, Archive,
  CalendarDays, Wallet, Users, FileText, Award, MessageSquare, Inbox,
  Wrench, Briefcase, GraduationCap, HeartPulse, Megaphone, ClipboardList,
  Trash2, ArchiveRestore, type LucideIcon,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { RowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import {
  useNotificationsList, useNotificationStats,
  useMarkNotificationRead, useMarkAllRead, useArchiveNotification,
  useArchiveAllRead, useDeleteNotification,
  type AppNotification,
} from "@/hooks/use-notifications-data";
import { useCan } from "@/hooks/use-permission";
import { isPushSupported, hasActivePushSubscription, subscribeToPush, unsubscribeFromPush } from "@/lib/push";

/* ----------------------------------------------------------------------------
 * Display helpers
 * -------------------------------------------------------------------------- */

const CATEGORY_META: Record<string, { icon: LucideIcon; tone: string; label: string }> = {
  attendance: { icon: CalendarDays, tone: "bg-info/10 text-info", label: "Attendance" },
  leave: { icon: CalendarDays, tone: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning", label: "Leave" },
  payroll: { icon: Wallet, tone: "bg-success/10 text-success", label: "Payroll" },
  interview: { icon: Briefcase, tone: "bg-primary/10 text-primary", label: "Interview" },
  task: { icon: ClipboardList, tone: "bg-primary/10 text-primary", label: "Task" },
  project: { icon: ClipboardList, tone: "bg-primary/10 text-primary", label: "Project" },
  asset: { icon: Wrench, tone: "bg-secondary text-foreground", label: "Asset" },
  disciplinary: { icon: Server, tone: "bg-destructive/10 text-destructive", label: "Disciplinary" },
  offboarding: { icon: Users, tone: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning", label: "Offboarding" },
  onboarding: { icon: GraduationCap, tone: "bg-success/10 text-success", label: "Onboarding" },
  recognition: { icon: Award, tone: "bg-accent text-accent-foreground", label: "Recognition" },
  communication: { icon: AtSign, tone: "bg-primary/10 text-primary", label: "Mention" },
  announcement: { icon: Megaphone, tone: "bg-info/10 text-info", label: "Announcement" },
  performance: { icon: HeartPulse, tone: "bg-accent text-accent-foreground", label: "Performance" },
  system: { icon: Server, tone: "bg-info/10 text-info", label: "System" },
  general: { icon: Bell, tone: "bg-secondary text-foreground", label: "General" },
};

const meta = (category: string) => CATEGORY_META[category] ?? CATEGORY_META.general;

const TYPE_DOT: Record<string, string> = {
  info: "bg-primary", success: "bg-success", warning: "bg-warning", error: "bg-destructive",
};

const GROUP_MATCH: Record<string, (c: string) => boolean> = {
  mentions: (c) => c === "communication",
  approvals: (c) => ["leave", "payroll", "expense", "approval", "attendance"].includes(c),
  system: (c) => ["system", "announcement", "asset", "disciplinary", "onboarding", "offboarding", "performance", "general", "project", "task"].includes(c),
};

function relativeTime(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return "Yesterday";
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch { return ""; }
}

function dateGroup(iso: string): "Today" | "Yesterday" | "Earlier" {
  const d = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startYesterday = new Date(startToday); startYesterday.setDate(startYesterday.getDate() - 1);
  if (d >= startToday) return "Today";
  if (d >= startYesterday) return "Yesterday";
  return "Earlier";
}

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function NotificationsModule() {
  const { data: list, isLoading } = useNotificationsList();
  const { data: stats } = useNotificationStats();
  const { mutate: markAllRead } = useMarkAllRead();
  const { mutate: archiveAllRead } = useArchiveAllRead();

  const items = list?.items ?? [];
  const active = items.filter((n) => !n.archivedAt);
  const archived = items.filter((n) => !!n.archivedAt);

  return (
    <ModuleScaffold>
      <PageHeader
        title="Notifications"
        description="System alerts and preferences"
        icon={<Bell className="h-5 w-5" />}
        breadcrumbs={[{ label: "System" }, { label: "Notifications" }]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1.5"
              onClick={() => markAllRead(undefined, { onSuccess: () => toast.success("All notifications marked as read") })}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5"
              onClick={() => archiveAllRead(undefined, { onSuccess: () => toast.success("Read notifications archived") })}>
              <Archive className="h-4 w-4" /> Archive read
            </Button>
          </>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Unread" value={stats?.unread ?? 0} icon={Mail} tone="primary" />
        <StatCard label="Today" value={stats?.today ?? 0} icon={Bell} tone="info" />
        <StatCard label="This Week" value={stats?.week ?? 0} icon={Inbox} tone="success" />
        <StatCard label="Archived" value={stats?.archived ?? 0} icon={Archive} tone="warning" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        {/* Main column */}
        <Tabs defaultValue="inbox" className="min-w-0">
          <TabsList scrollable>
            <TabsTrigger value="inbox"><Inbox className="h-3.5 w-3.5" /> Inbox</TabsTrigger>
            <TabsTrigger value="mentions"><AtSign className="h-3.5 w-3.5" /> Mentions</TabsTrigger>
            <TabsTrigger value="approvals"><CheckCircle2 className="h-3.5 w-3.5" /> Approvals</TabsTrigger>
            <TabsTrigger value="system"><Server className="h-3.5 w-3.5" /> System</TabsTrigger>
            <TabsTrigger value="archived"><Archive className="h-3.5 w-3.5" /> Archived</TabsTrigger>
          </TabsList>

          <TabsContent value="inbox" className="space-y-4">
            <NotifList items={active} isLoading={isLoading} />
          </TabsContent>
          <TabsContent value="mentions" className="space-y-4">
            <NotifList items={active.filter((n) => GROUP_MATCH.mentions(n.category))} isLoading={isLoading} emptyTitle="No mentions" emptyDescription="When someone @mentions you it will show here." />
          </TabsContent>
          <TabsContent value="approvals" className="space-y-4">
            <NotifList items={active.filter((n) => GROUP_MATCH.approvals(n.category))} isLoading={isLoading} emptyTitle="No approvals" emptyDescription="Leave, expense and payroll alerts will show here." />
          </TabsContent>
          <TabsContent value="system" className="space-y-4">
            <NotifList items={active.filter((n) => GROUP_MATCH.system(n.category))} isLoading={isLoading} emptyTitle="No system alerts" emptyDescription="System and operational alerts will show here." />
          </TabsContent>
          <TabsContent value="archived" className="space-y-4">
            <NotifList items={archived} isLoading={isLoading} archivedView emptyTitle="No archived notifications" emptyDescription="Archived items will appear here." />
          </TabsContent>
        </Tabs>

        {/* Right rail — preferences */}
        <div className="xl:sticky xl:top-6 xl:self-start">
          <PreferencesCard />
        </div>
      </div>
    </ModuleScaffold>
  );
}

/* ----------------------------------------------------------------------------
 * Notification list
 * -------------------------------------------------------------------------- */

function NotifList({
  items, isLoading, archivedView, emptyTitle, emptyDescription,
}: {
  items: AppNotification[];
  isLoading?: boolean;
  archivedView?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const router = useRouter();
  const { mutate: markRead } = useMarkNotificationRead();
  const { mutate: archive } = useArchiveNotification();
  const { mutate: del } = useDeleteNotification();
  const canDelete = useCan("notifications", "delete");

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <Card className="border-dashed bg-muted/30">
        <CardContent className="flex flex-col items-center justify-center gap-3 p-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <Bell className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">{emptyTitle ?? "You're all caught up"}</p>
            <p className="mt-1 text-[13px] text-muted-foreground">{emptyDescription ?? "New notifications will appear here."}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const handleClick = (n: AppNotification) => {
    if (!n.isRead) markRead(n.id);
    if (n.actionUrl) router.push(n.actionUrl);
  };

  const groups: ("Today" | "Yesterday" | "Earlier")[] = ["Today", "Yesterday", "Earlier"];
  return (
    <>
      {groups.map((g) => {
        const groupItems = items.filter((n) => dateGroup(n.createdAt) === g);
        if (groupItems.length === 0) return null;
        return (
          <div key={g} className="space-y-2">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{g}</p>
            <Card>
              <CardContent className="p-0">
                <ul className="divide-y divide-border">
                  {groupItems.map((n) => {
                    const m = meta(n.category);
                    const Icon = m.icon;
                    return (
                      <li key={n.id} className={cn("flex items-start gap-3 p-4 transition-colors hover:bg-muted/40", !n.isRead && "bg-primary/[0.03]")}>
                        <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", m.tone)}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <button className="min-w-0 flex-1 text-left" onClick={() => handleClick(n)}>
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[13px] font-medium text-foreground">{n.title}</p>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-[11px] tabular-nums text-muted-foreground">{relativeTime(n.createdAt)}</span>
                              {!n.isRead && <span className={cn("h-2 w-2 rounded-full", TYPE_DOT[n.type] ?? "bg-primary")} />}
                            </div>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">{n.message}</p>
                          <div className="mt-1.5">
                            <Badge variant="secondary" size="sm">{m.label}</Badge>
                          </div>
                        </button>
                        <RowActions
                          triggerClassName="shrink-0"
                          items={archivedView ? [
                            { label: "Unarchive", icon: ArchiveRestore, onClick: () => archive({ id: n.id, undo: true }, { onSuccess: () => toast.success("Unarchived") }) },
                            ...(canDelete ? [{ label: "Delete", icon: Trash2, tone: "destructive" as const, onClick: () => del(n.id, { onSuccess: () => toast.success("Deleted") }) }] : []),
                          ] : [
                            ...(!n.isRead ? [{ label: "Mark as read", icon: CheckCheck, onClick: () => markRead(n.id, { onSuccess: () => toast.success("Marked as read") }) }] : []),
                            { label: "Archive", icon: Archive, onClick: () => archive({ id: n.id }, { onSuccess: () => toast.success("Archived") }) },
                            ...(canDelete ? [{ label: "Delete", icon: Trash2, tone: "destructive" as const, onClick: () => del(n.id, { onSuccess: () => toast.success("Deleted") }) }] : []),
                          ]}
                        />
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          </div>
        );
      })}
    </>
  );
}

/* ----------------------------------------------------------------------------
 * Preferences (push is real; category toggles persist to localStorage)
 * -------------------------------------------------------------------------- */

function PreferencesCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-[15px]">Preferences</CardTitle>
        <CardDescription>Control how and when you receive alerts</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 pt-0">
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Delivery channels</p>
          <div className="space-y-1">
            <PushToggle />
            <PrefToggle label="In-app" description="Show notifications in the bell dropdown" defaultOn storageKey="channel-inapp" />
            <PrefToggle label="Email digest" description="Daily summary at 9:00 local time" defaultOn storageKey="channel-email" />
          </div>
        </div>
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Categories</p>
          <div className="space-y-1">
            <PrefToggle label="Approvals" description="Leave, expense, and document approvals" defaultOn storageKey="cat-approvals" />
            <PrefToggle label="Mentions" description="When someone @mentions you" defaultOn storageKey="cat-mentions" />
            <PrefToggle label="Payroll" description="Pay runs, corrections, and tax updates" defaultOn storageKey="cat-payroll" />
            <PrefToggle label="Calendar" description="Meetings and reminders" defaultOn={false} storageKey="cat-calendar" />
            <PrefToggle label="System" description="Maintenance and security alerts" defaultOn storageKey="cat-system" />
            <PrefToggle label="Recognition" description="Kudos and achievements" defaultOn={false} storageKey="cat-recognition" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/** Real browser push toggle backed by the PushManager + server subscription. */
function PushToggle() {
  const supported = isPushSupported();
  const [on, setOn] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (supported) hasActivePushSubscription().then(setOn).catch(() => setOn(false));
  }, [supported]);

  const handleToggle = async (checked: boolean) => {
    setBusy(true);
    try {
      if (checked) {
        await subscribeToPush();
        setOn(true);
        toast.success("Browser push notifications enabled");
      } else {
        await unsubscribeFromPush();
        setOn(false);
        toast.success("Browser push notifications disabled");
      }
    } catch (e) {
      setOn(false);
      toast.error(e instanceof Error ? e.message : "Failed to update push notifications");
    } finally {
      setBusy(false);
    }
  };

  return (
    <label className={cn("flex items-center justify-between gap-3 rounded-lg p-2 transition-colors hover:bg-muted/40", !supported ? "opacity-60" : "cursor-pointer")}>
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-foreground">Browser push</p>
        <p className="text-[11px] text-muted-foreground">
          {supported ? "Real-time push to this browser" : "Not supported in this browser"}
        </p>
      </div>
      <Switch checked={on} onCheckedChange={handleToggle} disabled={!supported || busy} aria-label="Browser push" />
    </label>
  );
}

function PrefToggle({ label, description, defaultOn, storageKey }: { label: string; description: string; defaultOn: boolean; storageKey: string }) {
  const key = `orbitahr-notif-${storageKey}`;
  const [on, setOn] = React.useState(() => {
    if (typeof window === "undefined") return defaultOn;
    const stored = localStorage.getItem(key);
    return stored !== null ? stored === "true" : defaultOn;
  });

  const handleToggle = (checked: boolean) => {
    setOn(checked);
    if (typeof window !== "undefined") localStorage.setItem(key, String(checked));
    toast.success(`${label} ${checked ? "enabled" : "disabled"}`);
  };

  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg p-2 transition-colors hover:bg-muted/40">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-foreground">{label}</p>
        <p className="text-[11px] text-muted-foreground">{description}</p>
      </div>
      <Switch checked={on} onCheckedChange={handleToggle} aria-label={label} />
    </label>
  );
}
