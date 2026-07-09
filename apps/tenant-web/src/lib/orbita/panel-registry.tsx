"use client";

import * as React from "react";
import {
  Heart, Clock, Wallet, Activity, TrendingUp, Users, CalendarDays,
  Gift, Megaphone, Sparkles, Sun, AlertTriangle, CheckCircle2,
  Award, UserPlus, Receipt, Briefcase, FileText, ArrowRight, ChevronRight, Video,
  type LucideIcon,
} from "lucide-react";
import {
  Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
  CartesianGrid, BarChart, Bar, Cell, RadialBarChart, RadialBar, PolarAngleAxis,
} from "recharts";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { openActionById } from "@/lib/orbita/action-registry";
import { useUiStore } from "@/lib/stores/ui-store";

/* ------------------------------------------------------------------ */
/* Panel type                                                          */
/* ------------------------------------------------------------------ */

export type PanelCategory = "kpi" | "chart" | "list" | "ai" | "action" | "header";
export type PanelSpan = "full" | "2col" | "1col";

export type PanelDef = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  category: PanelCategory;
  span: PanelSpan;
  /** always-on panels can't be disabled (e.g. greeting) */
  locked?: boolean;
  render: () => React.ReactNode;
};

/* ------------------------------------------------------------------ */
/* Dummy data                                                          */
/* ------------------------------------------------------------------ */

const HEADCOUNT_TREND = [
  { m: "Oct", total: 218 }, { m: "Nov", total: 224 }, { m: "Dec", total: 231 },
  { m: "Jan", total: 238 }, { m: "Feb", total: 243 }, { m: "Mar", total: 248 },
];

const DEPT_HEADCOUNT = [
  { name: "Eng", value: 66, fill: "oklch(0.55 0.18 255)" },
  { name: "Sales", value: 25, fill: "oklch(0.62 0.15 150)" },
  { name: "Design", value: 12, fill: "oklch(0.74 0.16 75)" },
  { name: "Ops", value: 22, fill: "oklch(0.6 0.14 240)" },
  { name: "People", value: 8, fill: "oklch(0.6 0.14 280)" },
  { name: "Finance", value: 15, fill: "oklch(0.7 0.15 200)" },
];

const ATTENDANCE_TODAY = [
  { name: "Present", value: 116, fill: "oklch(0.62 0.15 150)" },
  { name: "Late", value: 5, fill: "oklch(0.74 0.16 75)" },
  { name: "On leave", value: 4, fill: "oklch(0.6 0.14 240)" },
];

const TONE_MAP: Record<string, string> = {
  primary: "bg-primary/10 text-primary",
  warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning",
  info: "bg-info/10 text-info",
  success: "bg-success/10 text-success",
  default: "bg-secondary text-foreground",
  emerald: "bg-accent text-accent-foreground",
};

/* ------------------------------------------------------------------ */
/* Panel renderers                                                     */
/* ------------------------------------------------------------------ */

function GreetingPanel() {
  // Use a fixed greeting on server render, then update on client mount
  // This prevents hydration mismatch when server/client timezones differ
  const [greeting, setGreeting] = React.useState("Good morning");
  const [dateStr, setDateStr] = React.useState("");

  React.useEffect(() => {
    const now = new Date();
    const hour = now.getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
    setDateStr(now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }));
  }, []);

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-gradient-to-br from-primary/5 via-card to-card p-6 shadow-premium lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md">
          <Sun className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {greeting}, Alex 👋
          </h1>
          <p className="mt-0.5 text-[15px] text-muted-foreground">
            {dateStr && `${dateStr} · `}Here's what's happening at Orbita HQ today.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => window.location.href = "/shifts"}>
          <CalendarDays className="h-4 w-4" /> View calendar
        </Button>
        <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-employee")}>
          <UserPlus className="h-4 w-4" /> Add employee
        </Button>
      </div>
    </div>
  );
}

function KpiOrgHealth() {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Org Health Score</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">82</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success ring-1 ring-success/20">
          <Heart className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <span className="inline-flex items-center gap-0.5 text-[13px] font-medium text-success">
          ↑ 4% <span className="text-muted-foreground">vs last month</span>
        </span>
        <Sparkline data={[70, 72, 71, 74, 76, 78, 80, 82]} color="var(--chart-2)" />
      </div>
    </Card>
  );
}

