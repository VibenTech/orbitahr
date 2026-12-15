"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useUiStore } from "@/lib/stores/ui-store";
import { SIDE_PANEL_RIGHT } from "@/lib/side-panel";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  X, Bell, CheckCheck, CalendarDays, Wallet, Users, AtSign, Server,
  Award, Wrench, Briefcase, ClipboardList, GraduationCap, HeartPulse,
  Megaphone, type LucideIcon,
} from "lucide-react";
import {
  useNotificationsList, useMarkNotificationRead, useMarkAllRead,
  type AppNotification,
} from "@/hooks/use-notifications-data";

const CATEGORY_META: Record<string, { icon: LucideIcon; tone: string }> = {
  attendance: { icon: CalendarDays, tone: "bg-info/10 text-info" },
  leave: { icon: CalendarDays, tone: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning" },
  payroll: { icon: Wallet, tone: "bg-success/10 text-success" },
  interview: { icon: Briefcase, tone: "bg-primary/10 text-primary" },
  task: { icon: ClipboardList, tone: "bg-primary/10 text-primary" },
  project: { icon: ClipboardList, tone: "bg-primary/10 text-primary" },
  asset: { icon: Wrench, tone: "bg-secondary text-foreground" },
  disciplinary: { icon: Server, tone: "bg-destructive/10 text-destructive" },
  offboarding: { icon: Users, tone: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning" },
  onboarding: { icon: GraduationCap, tone: "bg-success/10 text-success" },
  recognition: { icon: Award, tone: "bg-accent text-accent-foreground" },
  communication: { icon: AtSign, tone: "bg-primary/10 text-primary" },
  announcement: { icon: Megaphone, tone: "bg-info/10 text-info" },
  performance: { icon: HeartPulse, tone: "bg-accent text-accent-foreground" },
  system: { icon: Server, tone: "bg-info/10 text-info" },
  general: { icon: Bell, tone: "bg-secondary text-foreground" },
};
const meta = (c: string) => CATEGORY_META[c] ?? CATEGORY_META.general;

const TAB_MATCH: Record<string, (n: AppNotification) => boolean> = {
  all: () => true,
  mentions: (n) => n.category === "communication",
  approvals: (n) => ["leave", "payroll", "expense", "approval", "attendance"].includes(n.category),
  system: (n) => ["system", "announcement", "asset", "disciplinary", "onboarding", "offboarding", "performance", "general", "project", "task", "interview", "recognition"].includes(n.category),
};

function relativeTime(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hour${hrs > 1 ? "s" : ""} ago`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return "Yesterday";
    return `${days} days ago`;
  } catch { return ""; }
}

export function NotificationsPanel() {
  const { notifOpen, setNotifOpen } = useUiStore();
  const router = useRouter();
  const { data: list } = useNotificationsList();
  const { mutate: markRead } = useMarkNotificationRead();
  const { mutate: markAllRead } = useMarkAllRead();

  const items = (list?.items ?? []).filter((n) => !n.archivedAt);
  const unread = list?.unreadCount ?? items.filter((n) => !n.isRead).length;

  const handleClick = (n: AppNotification) => {
    if (!n.isRead) markRead(n.id);
    if (n.actionUrl) { router.push(n.actionUrl); setNotifOpen(false); }
  };

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-[90] bg-black/30 backdrop-blur-[2px] transition-opacity duration-200",
          notifOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={() => setNotifOpen(false)}
      />
      <aside
        className={cn(
          `fixed right-0 top-0 z-[95] flex h-full w-full max-w-[400px] flex-col ${SIDE_PANEL_RIGHT} transition-transform duration-300 ease-out`,
          notifOpen ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Bell className="h-4.5 w-4.5" />
            </div>
            <div>
              <p className="text-sm font-semibold">Notifications</p>
              <p className="text-[11px] text-muted-foreground">{unread} unread</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="gap-1.5 text-[13px]" disabled={unread === 0} onClick={() => markAllRead()}>
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
            <Button variant="ghost" size="icon-sm" onClick={() => setNotifOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <Tabs defaultValue="all" className="flex flex-1 flex-col overflow-hidden">
          <div className="border-b border-border px-3 py-2">
            <TabsList className="w-full">
              <TabsTrigger value="all" className="flex-1">All</TabsTrigger>
              <TabsTrigger value="mentions" className="flex-1">Mentions</TabsTrigger>
              <TabsTrigger value="approvals" className="flex-1">Approvals</TabsTrigger>
              <TabsTrigger value="system" className="flex-1">System</TabsTrigger>
            </TabsList>
          </div>
          {(["all", "mentions", "approvals", "system"] as const).map((cat) => {
            const tabItems = items.filter(TAB_MATCH[cat]);
            return (
              <TabsContent key={cat} value={cat} className="mt-0 flex-1 overflow-hidden">
                <ScrollArea className="h-full">
                  <div className="flex flex-col">
                    {tabItems.length === 0 && (
                      <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
                        <Bell className="h-8 w-8 text-muted-foreground/40" />
                        <p className="text-[13px] text-muted-foreground">No notifications</p>
                      </div>
                    )}
                    {tabItems.map((n) => {
                      const m = meta(n.category);
                      const Icon = m.icon;
                      return (
                        <button
                          key={n.id}
                          onClick={() => handleClick(n)}
                          className={cn("group flex gap-3 border-b border-border/60 p-4 text-left transition-colors hover:bg-muted/40", !n.isRead && "bg-primary/[0.03]")}
                        >
                          <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", m.tone)}>
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-[13px] font-semibold text-foreground">{n.title}</p>
                              {!n.isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">{n.message}</p>
                            <p className="mt-1 text-[11px] text-muted-foreground/80">{relativeTime(n.createdAt)}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </ScrollArea>
              </TabsContent>
            );
          })}
        </Tabs>

        <div className="shrink-0 border-t border-border p-3">
          <Button variant="outline" size="sm" className="w-full" onClick={() => { router.push("/notifications"); setNotifOpen(false); }}>
            View all notifications
          </Button>
        </div>
      </aside>
    </>
  );
}
