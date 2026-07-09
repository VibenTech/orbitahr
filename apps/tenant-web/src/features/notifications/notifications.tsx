"use client";

import * as React from "react";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Bell,
  CheckCheck,
  Settings2,
  Mail,
  AtSign,
  CheckCircle2,
  Server,
  Archive,
  CalendarDays,
  Wallet,
  Users,
  FileText,
  Award,
  AlertTriangle,
  MessageSquare,
  Inbox,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { RowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";

/* ----------------------------------------------------------------------------
 * Types & data
 * -------------------------------------------------------------------------- */

type Category = "Mention" | "Approval" | "System" | "Calendar" | "Payroll" | "Team" | "Document" | "Recognition";

type Notif = {
  id: string;
  category: Category;
  title: string;
  body: string;
  time: string; // "5m ago"
  group: "Today" | "Yesterday" | "Earlier";
  unread: boolean;
  actor?: string;
};

const NOTIFS: Notif[] = [
  // Today
  { id: "n1", category: "Approval", title: "Leave approval needed", body: "Sarah Chen requested 2 days annual leave (Apr 18–19).", time: "5m ago", group: "Today", unread: true, actor: "Sarah Chen" },
  { id: "n2", category: "Mention", title: "You were mentioned in #engineering", body: "Diego Torres tagged you: '@alex can you review the deployment plan?'", time: "22m ago", group: "Today", unread: true, actor: "Diego Torres" },
  { id: "n3", category: "Payroll", title: "April payroll run scheduled", body: "Payroll for 248 employees will be processed on Apr 28. Review the preview.", time: "1h ago", group: "Today", unread: true },
  { id: "n4", category: "Document", title: "New document shared with you", body: "Priya Patel shared 'Q2 Hiring Plan v2.docx' with edit access.", time: "2h ago", group: "Today", unread: true, actor: "Priya Patel" },
  { id: "n5", category: "Recognition", title: "You received kudos", body: "Marcus Reid gave you kudos for helping with the onboarding flow.", time: "3h ago", group: "Today", unread: true, actor: "Marcus Reid" },
  { id: "n6", category: "System", title: "Scheduled maintenance tonight", body: "OrbitaHR will be in read-only mode from 02:00–02:30 UTC for routine maintenance.", time: "4h ago", group: "Today", unread: false },
  { id: "n7", category: "Calendar", title: "Upcoming 1:1 reminder", body: "1:1 with Marcus Reid starts in 30 minutes.", time: "30m ago", group: "Today", unread: false },
  { id: "n8", category: "Team", title: "New team member joined", body: "Lena Park joined the Design team. Say hello in #welcome.", time: "5h ago", group: "Today", unread: false, actor: "Lena Park" },
  // Yesterday
  { id: "n9", category: "Approval", title: "Expense approved", body: "Your expense report ($1,240 — Conference) was approved by Jordan Ellis.", time: "Yesterday", group: "Yesterday", unread: false, actor: "Jordan Ellis" },
  { id: "n10", category: "Document", title: "Signature requested", body: "Felipe Costa requested your signature on 'Vendor MSA — Acme Co.pdf'.", time: "Yesterday", group: "Yesterday", unread: false, actor: "Felipe Costa" },
  { id: "n11", category: "Mention", title: "You were mentioned in #people-ops", body: "Noah Bennett: '@alex updated handbook is ready for review.'", time: "Yesterday", group: "Yesterday", unread: false, actor: "Noah Bennett" },
  // Earlier
  { id: "n12", category: "System", title: "Security alert resolved", body: "Failed login attempts from 203.0.113.42 were blocked. Account is secure.", time: "2 days ago", group: "Earlier", unread: false },
];

const CATEGORY_META: Record<Category, { icon: typeof Bell; tone: string }> = {
  Approval: { icon: CheckCircle2, tone: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning" },
  Mention: { icon: AtSign, tone: "bg-primary/10 text-primary" },
  System: { icon: Server, tone: "bg-info/10 text-info" },
  Calendar: { icon: CalendarDays, tone: "bg-info/10 text-info" },
  Payroll: { icon: Wallet, tone: "bg-success/10 text-success" },
  Team: { icon: Users, tone: "bg-accent text-accent-foreground" },
  Document: { icon: FileText, tone: "bg-secondary text-foreground" },
  Recognition: { icon: Award, tone: "bg-accent text-accent-foreground" },
};

const PREF_GROUPS: { title: string; items: { label: string; description: string; defaultOn: boolean }[] }[] = [
  {
    title: "Delivery channels",
    items: [
      { label: "In-app", description: "Show notifications in the bell dropdown", defaultOn: true },
      { label: "Email digest", description: "Daily summary at 9:00 local time", defaultOn: true },
      { label: "Mobile push", description: "Real-time push to the OrbitaHR mobile app", defaultOn: false },
      { label: "Slack", description: "Forward critical alerts to #orbita-alerts", defaultOn: true },
    ],
  },
  {
    title: "Categories",
    items: [
      { label: "Approvals", description: "Leave, expense, and document approvals", defaultOn: true },
      { label: "Mentions", description: "When someone @mentions you", defaultOn: true },
      { label: "Payroll", description: "Pay runs, corrections, and tax updates", defaultOn: true },
      { label: "Calendar", description: "Meetings and reminders", defaultOn: false },
      { label: "System", description: "Maintenance and security alerts", defaultOn: true },
      { label: "Recognition", description: "Kudos and achievements", defaultOn: false },
    ],
  },
];

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function NotificationsModule() {
  return (
    <ModuleScaffold>
      <PageHeader
        title="Notifications"
        description="System alerts and preferences"
        icon={<Bell className="h-5 w-5" />}
        breadcrumbs={[{ label: "System" }, { label: "Notifications" }]}
        actions={
          <>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => toast.success("All notifications marked as read")}>
              <CheckCheck className="h-4 w-4" /> Mark all read
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => toast.success("Preferences — opened")}>
              <Settings2 className="h-4 w-4" /> Preferences
            </Button>
          </>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Unread" value="5" change={-2} changeLabel="vs yesterday" icon={Mail} tone="primary" />
        <StatCard label="Today" value="28" change={4} changeLabel="vs yesterday" icon={Bell} tone="info" />
        <StatCard label="This Week" value="142" change={8} changeLabel="vs last week" icon={Inbox} tone="success" />
        <StatCard label="Muted" value="3" icon={MessageSquare} tone="warning"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">Categories muted</span>
              <button className="font-medium text-primary hover:underline">Manage →</button>
            </div>
          }
        />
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

          {/* INBOX */}
          <TabsContent value="inbox" className="space-y-4">
            <NotifList items={NOTIFS} />
          </TabsContent>

          {/* MENTIONS */}
          <TabsContent value="mentions" className="space-y-4">
            <NotifList items={NOTIFS.filter((n) => n.category === "Mention")} />
          </TabsContent>

          {/* APPROVALS */}
          <TabsContent value="approvals" className="space-y-4">
            <NotifList items={NOTIFS.filter((n) => n.category === "Approval")} />
          </TabsContent>

          {/* SYSTEM */}
          <TabsContent value="system" className="space-y-4">
            <NotifList items={NOTIFS.filter((n) => n.category === "System")} />
          </TabsContent>

          {/* ARCHIVED */}
          <TabsContent value="archived" className="space-y-4">
            <NotifList items={[]} emptyTitle="No archived notifications" emptyDescription="Archived items will appear here." />
          </TabsContent>
        </Tabs>

        {/* Right rail — preferences */}
        <div className="xl:sticky xl:top-6 xl:self-start">
          <Card>
            <CardHeader>
              <CardTitle className="text-[15px]">Preferences</CardTitle>
              <CardDescription>Control how and when you receive alerts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pt-0">
              {PREF_GROUPS.map((group) => (
                <div key={group.title} className="space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.title}
                  </p>
                  <div className="space-y-1">
                    {group.items.map((item) => (
                      <PrefToggle key={item.label} label={item.label} description={item.description} defaultOn={item.defaultOn} />
                    ))}
                  </div>
                </div>
              ))}
              <div className="border-t border-border pt-4">
                <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={() => toast.success("All notifications paused for 1 hour")}>
                  <AlertTriangle className="h-3.5 w-3.5" /> Pause all notifications
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </ModuleScaffold>
  );
}

