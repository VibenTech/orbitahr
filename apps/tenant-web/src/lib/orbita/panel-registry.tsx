"use client";

import * as React from "react";
import Link from "next/link";
import {
  Heart, Clock, Wallet, Activity, TrendingUp, Users, CalendarDays,
  Gift, Megaphone, Sun, UserPlus, Receipt, Briefcase, FileText,
  ArrowRight, ChevronRight, ShieldCheck, CalendarClock, LogIn, Plane, Inbox,
  FolderKanban, Star, DollarSign, ListChecks,
  type LucideIcon,
} from "lucide-react";
import {
  Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
  CartesianGrid, BarChart, Bar, Cell, RadialBarChart, RadialBar, PolarAngleAxis,
} from "recharts";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { openActionById } from "@/lib/orbita/action-registry";
import { useDashboardSummary } from "@/features/dashboard/dashboard-data";
import { useUser } from "@/lib/stores/auth-store";
import { LivePunchCard } from "@/features/attendance/live-punch-card";
import { useCan, usePermissions } from "@/hooks/use-permission";
import { useBaseCurrency } from "@/hooks/use-base-currency";
import { useMoney } from "@/hooks/use-money";
import { formatTotals } from "@/lib/format-currency";

/* ------------------------------------------------------------------ */
/* Panel type                                                          */
/* ------------------------------------------------------------------ */

export type PanelCategory = "kpi" | "chart" | "list" | "action" | "header";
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

const TONE_MAP: Record<string, string> = {
  primary: "bg-primary/10 text-primary",
  warning: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning",
  info: "bg-info/10 text-info",
  success: "bg-success/10 text-success",
  default: "bg-secondary text-foreground",
  emerald: "bg-accent text-accent-foreground",
};

const CHART_COLORS = [
  "oklch(0.55 0.18 255)",
  "oklch(0.62 0.15 150)",
  "oklch(0.74 0.16 75)",
  "oklch(0.6 0.14 240)",
  "oklch(0.6 0.14 280)",
  "oklch(0.7 0.15 200)",
];

/* ------------------------------------------------------------------ */
/* Loading / empty helpers                                             */
/* ------------------------------------------------------------------ */

function KpiSkeleton() {
  return (
    <Card className="p-5">
      <div className="animate-pulse space-y-3">
        <div className="h-3 w-24 rounded bg-muted" />
        <div className="h-7 w-16 rounded bg-muted" />
        <div className="h-3 w-32 rounded bg-muted" />
      </div>
    </Card>
  );
}

function CardSkeleton({ height = 240 }: { height?: number }) {
  return (
    <Card>
      <CardHeader>
        <div className="animate-pulse space-y-2">
          <div className="h-4 w-40 rounded bg-muted" />
          <div className="h-3 w-56 rounded bg-muted" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="animate-pulse rounded-lg bg-muted/60" style={{ height }} />
      </CardContent>
    </Card>
  );
}

function EmptyNote({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border p-6 text-center text-[13px] text-muted-foreground">
      {text}
    </div>
  );
}

function formatDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const mins = Math.max(0, Math.round((Date.now() - then) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.round(hrs / 24)} d ago`;
}

/* ------------------------------------------------------------------ */
/* Panel renderers — all read live data from useDashboardSummary()     */
/* ------------------------------------------------------------------ */

function GreetingPanel() {
  const user = useUser();
  const canCreateEmployee = useCan("employee", "create");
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

  const firstName = user?.firstName || "there";

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-gradient-to-br from-primary/5 via-card to-card p-6 shadow-premium lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md">
          <Sun className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {greeting}, {firstName} 👋
          </h1>
          <p className="mt-0.5 text-[15px] text-muted-foreground">
            {dateStr && `${dateStr} · `}Here&apos;s what&apos;s happening today.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => window.location.href = "/attendance"}>
          <CalendarDays className="h-4 w-4" /> Attendance
        </Button>
        {canCreateEmployee && (
          <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => openActionById("create-employee")}>
            <UserPlus className="h-4 w-4" /> Add employee
          </Button>
        )}
      </div>
    </div>
  );
}

function KpiOrgHealth() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <KpiSkeleton />;
  const { score, trend } = summary.orgHealth;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Org Health Score</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{score}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success ring-1 ring-success/20">
          <Heart className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <span className="text-[13px] text-muted-foreground">attendance + engagement</span>
        {trend.length > 1 && <Sparkline data={trend} color="var(--chart-2)" />}
      </div>
    </Card>
  );
}

function KpiAttendance() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <KpiSkeleton />;
  const a = summary.attendanceToday;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Attendance Today</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{a.percent}%</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
          <Clock className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">{a.present + a.late} of {a.scheduled} checked in</span>
        {a.late > 0 && <Badge variant="warning" size="sm">{a.late} late</Badge>}
      </div>
    </Card>
  );
}

function KpiPayroll() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <KpiSkeleton />;
  const p = summary.payroll;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Payroll Status</p>
          <p className="mt-1.5 text-2xl font-semibold capitalize">{p ? p.status : "No runs"}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-info/10 text-info ring-1 ring-info/20">
          <Wallet className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">{p ? p.period : "Set up payroll to see runs"}</span>
        {p && <Badge variant="info" dot>{formatDay(p.runDate)}</Badge>}
      </div>
    </Card>
  );
}

function KpiApprovals() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <KpiSkeleton />;
  const ap = summary.approvals;
  const waiting = [
    { n: ap.leave, label: "leave", href: "/leave" },
    { n: ap.expense, label: "expense", href: "/expenses" },
    { n: ap.overtime, label: "OT", href: "/overtime-approval" },
    { n: ap.encashment, label: "encashment", href: "/leave-encashment" },
  ].filter((w) => w.n > 0);
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Pending Approvals</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{ap.total}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-1 ring-warning/25">
          <Activity className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">
          {waiting.length > 0 ? waiting.map((w) => `${w.n} ${w.label}`).join(" · ") : "Nothing waiting on you"}
        </span>
        {waiting[0] && (
          <Link href={waiting[0].href} className="shrink-0 font-medium text-primary hover:underline">
            Review →
          </Link>
        )}
      </div>
    </Card>
  );
}

/** Active project count — scoped to the viewer's team/department/org by the backend. */
function KpiProjects() {
  const canView = useCan("projects", "view");
  const { summary, isLoading } = useDashboardSummary();
  if (!canView) return null;
  if (isLoading || !summary) return <KpiSkeleton />;
  const p = summary.projects;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Active Projects</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{p.active}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-info/10 text-info ring-1 ring-info/20">
          <FolderKanban className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">Not yet marked done</span>
        <button className="font-medium text-primary hover:underline" onClick={() => window.location.href = "/projects"}>
          View →
        </button>
      </div>
    </Card>
  );
}

/** Pending reviews in the active cycle — scoped to the viewer's team/department/org. */
function KpiPerformance() {
  const canView = useCan("performance", "view");
  const { summary, isLoading } = useDashboardSummary();
  if (!canView) return null;
  if (isLoading || !summary) return <KpiSkeleton />;
  const p = summary.performance;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Reviews Due</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{p.pendingReviews}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-1 ring-warning/25">
          <Star className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">{p.activeCycle ?? "No active cycle"}</span>
        {p.pendingReviews === 0 && <Badge variant="success" size="sm" dot>All clear</Badge>}
      </div>
    </Card>
  );
}

/** Active onboarding + offboarding processes — scoped to the viewer's team/department/org. */
function KpiOnboarding() {
  const permissions = usePermissions([
    { module: "onboarding", action: "view" },
    { module: "offboarding", action: "view" },
  ]);
  const canOnboarding = permissions["onboarding:view"]?.allowed ?? false;
  const canOffboarding = permissions["offboarding:view"]?.allowed ?? false;
  const { summary, isLoading } = useDashboardSummary();
  if (!canOnboarding && !canOffboarding) return null;
  if (isLoading || !summary) return <KpiSkeleton />;
  const o = summary.onboarding;
  const total = (canOnboarding ? o.onboarding : 0) + (canOffboarding ? o.offboarding : 0);
  const parts = [
    canOnboarding ? `${o.onboarding} onboarding` : null,
    canOffboarding ? `${o.offboarding} offboarding` : null,
  ].filter(Boolean);
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Onboarding &amp; Offboarding</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{total}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success ring-1 ring-success/20">
          <LogIn className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">{parts.length > 0 ? parts.join(" · ") : "None active"}</span>
      </div>
    </Card>
  );
}

/** Monthly compensation cost — team/all scope only; an own-scope employee sees
 *  their own pay via MyPayslipPanel instead. */
function KpiCompensation() {
  const { symbol } = useBaseCurrency();
  const canView = useCan("payroll", "view");
  const { summary, isLoading } = useDashboardSummary();
  if (!canView) return null;
  if (isLoading || !summary) return <KpiSkeleton />;
  if (!summary.compensation) return null;
  const c = summary.compensation;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">Monthly Compensation Cost</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{formatTotals(c.monthlyTotals, (t) => t.amount, symbol)}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
          <DollarSign className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">{c.headcount} employee{c.headcount === 1 ? "" : "s"}</span>
      </div>
    </Card>
  );
}

function HeadcountTrendPanel() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <CardSkeleton height={240} />;
  const hc = summary.headcountTrend;
  const first = hc.months[0]?.total ?? 0;
  const last = hc.months[hc.months.length - 1]?.total ?? 0;
  const delta = last - first;
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between">
        <div>
          <CardTitle>Headcount Trend</CardTitle>
          <CardDescription>Total employees over the last 6 months</CardDescription>
        </div>
        <Badge variant={delta >= 0 ? "success" : "destructive"} dot>
          {delta >= 0 ? `+${delta}` : delta} in 6 mo
        </Badge>
      </CardHeader>
      <CardContent>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={hc.months} margin={{ left: -20, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="hcGrad2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="oklch(0.55 0.18 255)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} allowDecimals={false} />
              <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
              <Area type="monotone" dataKey="total" stroke="oklch(0.55 0.18 255)" strokeWidth={2.5} fill="url(#hcGrad2)" dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-4 border-t border-border pt-4">
          <div><p className="text-[13px] text-muted-foreground">Total</p><p className="mt-0.5 text-xl font-semibold tabular-nums">{hc.total}</p></div>
          <div><p className="text-[13px] text-muted-foreground">Hires (6mo)</p><p className="mt-0.5 text-xl font-semibold tabular-nums text-success">+{hc.hires}</p></div>
          <div><p className="text-[13px] text-muted-foreground">Attrition</p><p className="mt-0.5 text-xl font-semibold tabular-nums text-destructive">-{hc.attrition}</p></div>
        </div>
      </CardContent>
    </Card>
  );
}

function DepartmentOverviewPanel() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <CardSkeleton height={220} />;
  const data = summary.departments;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Department Overview</CardTitle>
        <CardDescription>Headcount distribution across departments</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <EmptyNote text="No departments yet." />
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} allowDecimals={false} />
                <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.4 }} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 13 }} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                  {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const ACTIVITY_ICONS: Record<string, { icon: LucideIcon; tone: string }> = {
  Login: { icon: ShieldCheck, tone: "bg-primary/10 text-primary" },
  Logout: { icon: ShieldCheck, tone: "bg-secondary text-foreground" },
  Create: { icon: UserPlus, tone: "bg-success/10 text-success" },
  Update: { icon: FileText, tone: "bg-info/10 text-info" },
  Delete: { icon: FileText, tone: "bg-destructive/10 text-destructive" },
};

function RecentActivityPanel() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <CardSkeleton height={220} />;
  const items = summary.recentActivity;
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div><CardTitle>Recent Activity</CardTitle><CardDescription>What&apos;s been happening across the org</CardDescription></div>
        <Button variant="ghost" size="sm" className="gap-1 text-[13px]" onClick={() => window.location.href = "/audit-logs"}>
          View all <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </CardHeader>
      <CardContent className="pt-0">
        {!items || items.length === 0 ? (
          <EmptyNote text={items === null ? "You don't have access to the activity feed." : "No activity recorded yet."} />
        ) : (
          <div className="relative">
            <div className="absolute left-[15px] top-2 bottom-2 w-px bg-border" />
            <div className="space-y-4">
              {items.map((it, i) => {
                const meta = ACTIVITY_ICONS[it.action] ?? { icon: Activity, tone: "bg-secondary text-foreground" };
                return (
                  <div key={i} className="relative flex gap-3">
                    <div className={cn("relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-4 ring-card", meta.tone)}>
                      <meta.icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 pt-0.5">
                      <p className="text-[13px] text-foreground">
                        <span className="font-medium">{it.actorName}</span>{" "}
                        {it.action.toLowerCase()} · <span className="font-medium">{it.resource}</span>
                      </p>
                      <p className="text-[11px] text-muted-foreground">{timeAgo(it.timestamp)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AttendanceTodayPanel() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <CardSkeleton height={160} />;
  const a = summary.attendanceToday;
  const rows = [
    { name: "Present", value: a.present, fill: "oklch(0.62 0.15 150)" },
    { name: "Late", value: a.late, fill: "oklch(0.74 0.16 75)" },
    { name: "On leave", value: a.onLeave, fill: "oklch(0.6 0.14 240)" },
    { name: "Not checked in", value: a.absent, fill: "oklch(0.55 0.05 260)" },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Breakdown</CardTitle>
        <CardDescription>{a.scheduled} scheduled · {a.present + a.late} checked in</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4">
          <div className="relative h-[140px] w-[140px]">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart innerRadius="62%" outerRadius="100%" data={[{ value: a.percent, fill: "oklch(0.62 0.15 150)" }]} startAngle={90} endAngle={-270}>
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar background={{ fill: "var(--muted)" }} dataKey="value" cornerRadius={20} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold tabular-nums">{Math.round(a.percent)}%</span>
              <span className="text-[11px] text-muted-foreground">present</span>
            </div>
          </div>
          <div className="flex-1 space-y-2">
            {rows.map((r) => (
              <div key={r.name} className="flex items-center justify-between text-[13px]">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.fill }} />
                  <span className="text-muted-foreground">{r.name}</span>
                </span>
                <span className="font-medium tabular-nums">{r.value}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function BirthdaysPanel() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <CardSkeleton height={140} />;
  const items = summary.birthdays;
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2 text-[15px]"><Gift className="h-4 w-4 text-amber-500" /> Upcoming Birthdays</CardTitle></CardHeader>
      <CardContent className="space-y-3 pt-0">
        {items.length === 0 ? (
          <EmptyNote text="No birthdays in the next 30 days." />
        ) : (
          items.map((b, i) => (
            <div key={i} className="flex items-center gap-3">
              <Avatar name={b.name} size="sm" src={b.avatarUrl ?? undefined} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-foreground">{b.name}</p>
                <p className="text-[11px] text-muted-foreground">{formatDay(b.date)}</p>
              </div>
              <Badge variant="emerald" size="sm">{formatDay(b.date).split(" ")[1]}</Badge>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

function AnnouncementPanel() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <CardSkeleton height={100} />;
  const a = summary.announcement;
  return (
    <Card className="bg-gradient-to-br from-accent/20 via-card to-card">
      <CardContent className="flex items-start gap-3 p-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Megaphone className="h-4 w-4" />
        </div>
        {a ? (
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold">{a.title}</p>
              <Badge variant="emerald" size="sm" className="capitalize">{a.category}</Badge>
            </div>
            <p className="mt-1 line-clamp-4 text-[13px] leading-snug text-muted-foreground">{a.body}</p>
            <button
              className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:underline"
              onClick={() => window.location.href = "/announcements"}
            >
              Read more <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <div className="min-w-0">
            <p className="text-sm font-semibold">No announcements</p>
            <p className="mt-1 text-[13px] text-muted-foreground">Company news will show up here.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function QuickActionsPanel() {
  const permissions = usePermissions([
    { module: "employee", action: "create" },
    { module: "leave", action: "create" },
    { module: "expense", action: "create" },
    { module: "job", action: "create" },
    { module: "performance", action: "create" },
    { module: "announcements", action: "create" },
  ]);
  const actions = (
    [
      { icon: UserPlus, label: "Add employee", tone: "primary", id: "create-employee", module: "employee" },
      { icon: CalendarDays, label: "Request leave", tone: "warning", id: "create-leave", module: "leave" },
      { icon: Receipt, label: "Submit expense", tone: "info", id: "create-expense", module: "expense" },
      { icon: Briefcase, label: "Post a job", tone: "success", id: "create-job", module: "job" },
      { icon: FileText, label: "New review", tone: "default", id: "create-review", module: "performance" },
      { icon: Megaphone, label: "Announce", tone: "emerald", id: "create-announcement", module: "announcements" },
    ] as const
  ).filter((a) => permissions[`${a.module}:create`]?.allowed);
  if (actions.length === 0) return null;
  return (
    <Card>
      <CardHeader><CardTitle>Quick Actions</CardTitle><CardDescription>Jump straight into common tasks</CardDescription></CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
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
/* Self-scoped panels — always the signed-in employee's own records,    */
/* served from summary.me. Safe on any role's layout.                   */
/* ------------------------------------------------------------------ */

/** Shown when the signed-in user has no employee record (e.g. a bare admin login). */
function NoEmployeeNote({ what }: { what: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <EmptyNote text={`Your login isn't linked to an employee record, so ${what} isn't available.`} />
      </CardContent>
    </Card>
  );
}

function PunchClockPanel() {
  // Renders null without a time-clock:create grant or a linked employee
  // profile (Super Admins included) — the grid row collapses.
  return <LivePunchCard className="" />;
}

function MyAttendancePanel() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <KpiSkeleton />;
  if (!summary.me) return <NoEmployeeNote what="your attendance" />;
  const m = summary.me.month;
  const tracked = m.present + m.late + m.absent + m.onLeave;
  const rate = tracked > 0 ? Math.round(((m.present + m.late) / tracked) * 100) : 0;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">My Attendance · {m.label}</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{rate}%</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
          <CalendarClock className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">
          {m.present} present · {m.late} late · {m.absent} absent
        </span>
        <Badge variant="info" size="sm">{m.hours}h</Badge>
      </div>
    </Card>
  );
}

function MyLeaveBalancePanel() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <CardSkeleton height={140} />;
  if (!summary.me) return <NoEmployeeNote what="your leave balance" />;
  const balances = summary.me.leaveBalances;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-[15px]">
          <Plane className="h-4 w-4 text-info" /> My Leave Balance
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3.5 pt-0">
        {balances.length === 0 ? (
          <EmptyNote text="No leave allocated to you yet." />
        ) : (
          balances.map((b) => {
            const pct = b.allocated > 0 ? Math.min(100, (b.used / b.allocated) * 100) : 0;
            return (
              <div key={b.type}>
                <div className="flex items-center justify-between text-[13px]">
                  <span className="truncate text-muted-foreground">{b.type}</span>
                  <span className="font-medium tabular-nums">
                    {b.remaining} <span className="text-muted-foreground">/ {b.allocated}</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })
        )}
        <Button
          variant="ghost"
          size="sm"
          className="w-full gap-1 text-[13px]"
          onClick={() => openActionById("create-leave")}
        >
          Request leave <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </CardContent>
    </Card>
  );
}

function MyRequestsPanel() {
  const { summary, isLoading } = useDashboardSummary();
  if (isLoading || !summary) return <KpiSkeleton />;
  if (!summary.me) return <NoEmployeeNote what="your requests" />;
  const r = summary.me.requests;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">My Pending Requests</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{r.total}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-1 ring-warning/25">
          <Inbox className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">
          {r.leave} leave · {r.expense} expense · {r.overtime} OT
        </span>
        {r.total === 0 && <Badge variant="success" size="sm" dot>All clear</Badge>}
      </div>
    </Card>
  );
}

function MyTasksPanel() {
  const canView = useCan("projects", "view");
  const { summary, isLoading } = useDashboardSummary();
  if (!canView) return null;
  if (isLoading || !summary) return <KpiSkeleton />;
  if (!summary.me) return <NoEmployeeNote what="your tasks" />;
  const t = summary.me.tasks;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">My Tasks</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{t.open}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-info/10 text-info ring-1 ring-info/20">
          <ListChecks className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">open across your projects</span>
        {t.overdue > 0 && <Badge variant="destructive" size="sm">{t.overdue} overdue</Badge>}
      </div>
    </Card>
  );
}

function MyPerformancePanel() {
  const canView = useCan("performance", "view");
  const { summary, isLoading } = useDashboardSummary();
  if (!canView) return null;
  if (isLoading || !summary) return <KpiSkeleton />;
  if (!summary.me) return <NoEmployeeNote what="your review status" />;
  const r = summary.me.performanceReview;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">My Review</p>
          <p className="mt-1.5 text-2xl font-semibold capitalize">
            {r ? r.status.toLowerCase().replace(/_/g, " ") : "None due"}
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning ring-1 ring-warning/25">
          <Star className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">
          {r ? `${r.cycleName}${r.dueDate ? ` · due ${formatDay(r.dueDate)}` : ""}` : "No active review cycle"}
        </span>
      </div>
    </Card>
  );
}

function MyOnboardingPanel() {
  const canView = useCan("onboarding", "view");
  const { summary, isLoading } = useDashboardSummary();
  if (!canView) return null;
  if (isLoading || !summary) return <KpiSkeleton />;
  if (!summary.me) return <NoEmployeeNote what="your onboarding checklist" />;
  const o = summary.me.onboarding;
  if (!o) return null; // Only new joiners have a checklist to follow.
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">My Onboarding</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{o.progress}%</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success ring-1 ring-success/20">
          <LogIn className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">
          {o.tasksDone} of {o.tasksTotal} tasks done
        </span>
      </div>
    </Card>
  );
}

function MyPayslipPanel() {
  const money = useMoney();
  const canView = useCan("payroll", "view");
  const { summary, isLoading } = useDashboardSummary();
  if (!canView) return null;
  if (isLoading || !summary) return <KpiSkeleton />;
  if (!summary.me) return <NoEmployeeNote what="your payslip" />;
  const p = summary.me.payslip;
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-muted-foreground">My Last Payslip</p>
          <p className="mt-1.5 text-2xl font-semibold tabular-nums">{p ? money(p.netPay, p.currencySymbol) : "—"}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
          <Wallet className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-3 text-[13px]">
        <span className="text-muted-foreground">{p ? p.period : "No payroll history yet"}</span>
        {p && <Badge variant="info" dot className="capitalize">{p.status}</Badge>}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

export const PANEL_REGISTRY: PanelDef[] = [
  { id: "greeting", title: "Greeting Header", description: "Personalized good-morning banner with date and quick CTAs", icon: Sun, category: "header", span: "full", locked: true, render: GreetingPanel },

  // Self-scoped — the signed-in employee's own records only.
  { id: "punch-clock", title: "Clock In / Out", description: "Punch in, take a break and clock out for the day", icon: LogIn, category: "action", span: "full", render: PunchClockPanel },
  { id: "my-attendance", title: "My Attendance", description: "Your own present/late/absent days this month", icon: CalendarClock, category: "kpi", span: "1col", render: MyAttendancePanel },
  { id: "my-leave-balance", title: "My Leave Balance", description: "Your remaining days per leave type", icon: Plane, category: "list", span: "1col", render: MyLeaveBalancePanel },
  { id: "my-requests", title: "My Pending Requests", description: "Your leave, expense and overtime requests awaiting a decision", icon: Inbox, category: "kpi", span: "1col", render: MyRequestsPanel },
  { id: "my-tasks", title: "My Tasks", description: "Your open and overdue tasks across projects", icon: ListChecks, category: "kpi", span: "1col", render: MyTasksPanel },
  { id: "my-performance", title: "My Review", description: "Your review status in the active performance cycle", icon: Star, category: "kpi", span: "1col", render: MyPerformancePanel },
  { id: "my-onboarding", title: "My Onboarding", description: "Your onboarding checklist progress", icon: LogIn, category: "kpi", span: "1col", render: MyOnboardingPanel },
  { id: "my-payslip", title: "My Last Payslip", description: "Net pay and status of your most recent payslip", icon: Wallet, category: "kpi", span: "1col", render: MyPayslipPanel },

  // Org-scoped — the payload behind these is filtered to the viewer's scope.
  { id: "kpi-org-health", title: "Org Health Score", description: "Attendance + engagement composite score", icon: Heart, category: "kpi", span: "1col", render: KpiOrgHealth },
  { id: "kpi-attendance", title: "Attendance Today", description: "KPI card with attendance %", icon: Clock, category: "kpi", span: "1col", render: KpiAttendance },
  { id: "kpi-payroll", title: "Payroll Status", description: "KPI card with the latest payroll run", icon: Wallet, category: "kpi", span: "1col", render: KpiPayroll },
  { id: "kpi-approvals", title: "Pending Approvals", description: "Leave, expense, overtime and encashment requests waiting", icon: Activity, category: "kpi", span: "1col", render: KpiApprovals },
  { id: "kpi-projects", title: "Active Projects", description: "Count of active projects, scoped to your team/org", icon: FolderKanban, category: "kpi", span: "1col", render: KpiProjects },
  { id: "kpi-performance", title: "Reviews Due", description: "Pending reviews in the active performance cycle", icon: Star, category: "kpi", span: "1col", render: KpiPerformance },
  { id: "kpi-onboarding", title: "Onboarding & Offboarding", description: "Active onboarding and offboarding processes", icon: LogIn, category: "kpi", span: "1col", render: KpiOnboarding },
  { id: "kpi-compensation", title: "Monthly Compensation Cost", description: "Total active compensation cost, scoped to your team/org", icon: DollarSign, category: "kpi", span: "1col", render: KpiCompensation },
  { id: "headcount-trend", title: "Headcount Trend", description: "6-month area chart of total employees", icon: TrendingUp, category: "chart", span: "2col", render: HeadcountTrendPanel },
  { id: "department-overview", title: "Department Overview", description: "Bar chart of headcount by department", icon: Users, category: "chart", span: "2col", render: DepartmentOverviewPanel },
  { id: "recent-activity", title: "Recent Activity", description: "Latest audit-log events across the org", icon: Activity, category: "list", span: "2col", render: RecentActivityPanel },
  { id: "attendance-today", title: "Attendance Breakdown", description: "Radial donut of present, late, on leave and not checked in", icon: CalendarClock, category: "chart", span: "1col", render: AttendanceTodayPanel },
  { id: "birthdays", title: "Upcoming Birthdays", description: "Employees celebrating in the next 30 days", icon: Gift, category: "list", span: "1col", render: BirthdaysPanel },
  { id: "announcement", title: "Company Announcement", description: "Latest published announcement", icon: Megaphone, category: "list", span: "1col", render: AnnouncementPanel },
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