function KpiAttendance() {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Attendance Today</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">92.4%</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
          <Clock className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <span className="inline-flex items-center gap-0.5 text-[13px] font-medium text-success">
          ↑ 3.1% <span className="text-muted-foreground">vs last Tue</span>
        </span>
        <Sparkline data={[88, 90, 89, 91, 90, 92, 92.4]} color="var(--chart-1)" />
      </div>
    </Card>
  );
}

function KpiPayroll() {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Payroll Status</p>
          <p className="mt-1.5 text-2xl font-semibold">On track</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-info/10 text-info ring-1 ring-info/20">
          <Wallet className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">April run</span>
        <Badge variant="info" dot>Apr 28</Badge>
      </div>
    </Card>
  );
}

function KpiApprovals() {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Pending Approvals</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">7</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-1 ring-warning/25">
          <Activity className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">3 urgent</span>
        <button className="font-medium text-primary hover:underline">Review →</button>
      </div>
    </Card>
  );
}

function HeadcountTrendPanel() {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between">
        <div>
          <CardTitle>Headcount Trend</CardTitle>
          <CardDescription>Total employees over the last 6 months</CardDescription>
        </div>
        <Badge variant="success" dot>+8 this month</Badge>
      </CardHeader>
      <CardContent>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={HEADCOUNT_TREND} margin={{ left: -20, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="hcGrad2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
              <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
              <Area type="monotone" dataKey="total" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} fill="url(#hcGrad2)" dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-4 border-t border-border pt-4">
          <div><p className="text-[13px] text-muted-foreground">Total</p><p className="mt-0.5 text-xl font-semibold tabular-nums">248</p></div>
          <div><p className="text-[13px] text-muted-foreground">Hires (6mo)</p><p className="mt-0.5 text-xl font-semibold tabular-nums text-success">+48</p></div>
          <div><p className="text-[13px] text-muted-foreground">Attrition</p><p className="mt-0.5 text-xl font-semibold tabular-nums text-destructive">-15</p></div>
        </div>
      </CardContent>
    </Card>
  );
}