/* ----------------------------------------------------------------------------
 * Subcomponents
 * -------------------------------------------------------------------------- */

function NotifList({
  items,
  emptyTitle,
  emptyDescription,
}: {
  items: Notif[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (items.length === 0) {
    return (
      <Card className="border-dashed bg-muted/30">
        <CardContent className="flex flex-col items-center justify-center gap-3 p-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <Bell className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">{emptyTitle ?? "You're all caught up"}</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {emptyDescription ?? "New notifications will appear here."}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const groups: ("Today" | "Yesterday" | "Earlier")[] = ["Today", "Yesterday", "Earlier"];
  return (
    <>
      {groups.map((g) => {
        const groupItems = items.filter((n) => n.group === g);
        if (groupItems.length === 0) return null;
        return (
          <div key={g} className="space-y-2">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {g}
            </p>
            <Card>
              <CardContent className="p-0">
                <ul className="divide-y divide-border">
                  {groupItems.map((n) => {
                    const meta = CATEGORY_META[n.category];
                    const Icon = meta.icon;
                    return (
                      <li
                        key={n.id}
                        className={cn(
                          "flex items-start gap-3 p-4 transition-colors hover:bg-muted/40",
                          n.unread && "bg-primary/[0.03]",
                        )}
                      >
                        <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", meta.tone)}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[13px] font-medium text-foreground">{n.title}</p>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-[11px] tabular-nums text-muted-foreground">{n.time}</span>
                              {n.unread && <span className="h-2 w-2 rounded-full bg-primary" />}
                            </div>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">
                            {n.body}
                          </p>
                          {n.actor && (
                            <div className="mt-2 flex items-center gap-1.5">
                              <Avatar name={n.actor} size="xs" />
                              <span className="text-[11px] text-muted-foreground">{n.actor}</span>
                            </div>
                          )}
                        </div>
                        <RowActions items={[
                          { label: "Mark as read", toastLabel: "Marked as read" },
                          { label: "Mute this category", toastLabel: "Category muted" },
                          { label: "Snooze for 1 hour", toastLabel: "Snoozed for 1 hour" },
                        ]} triggerClassName="shrink-0" />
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

function PrefToggle({ label, description, defaultOn }: { label: string; description: string; defaultOn: boolean }) {
  const storageKey = `orbitahr-notif-${label.toLowerCase().replace(/\s+/g, "-")}`;
  const [on, setOn] = React.useState(() => {
    if (typeof window === "undefined") return defaultOn;
    const stored = localStorage.getItem(storageKey);
    return stored !== null ? stored === "true" : defaultOn;
  });

  const handleToggle = (checked: boolean) => {
    setOn(checked);
    if (typeof window !== "undefined") {
      localStorage.setItem(storageKey, String(checked));
    }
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
