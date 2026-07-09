"use client";

import * as React from "react";
import { useUiStore } from "@/lib/stores/ui-store";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  X,
  Bell,
  CheckCheck,
  CalendarDays,
  Wallet,
  Users,
  AlertTriangle,
  Award,
  type LucideIcon,
} from "lucide-react";

type Notif = {
  id: string;
  icon: LucideIcon;
  tone: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  category: "all" | "mentions" | "approvals" | "system";
};

const NOTIFS: Notif[] = [
  {
    id: "1",
    icon: CalendarDays,
    tone: "bg-warning/15 text-[oklch(0.42_0.08_75)]",
    title: "Leave approval needed",
    body: "Sarah Chen requested 2 days annual leave (Apr 18–19).",
    time: "5 min ago",
    unread: true,
    category: "approvals",
  },
  {
    id: "2",
    icon: Wallet,
    tone: "bg-primary/10 text-primary",
    title: "Payroll run scheduled",
    body: "April payroll will process on Apr 28. Review changes by Apr 26.",
    time: "1 hour ago",
    unread: true,
    category: "system",
  },
  {
    id: "3",
    icon: Users,
    tone: "bg-success/10 text-success",
    title: "New hire onboarding",
    body: "Marcus Reid completes onboarding today. Assign assets.",
    time: "3 hours ago",
    unread: true,
    category: "system",
  },
  {
    id: "4",
    icon: AlertTriangle,
    tone: "bg-destructive/10 text-destructive",
    title: "Compliance document expiring",
    body: "3 employee work permits expire within 30 days.",
    time: "Yesterday",
    unread: false,
    category: "system",
  },
  {
    id: "5",
    icon: Award,
    tone: "bg-accent text-accent-foreground",
    title: "Kudos received",
    body: "Priya Patel gave you kudos for the Q1 review process.",
    time: "Yesterday",
    unread: false,
    category: "mentions",
  },
  {
    id: "6",
    icon: Users,
    tone: "bg-info/10 text-info",
    title: "You were mentioned",
    body: "Diego mentioned you in the Engineering channel.",
    time: "2 days ago",
    unread: false,
    category: "mentions",
  },
];

export function NotificationsPanel() {
  const { notifOpen, setNotifOpen } = useUiStore();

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
          "fixed right-0 top-0 z-[95] flex h-full w-full max-w-[400px] flex-col border-l border-border bg-card shadow-premium-lg transition-transform duration-300 ease-out",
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
              <p className="text-[11px] text-muted-foreground">3 unread</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="gap-1.5 text-[13px]">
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
          {(["all", "mentions", "approvals", "system"] as const).map((cat) => (
            <TabsContent key={cat} value={cat} className="mt-0 flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                <div className="flex flex-col">
                  {NOTIFS.filter((n) => cat === "all" || n.category === cat).map((n) => (
                    <button
                      key={n.id}
                      className="group flex gap-3 border-b border-border/60 p-4 text-left transition-colors hover:bg-muted/40"
                    >
                      <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", n.tone)}>
                        <n.icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-[13px] font-semibold text-foreground">
                            {n.title}
                          </p>
                          {n.unread && (
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                          )}
                        </div>
                        <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
                          {n.body}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground/80">{n.time}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>
          ))}
        </Tabs>

        <div className="shrink-0 border-t border-border p-3">
          <Button variant="outline" size="sm" className="w-full">
            View all notifications
          </Button>
        </div>
      </aside>
    </>
  );
}
