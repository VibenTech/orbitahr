"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
  RadialBarChart,
  RadialBar,
  PolarAngleAxis,
} from "recharts";
import {
  Clock,
  Download,
  Upload,
  Settings2,
  UserCheck,
  UserX,
  Plane,
  Timer,
  Globe,
  Fingerprint,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Wifi,
  CalendarDays,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { quickExport, openActionById } from "@/lib/orbita/action-registry";
import { openConfirm } from "@/lib/orbita/modal-store";
import { EntityRowActions } from "@/components/shared/row-actions";
import { toast } from "sonner";
import { useAttendance, useEmployees } from "@/hooks/use-entities";
import type { Attendance, AttendanceStatus, AttendanceSource } from "@/types";

/* ----------------------------------------------------------------------------
 * Display helpers
 * -------------------------------------------------------------------------- */

const fmtTime = (iso?: string) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  } catch {
    return iso;
  }
};

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
};

const STATUS_TONE: Record<AttendanceStatus, "success" | "warning" | "info" | "destructive"> = {
  PRESENT: "success",
  LATE: "warning",
  HALF_DAY: "info",
  SICK_LEAVE: "info",
  VACATION: "info",
  ABSENT: "destructive",
};

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  PRESENT: "Present",
  LATE: "Late",
  HALF_DAY: "Half day",
  SICK_LEAVE: "Sick leave",
  VACATION: "On leave",
  ABSENT: "Absent",
};

const SOURCE_TONE: Record<AttendanceSource, string> = {
  MANUAL: "bg-primary/10 text-primary",
  BIOMETRIC: "bg-success/10 text-success",
  SYSTEM: "bg-info/10 text-info",
  IMPORT: "bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning",
};

const SOURCE_ICON: Record<AttendanceSource, LucideIcon> = {
  MANUAL: Globe,
  BIOMETRIC: Fingerprint,
  SYSTEM: CheckCircle2,
  IMPORT: Smartphone,
};

const SOURCE_LABEL: Record<AttendanceSource, string> = {
  MANUAL: "Web",
  BIOMETRIC: "Biometric",
  SYSTEM: "System",
  IMPORT: "Imported",
};

/* ----------------------------------------------------------------------------
 * Static reference data (chart series, not Attendance records)
 * -------------------------------------------------------------------------- */

const WEEKLY_ATTENDANCE = [
  { d: "Mon", present: 118, late: 4, leave: 3 },
  { d: "Tue", present: 116, late: 5, leave: 4 },
  { d: "Wed", present: 120, late: 2, leave: 3 },
  { d: "Thu", present: 117, late: 6, leave: 2 },
  { d: "Fri", present: 112, late: 8, leave: 5 },
  { d: "Sat", present: 28, late: 1, leave: 0 },
  { d: "Sun", present: 12, late: 0, leave: 0 },
];

const BREAKDOWN = [
  { name: "Present", value: 116, fill: "oklch(0.62 0.15 150)" },
  { name: "Late", value: 5, fill: "oklch(0.74 0.16 75)" },
  { name: "On leave", value: 4, fill: "oklch(0.6 0.14 240)" },
  { name: "Absent", value: 0, fill: "oklch(0.58 0.21 27)" },
];