function DepartmentOverviewPanel() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Department Overview</CardTitle>
        <CardDescription>Headcount distribution across departments</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={DEPT_HEADCOUNT} margin={{ left: -20, right: 8, top: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
              <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.4 }} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                {DEPT_HEADCOUNT.map((d, i) => <Cell key={i} fill={d.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function RecentActivityPanel() {
  const items = [
    { icon: UserPlus, tone: "bg-success/10 text-success", who: "Marcus Reid", action: "was onboarded to", target: "Engineering", time: "12 min ago" },
    { icon: CalendarDays, tone: "bg-warning/15 text-[oklch(0.42_0.08_75)]", who: "Sarah Chen", action: "requested leave for", target: "Apr 18–19", time: "1 hr ago" },
    { icon: Receipt, tone: "bg-info/10 text-info", who: "Diego Torres", action: "submitted expense", target: "$1,240 · Conference", time: "2 hr ago" },
    { icon: Award, tone: "bg-accent text-accent-foreground", who: "Priya Patel", action: "gave kudos to", target: "Alex Morgan", time: "3 hr ago" },
    { icon: Wallet, tone: "bg-primary/10 text-primary", who: "System", action: "scheduled", target: "April payroll", time: "4 hr ago" },
  ];
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div><CardTitle>Recent Activity</CardTitle><CardDescription>What's been happening across the org</CardDescription></div>
        <Button variant="ghost" size="sm" className="gap-1 text-[13px]">View all <ChevronRight className="h-3.5 w-3.5" /></Button>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="relative">
          <div className="absolute left-[15px] top-2 bottom-2 w-px bg-border" />
          <div className="space-y-4">
            {items.map((it, i) => (
              <div key={i} className="relative flex gap-3">
                <div className={cn("relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-4 ring-card", it.tone)}>
                  <it.icon className="h-4 w-4" />
                </div>
                <div className="flex-1 pt-0.5">
                  <p className="text-[13px] text-foreground"><span className="font-medium">{it.who}</span> {it.action} <span className="font-medium">{it.target}</span></p>
                  <p className="text-[11px] text-muted-foreground">{it.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function AIInsightsPanel() {
  return (
    <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card">
      <CardHeader className="flex-row items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-indigo-600 text-white">
          <Sparkles className="h-4 w-4" />
        </div>
        <div><CardTitle className="text-[15px]">AI Insights</CardTitle><CardDescription className="text-xs">Generated 2 min ago</CardDescription></div>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {[
          { icon: TrendingUp, tone: "bg-success/10 text-success", title: "Engagement up 8%", body: "Team Pulse scores improved in Engineering after the flex-hours pilot." },
          { icon: AlertTriangle, tone: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning", title: "3 permits expiring", body: "Work permits for Diego, Aisha, and Tom expire within 30 days.", action: "Review" },
          { icon: CheckCircle2, tone: "bg-primary/10 text-primary", title: "Approve 2 leave requests", body: "Sarah & Marcus are waiting. Both have coverage planned.", action: "Review" },
        ].map((it, i) => (
          <div key={i} className="flex gap-3 rounded-lg p-2 transition-colors hover:bg-muted/40">
            <div className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", it.tone)}>
              <it.icon className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-foreground">{it.title}</p>
              <p className="text-[12px] leading-snug text-muted-foreground">{it.body}</p>
              {it.action && <button className="mt-1 text-[12px] font-medium text-primary hover:underline">{it.action} →</button>}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function AttendanceTodayPanel() {
  return (
    <Card>
      <CardHeader><CardTitle>Attendance Today</CardTitle><CardDescription>125 scheduled · 116 present</CardDescription></CardHeader>
      <CardContent>
        <div className="flex items-center gap-4">
          <div className="relative h-[140px] w-[140px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart innerRadius="62%" outerRadius="100%" data={[{ value: 92.4, fill: "oklch(0.62 0.15 150)" }]} startAngle={90} endAngle={-270}>
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar background={{ fill: "var(--muted)" }} dataKey="value" cornerRadius={20} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold tabular-nums">92%</span>
              <span className="text-[11px] text-muted-foreground">present</span>
            </div>
          </div>
          <div className="flex-1 space-y-2">
            {ATTENDANCE_TODAY.map((a) => (
              <div key={a.name} className="flex items-center justify-between text-[13px]">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: a.fill }} />
                  <span className="text-muted-foreground">{a.name}</span>
                </span>
                <span className="font-medium tabular-nums">{a.value}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function TodaysMeetingsPanel() {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-[15px]">Today's Meetings</CardTitle>
        <Button variant="ghost" size="icon-sm"><Video className="h-4 w-4" /></Button>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {[
          { time: "10:30", title: "Engineering standup", people: ["Diego Torres", "Sarah Chen", "Marcus Reid"] },
          { time: "13:00", title: "Q2 hiring plan review", people: ["Priya Patel", "Alex Morgan"] },
          { time: "15:30", title: "1:1 with Marcus Reid", people: ["Marcus Reid", "Alex Morgan"] },
        ].map((m, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-[13px] font-semibold tabular-nums">{m.time}</span>
            <div className="h-8 w-px bg-border" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-foreground">{m.title}</p>
              <AvatarGroup names={m.people.map((p) => ({ name: p }))} max={3} size="xs" />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function BirthdaysPanel() {
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2 text-[15px]"><Gift className="h-4 w-4 text-amber-500" /> Upcoming Birthdays</CardTitle></CardHeader>
      <CardContent className="space-y-3 pt-0">
        {[
          { name: "Sarah Chen", date: "Apr 18" },
          { name: "Tom Walsh", date: "Apr 21" },
          { name: "Aisha Khan", date: "Apr 24" },
        ].map((b, i) => (
          <div key={i} className="flex items-center gap-3">
            <Avatar name={b.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-foreground">{b.name}</p>
              <p className="text-[11px] text-muted-foreground">{b.date}</p>
            </div>
            <Badge variant="emerald" size="sm">{b.date.split(" ")[1]}</Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function AnnouncementPanel() {
  return (
    <Card className="border-accent/30 bg-gradient-to-br from-accent/20 via-card to-card">
      <CardContent className="flex items-start gap-3 p-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Megaphone className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold">New wellness program</p>
            <Badge variant="emerald" size="sm">New</Badge>
          </div>
          <p className="mt-1 text-[13px] leading-snug text-muted-foreground">Free mental health sessions & gym stipend now available. Enroll in Benefits.</p>
          <button className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline">Learn more <ArrowRight className="h-3 w-3" /></button>
        </div>
      </CardContent>
    </Card>
  );
}

function QuickActionsPanel() {
  const actions = [
    { icon: UserPlus, label: "Add employee", tone: "primary", id: "create-employee" },
    { icon: CalendarDays, label: "Request leave", tone: "warning", id: "create-leave" },
    { icon: Receipt, label: "Submit expense", tone: "info", id: "create-expense" },
    { icon: Briefcase, label: "Post a job", tone: "success", id: "create-job" },
    { icon: FileText, label: "New review", tone: "default", id: "create-review" },
    { icon: Megaphone, label: "Announce", tone: "emerald", id: "create-announcement" },
  ] as const;
  return (
    <Card>
      <CardHeader><CardTitle>Quick Actions</CardTitle><CardDescription>Jump straight into common tasks</CardDescription></CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {actions.map((a) => (
            <button key={a.label} onClick={() => openActionById(a.id)} className="group flex flex-col items-center gap-2.5 rounded-xl border border-border p-4 transition-all hover:border-primary/30 hover:shadow-sm">
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl transition-colors", TONE_MAP[a.tone])}>
                <a.icon className="h-5 w-5" />
              </div>
              <span className="text-[13px] font-medium text-foreground">{a.label}</span>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

export const PANEL_REGISTRY: PanelDef[] = [
  { id: "greeting", title: "Greeting Header", description: "Personalized good-morning banner with date and quick CTAs", icon: Sun, category: "header", span: "full", locked: true, render: GreetingPanel },
  { id: "kpi-org-health", title: "Org Health Score", description: "KPI card with trend sparkline", icon: Heart, category: "kpi", span: "1col", render: KpiOrgHealth },
  { id: "kpi-attendance", title: "Attendance Today", description: "KPI card with attendance %", icon: Clock, category: "kpi", span: "1col", render: KpiAttendance },
  { id: "kpi-payroll", title: "Payroll Status", description: "KPI card with next run date", icon: Wallet, category: "kpi", span: "1col", render: KpiPayroll },
  { id: "kpi-approvals", title: "Pending Approvals", description: "KPI card with urgent count", icon: Activity, category: "kpi", span: "1col", render: KpiApprovals },
  { id: "headcount-trend", title: "Headcount Trend", description: "6-month area chart of total employees", icon: TrendingUp, category: "chart", span: "2col", render: HeadcountTrendPanel },
  { id: "department-overview", title: "Department Overview", description: "Bar chart of headcount by department", icon: Users, category: "chart", span: "2col", render: DepartmentOverviewPanel },
  { id: "recent-activity", title: "Recent Activity", description: "Timeline of org events", icon: Activity, category: "list", span: "2col", render: RecentActivityPanel },
  { id: "ai-insights", title: "AI Insights", description: "AI-generated recommendations and alerts", icon: Sparkles, category: "ai", span: "1col", render: AIInsightsPanel },
  { id: "attendance-today", title: "Attendance Breakdown", description: "Radial donut of present/late/leave", icon: Clock, category: "chart", span: "1col", render: AttendanceTodayPanel },
  { id: "todays-meetings", title: "Today's Meetings", description: "List of scheduled meetings", icon: Video, category: "list", span: "1col", render: TodaysMeetingsPanel },
  { id: "birthdays", title: "Upcoming Birthdays", description: "Employees celebrating soon", icon: Gift, category: "list", span: "1col", render: BirthdaysPanel },
  { id: "announcement", title: "Company Announcement", description: "Featured announcement card", icon: Megaphone, category: "list", span: "1col", render: AnnouncementPanel },
  { id: "quick-actions", title: "Quick Actions", description: "Grid of common task shortcuts", icon: Briefcase, category: "action", span: "full", render: QuickActionsPanel },
];

export const PANEL_MAP: Record<string, PanelDef> = Object.fromEntries(
  PANEL_REGISTRY.map((p) => [p.id, p]),
);

/* ------------------------------------------------------------------ */
/* Sparkline helper                                                    */
/* ------------------------------------------------------------------ */

function Sparkline({ data, color }: { data: number[]; color: string }) {
  const w = 80, h = 28;
  const max = Math.max(...data), min = Math.min(...data);
  const range = max - min || 1;
  const step = w / (data.length - 1);
  const points = data.map((v, i) => `${i * step},${h - ((v - min) / range) * (h - 4) - 2}`).join(" ");
  const id = React.useId();
  return (
    <svg width={w} height={h} className="overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polyline points={`0,${h} ${points} ${w},${h}`} fill={`url(#${id})`} stroke="none" />
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