const REPORT_DEPT_DATA = [
  { name: "Engineering", onTime: 60, late: 4, absent: 2 },
  { name: "Sales", onTime: 22, late: 2, absent: 1 },
  { name: "Design", onTime: 11, late: 1, absent: 0 },
  { name: "Operations", onTime: 20, late: 1, absent: 1 },
  { name: "People", onTime: 8, late: 0, absent: 0 },
  { name: "Finance", onTime: 14, late: 1, absent: 0 },
];

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 13,
  boxShadow: "var(--shadow-lg)",
};

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function AttendanceModule() {
  // ─── TanStack Query data ────────────────────────────────────
  const { items: attendance, isLoading } = useAttendance();
  const { items: employees } = useEmployees();

  // Map userId → employee name for display
  const nameMap = React.useMemo(() => {
    const m = new Map<string, { name: string; department: string }>();
    for (const e of employees) {
      m.set(e.id, { name: e.name, department: e.department });
    }
    return m;
  }, [employees]);

  const displayName = (userId: string) => nameMap.get(userId)?.name ?? `Employee ${userId.slice(-4).toUpperCase()}`;
  const displayDept = (userId: string) => nameMap.get(userId)?.department ?? "—";

  // ─── KPI stats (computed from live data) ────────────────────
  const presentCount = attendance.filter((a) => a.status === "PRESENT").length;
  const lateCount = attendance.filter((a) => a.status === "LATE" || a.isLate).length;
  const onLeaveCount = attendance.filter((a) => a.status === "SICK_LEAVE" || a.status === "VACATION").length;
  const absentCount = attendance.filter((a) => a.status === "ABSENT").length;

  return (
    <ModuleScaffold>
      <PageHeader
        title="Attendance"
        description="Real-time attendance & time tracking"
        icon={<Clock className="h-5 w-5" />}
        breadcrumbs={[{ label: "Time" }, { label: "Attendance" }]}
        actions={
          <React.Fragment>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => quickExport("attendance")}>
              <Download className="h-4 w-4" /> Export
            </Button>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openConfirm({ title: "Import shifts?", description: "Upload a CSV with shift assignments.", tone: "primary", onConfirm: () => toast.success("Shifts imported") })}>
              <Upload className="h-4 w-4" /> Import shifts
            </Button>
            <Button variant="gradient" size="sm" className="gap-1.5" onClick={() => toast.success("Clock-in rules — opened")}>
              <Settings2 className="h-4 w-4" /> Clock-in rules
            </Button>
          </React.Fragment>
        }
      />

      {/* KPI row — computed from live data */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Present Today"
          value={isLoading ? "—" : presentCount}
          change={1.2}
          changeLabel="vs yesterday"
          icon={UserCheck}
          tone="success"
          trend={[110, 114, 112, 116, 115, 118, 116]}
        />
        <StatCard
          label="Late Arrivals"
          value={isLoading ? "—" : lateCount}
          change={-8}
          changeLabel="vs avg Tue"
          icon={Timer}
          tone="warning"
          trend={[7, 6, 8, 5, 6, 5, 5]}
        />
        <StatCard
          label="On Leave"
          value={isLoading ? "—" : onLeaveCount}
          change={0}
          changeLabel="approved"
          icon={Plane}
          tone="info"
          trend={[3, 4, 3, 4, 4, 3, 4]}
        />
        <StatCard
          label="Absent"
          value={isLoading ? "—" : absentCount}
          icon={UserX}
          tone="destructive"
          footer={
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted-foreground">{isLoading ? "Loading…" : absentCount === 0 ? "No unexcused absences" : `${absentCount} unexcused`}</span>
              <Badge variant="success" dot>All accounted</Badge>
            </div>
          }
        />
      </div>

      <Tabs defaultValue="today" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="today"><Clock className="h-3.5 w-3.5" /> Today</TabsTrigger>
          <TabsTrigger value="live"><Wifi className="h-3.5 w-3.5" /> Live View</TabsTrigger>
          <TabsTrigger value="timesheets"><CalendarDays className="h-3.5 w-3.5" /> Timesheets</TabsTrigger>
          <TabsTrigger value="reports"><Download className="h-3.5 w-3.5" /> Reports</TabsTrigger>
          <TabsTrigger value="exceptions"><AlertTriangle className="h-3.5 w-3.5" /> Exceptions</TabsTrigger>
        </TabsList>

        {/* TODAY */}
        <TabsContent value="today" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Radial + breakdown */}
            <Card>
              <CardHeader>
                <CardTitle>Attendance Rate</CardTitle>
                <CardDescription>Live snapshot · {attendance.length} scheduled</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative mx-auto h-[180px] w-[180px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadialBarChart
                      innerRadius="64%"
                      outerRadius="100%"
                      data={[{ value: 92.8, fill: "oklch(0.62 0.15 150)" }]}
                      startAngle={90}
                      endAngle={-270}
                    >
                      <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                      <RadialBar background={{ fill: "var(--muted)" }} dataKey="value" cornerRadius={20} />
                    </RadialBarChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-semibold tabular-nums text-foreground">92.8%</span>
                    <span className="text-[11px] text-muted-foreground">present & on time</span>
                  </div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {BREAKDOWN.map((b) => (
                    <div key={b.name} className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2">
                      <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: b.fill }} />
                        {b.name}
                      </span>
                      <span className="text-[13px] font-semibold tabular-nums text-foreground">{b.value}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Weekly trend */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex-row items-start justify-between">
                <div>
                  <CardTitle>Weekly Attendance Trend</CardTitle>
                  <CardDescription>Present vs late vs on leave over last 7 days</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="success" dot>Present</Badge>
                  <Badge variant="warning" dot>Late</Badge>
                  <Badge variant="info" dot>On leave</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={WEEKLY_ATTENDANCE} margin={{ left: -20, right: 8, top: 8 }}>
                      <defs>
                        <linearGradient id="presentGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="oklch(0.62 0.15 150)" stopOpacity={0.3} />
                          <stop offset="100%" stopColor="oklch(0.62 0.15 150)" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="lateGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="oklch(0.74 0.16 75)" stopOpacity={0.25} />
                          <stop offset="100%" stopColor="oklch(0.74 0.16 75)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Area type="monotone" dataKey="present" stroke="oklch(0.62 0.15 150)" strokeWidth={2.5} fill="url(#presentGrad)" dot={{ r: 3, fill: "oklch(0.62 0.15 150)" }} activeDot={{ r: 5 }} />
                      <Area type="monotone" dataKey="late" stroke="oklch(0.74 0.16 75)" strokeWidth={2} fill="url(#lateGrad)" dot={{ r: 2.5, fill: "oklch(0.74 0.16 75)" }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Today check-ins DataTable */}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Today&apos;s Check-ins</CardTitle>
                <CardDescription>Live clock-in records · updates every 30s</CardDescription>
              </div>
              <Badge variant="success" dot>{attendance.length} active</Badge>
            </CardHeader>
            <CardContent>
              <TodayCheckInsTable attendance={attendance} isLoading={isLoading} displayName={displayName} displayDept={displayDept} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* LIVE VIEW */}
        <TabsContent value="live" className="space-y-6">
          <LiveClockStrip presentCount={presentCount} lateCount={lateCount} />
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            </div>
          ) : attendance.length === 0 ? (
            <EmptyState
              icon={Wifi}
              title="No live check-ins"
              description="No attendance records for today yet. Check back once employees clock in."
              primaryLabel="Clock-in rules"
              primaryAction={() => toast.success("Clock-in rules — opened")}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {attendance.map((a) => {
                const Src = SOURCE_ICON[a.source];
                return (
                  <Card key={a.id} className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <Avatar name={displayName(a.userId)} size="md" status={a.status === "PRESENT" ? "online" : a.status === "LATE" ? "away" : a.status === "ABSENT" ? "busy" : "offline"} />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-foreground">{displayName(a.userId)}</p>
                          <p className="truncate text-[12px] text-muted-foreground">{displayDept(a.userId)}</p>
                        </div>
                      </div>
                      <Badge variant={STATUS_TONE[a.status]} dot size="sm">{STATUS_LABEL[a.status]}</Badge>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                      <div>
                        <p className="text-[11px] text-muted-foreground">Clock-in</p>
                        <p className="text-[15px] font-semibold tabular-nums text-foreground">{fmtTime(a.checkIn)}</p>
                      </div>
                      <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium", SOURCE_TONE[a.source])}>
                        <Src className="h-3 w-3" />
                        {SOURCE_LABEL[a.source]}
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* TIMESHEETS */}
        <TabsContent value="timesheets" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Weekly Timesheets</CardTitle>
                <CardDescription>Hours worked · pending approval highlighted</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="warning" dot>{attendance.filter((a) => a.approvalStatus === "PENDING").length} pending</Badge>
                <Badge variant="destructive" dot>{attendance.filter((a) => a.approvalStatus === "REJECTED").length} rejected</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <TimesheetsTable attendance={attendance} isLoading={isLoading} displayName={displayName} displayDept={displayDept} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* REPORTS */}
        <TabsContent value="reports" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Attendance by Department</CardTitle>
                <CardDescription>This week · on-time vs late vs absent</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={REPORT_DEPT_DATA} margin={{ left: -20, right: 8, top: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
                      <Tooltip
                        cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                        contentStyle={tooltipStyle}
                      />
                      <Bar dataKey="onTime" name="On-time" stackId="a" fill="oklch(0.62 0.15 150)" radius={[0, 0, 0, 0]} maxBarSize={48} />
                      <Bar dataKey="late" name="Late" stackId="a" fill="oklch(0.74 0.16 75)" maxBarSize={48} />
                      <Bar dataKey="absent" name="Absent" stackId="a" fill="oklch(0.58 0.21 27)" radius={[6, 6, 0, 0]} maxBarSize={48} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Report Snapshots</CardTitle>
                <CardDescription>Saved & scheduled exports</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {[
                  { name: "Monthly attendance summary", date: "Apr 1", size: "1.2 MB", tone: "primary" },
                  { name: "Lateness report — Q1", date: "Apr 1", size: "640 KB", tone: "warning" },
                  { name: "Overtime hours by dept", date: "Mar 31", size: "880 KB", tone: "info" },
                  { name: "Remote vs on-site ratio", date: "Mar 28", size: "412 KB", tone: "success" },
                ].map((r) => (
                  <button key={r.name} className="flex w-full items-center justify-between rounded-lg border border-border bg-card p-3 text-left transition-colors hover:bg-muted/40">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
                      <p className="text-[11px] text-muted-foreground">{r.date} · {r.size}</p>
                    </div>
                    <Download className="h-4 w-4 text-muted-foreground" />
                  </button>
                ))}
                <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={() => quickExport("attendance-report")}>
                  Generate custom report <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* EXCEPTIONS */}
        <TabsContent value="exceptions" className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Attendance Exceptions</CardTitle>
                <CardDescription>Late arrivals, missed punches, early leaves</CardDescription>
              </div>
              <Badge variant="warning" dot>{attendance.filter((a) => a.isLate || a.isEarly).length} pending review</Badge>
            </CardHeader>
            <CardContent>
              <ExceptionsTable attendance={attendance} isLoading={isLoading} displayName={displayName} displayDept={displayDept} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

function LiveClockStrip({ presentCount, lateCount }: { presentCount: number; lateCount: number }) {
  const [now, setNow] = React.useState<Date | null>(null);
  React.useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const timeStr = now ? now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "--:--:--";
  const dateStr = now ? now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "—";
  return (
    <Card className="bg-gradient-to-br from-primary/5 via-card to-card">
      <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[12px] text-muted-foreground">{dateStr}</p>
            <p className="text-2xl font-semibold tabular-nums text-foreground">{timeStr}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5">
            <span className="h-2 w-2 animate-pulse rounded-full bg-success" />
            <span className="text-[12px] font-medium text-foreground">Live</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5">
            <UserCheck className="h-3.5 w-3.5 text-success" />
            <span className="text-[12px] text-muted-foreground">{presentCount} present</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5">
            <Timer className="h-3.5 w-3.5 text-warning" />
            <span className="text-[12px] text-muted-foreground">{lateCount} late</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function TodayCheckInsTable({
  attendance,
  isLoading,
  displayName,
  displayDept,
}: {
  attendance: Attendance[];
  isLoading: boolean;
  displayName: (id: string) => string;
  displayDept: (id: string) => string;
}) {
  const columns: Column<Attendance>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[240px]",
      sortValue: (r) => displayName(r.userId),
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={displayName(r.userId)} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{displayName(r.userId)}</p>
            <p className="truncate text-[12px] text-muted-foreground">{displayDept(r.userId)}</p>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      width: "w-[140px]",
      sortValue: (r) => displayDept(r.userId),
      cell: (r) => (
        <span className="text-[13px] text-muted-foreground">{displayDept(r.userId)}</span>
      ),
    },
    {
      key: "checkIn",
      header: "Check-in",
      width: "w-[110px]",
      align: "center",
      sortValue: (r) => r.checkIn ?? "",
      cell: (r) => <span className="text-[13px] font-medium tabular-nums text-foreground">{fmtTime(r.checkIn)}</span>,
    },
    {
      key: "checkOut",
      header: "Check-out",
      width: "w-[110px]",
      align: "center",
      cell: (r) =>
        r.checkOut ? (
          <span className="text-[13px] tabular-nums text-foreground">{fmtTime(r.checkOut)}</span>
        ) : (
          <span className="text-[12px] text-muted-foreground">— active —</span>
        ),
    },
    {
      key: "status",
      header: "Status",
      width: "w-[120px]",
      sortValue: (r) => r.status,
      cell: (r) => (
        <Badge variant={STATUS_TONE[r.status]} dot size="sm">{STATUS_LABEL[r.status]}</Badge>
      ),
    },
    {
      key: "totalHours",
      header: "Total Hrs",
      width: "w-[90px]",
      align: "right",
      sortValue: (r) => r.totalHours ?? 0,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{r.totalHours ? `${r.totalHours.toFixed(1)}h` : "in progress"}</span>,
    },
    {
      key: "overtimeHours",
      header: "OT Hrs",
      width: "w-[80px]",
      align: "right",
      sortValue: (r) => r.overtimeHours ?? 0,
      cell: (r) => (
        <span className={cn("text-[13px] tabular-nums", (r.overtimeHours ?? 0) > 0 ? "text-warning font-medium" : "text-muted-foreground")}>
          {(r.overtimeHours ?? 0).toFixed(1)}h
        </span>
      ),
    },
    {
      key: "flags",
      header: "Flags",
      width: "w-[170px]",
      sortValue: (r) => `${r.isLate ? 1 : 0}${r.isEarly ? 1 : 0}${r.isRemote ? 1 : 0}`,
      cell: (r) => (
        <div className="flex flex-wrap items-center gap-1">
          {r.isLate && <Badge variant="warning" size="sm">Late</Badge>}
          {r.isEarly && <Badge variant="info" size="sm">Early out</Badge>}
          {r.isRemote && <Badge variant="secondary" size="sm">Remote</Badge>}
          {!r.isLate && !r.isEarly && !r.isRemote && (
            <span className="text-[12px] text-muted-foreground">—</span>
          )}
        </div>
      ),
    },
    {
      key: "source",
      header: "Source",
      width: "w-[120px]",
      sortValue: (r) => r.source,
      cell: (r) => {
        const Src = SOURCE_ICON[r.source];
        return (
          <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium", SOURCE_TONE[r.source])}>
            <Src className="h-3 w-3" />
            {SOURCE_LABEL[r.source]}
          </span>
        );
      },
    },
    {
      key: "approvalStatus",
      header: "Approval",
      width: "w-[120px]",
      sortValue: (r) => r.approvalStatus,
      cell: (r) => {
        const tone = r.approvalStatus === "APPROVED" ? "success" : r.approvalStatus === "PENDING" ? "warning" : "destructive";
        const label = r.approvalStatus === "APPROVED" ? "Approved" : r.approvalStatus === "PENDING" ? "Pending" : "Rejected";
        return <Badge variant={tone} dot size="sm">{label}</Badge>;
      },
    },
    {
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="attendance"
            id={r.id}
            name={displayName(r.userId)}
            editActionId="create-attendance"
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

  if (attendance.length === 0) {
    return (
      <EmptyState
        icon={Clock}
        title="No check-ins today"
        description="Once employees start clocking in, their attendance records will appear here."
        primaryLabel="Clock-in rules"
        primaryAction={() => toast.success("Clock-in rules — opened")}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={attendance}
      getRowId={(r) => r.id}
      searchKeys={["userId", "status", "source", "approvalStatus"]}
      searchPlaceholder="Search check-ins..."
      defaultSort={{ key: "checkIn", dir: "asc" }}
      pageSize={10}
      bulkActions={[
        { label: "Export", icon: Download, onClick: () => quickExport("check-ins") },
        { label: "Notify", icon: Clock, onClick: (sel) => toast.success(`Notified ${sel.length} employees`), variant: "outline" },
      ]}
    />
  );
}

function TimesheetsTable({
  attendance,
  isLoading,
  displayName,
  displayDept,
}: {
  attendance: Attendance[];
  isLoading: boolean;
  displayName: (id: string) => string;
  displayDept: (id: string) => string;
}) {
  const columns: Column<Attendance>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[240px]",
      sortValue: (r) => displayName(r.userId),
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={displayName(r.userId)} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{displayName(r.userId)}</p>
            <p className="truncate text-[12px] text-muted-foreground">{displayDept(r.userId)} · {fmtDate(r.date)}</p>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      width: "w-[130px]",
      sortValue: (r) => displayDept(r.userId),
      cell: (r) => <span className="text-[13px] text-muted-foreground">{displayDept(r.userId)}</span>,
    },
    {
      key: "regular",
      header: "Regular",
      width: "w-[100px]",
      align: "right",
      sortValue: (r) => r.regularHours ?? 0,
      cell: (r) => <span className="text-[13px] tabular-nums text-foreground">{(r.regularHours ?? 0).toFixed(1)}h</span>,
    },
    {
      key: "overtime",
      header: "Overtime",
      width: "w-[100px]",
      align: "right",
      sortValue: (r) => r.overtimeHours ?? 0,
      cell: (r) => (
        <span className={cn("text-[13px] tabular-nums", (r.overtimeHours ?? 0) > 0 ? "text-warning font-medium" : "text-muted-foreground")}>
          {(r.overtimeHours ?? 0).toFixed(1)}h
        </span>
      ),
    },
    {
      key: "total",
      header: "Total",
      width: "w-[100px]",
      align: "right",
      sortValue: (r) => r.totalHours ?? 0,
      cell: (r) => <span className="text-[13px] font-semibold tabular-nums text-foreground">{(r.totalHours ?? 0).toFixed(1)}h</span>,
    },
    {
      key: "approval",
      header: "Approval",
      width: "w-[120px]",
      sortValue: (r) => r.approvalStatus,
      cell: (r) => {
        const tone = r.approvalStatus === "APPROVED" ? "success" : r.approvalStatus === "PENDING" ? "warning" : "destructive";
        const label = r.approvalStatus === "APPROVED" ? "Approved" : r.approvalStatus === "PENDING" ? "Pending" : "Rejected";
        return <Badge variant={tone} dot size="sm">{label}</Badge>;
      },
    },
    {
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="attendance"
            id={r.id}
            name={displayName(r.userId)}
            editActionId="create-attendance"
            approveStatus="APPROVED"
            rejectStatus="REJECTED"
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

  if (attendance.length === 0) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No timesheets yet"
        description="Timesheet entries will appear here once attendance records are processed."
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={attendance}
      getRowId={(r) => r.id}
      searchKeys={["userId", "approvalStatus"]}
      searchPlaceholder="Search timesheets..."
      defaultSort={{ key: "total", dir: "desc" }}
      pageSize={8}
      bulkActions={[
        { label: "Approve", icon: CheckCircle2, onClick: (sel) => toast.success(`${sel.length} timesheets approved`) },
        { label: "Reject", icon: AlertTriangle, onClick: (sel) => openConfirm({ title: `Reject ${sel.length} timesheet${sel.length > 1 ? "s" : ""}?`, tone: "destructive", onConfirm: () => toast.success("Rejected") }), variant: "destructive" },
        { label: "Export", icon: Download, onClick: () => quickExport("timesheets"), variant: "outline" },
      ]}
    />
  );
}

function ExceptionsTable({
  attendance,
  isLoading,
  displayName,
  displayDept,
}: {
  attendance: Attendance[];
  isLoading: boolean;
  displayName: (id: string) => string;
  displayDept: (id: string) => string;
}) {
  // Derive "exceptions" from attendance: rows where isLate, isEarly, or no checkOut
  const exceptions = React.useMemo(
    () => attendance.filter((a) => a.isLate || a.isEarly || (!a.checkOut && !!a.checkIn)),
    [attendance],
  );

  const columns: Column<Attendance>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (r) => displayName(r.userId),
      cell: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={displayName(r.userId)} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{displayName(r.userId)}</p>
            <p className="truncate text-[12px] text-muted-foreground">{displayDept(r.userId)}</p>
          </div>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      width: "w-[100px]",
      sortValue: (r) => r.date,
      cell: (r) => <span className="text-[13px] tabular-nums text-muted-foreground">{fmtDate(r.date)}</span>,
    },
    {
      key: "type",
      header: "Type",
      width: "w-[150px]",
      sortValue: (r) => (r.isLate ? "Late Arrival" : r.isEarly ? "Early Leave" : "Missed Punch"),
      cell: (r) => {
        const type = r.isLate ? "Late Arrival" : r.isEarly ? "Early Leave" : "Missed Punch";
        const tone = type === "Late Arrival" ? "warning" : type === "Missed Punch" ? "destructive" : "info";
        return <Badge variant={tone} size="sm">{type}</Badge>;
      },
    },
    {
      key: "reason",
      header: "Reason",
      width: "min-w-[280px]",
      cell: (r) => <span className="text-[13px] text-foreground">{r.notes ?? r.validationNotes ?? "—"}</span>,
    },
    {
      key: "status",
      header: "Status",
      width: "w-[120px]",
      sortValue: (r) => r.approvalStatus,
      cell: (r) => {
        const tone = r.approvalStatus === "PENDING" ? "warning" : "success";
        const label = r.approvalStatus === "APPROVED" ? "Resolved" : "Pending";
        return <Badge variant={tone} dot size="sm">{label}</Badge>;
      },
    },
    {
      key: "actions",
      header: "",
      width: "w-[56px]",
      align: "center",
      hideable: false,
      cell: (r) => (
        <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
          <EntityRowActions
            entity="attendance"
            id={r.id}
            name={displayName(r.userId)}
            editActionId="create-attendance"
            approveStatus="APPROVED"
            rejectStatus="REJECTED"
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

  if (exceptions.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="No exceptions today"
        description="Everyone clocked in on time. Beautiful."
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={exceptions}
      getRowId={(r) => r.id}
      searchKeys={["userId", "notes", "validationNotes"]}
      searchPlaceholder="Search exceptions..."
      defaultSort={{ key: "date", dir: "desc" }}
      pageSize={8}
      bulkActions={[
        { label: "Resolve", icon: CheckCircle2, onClick: (sel) => toast.success(`${sel.length} resolved`) },
        { label: "Escalate", icon: AlertTriangle, onClick: (sel) => toast.success(`${sel.length} escalated`), variant: "outline" },
      ]}
    />
  );
}
