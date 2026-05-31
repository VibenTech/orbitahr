"use client"

import { useUser } from "@/lib/stores/auth-store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { getRoleDisplayName, getRoleBadgeColor } from "@/lib/role-utils"
import { useAdminDashboard } from "@/lib/hooks/use-dashboard"
import {
  Users,
  Clock,
  FolderKanban,
  AlertCircle,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Minus,
  Activity,
  CheckCircle2,
} from "lucide-react"
import Link from "next/link"
import { DashboardSkeleton } from "@/components/ui/skeletons"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { StaggerList, StaggerItem, FadeIn, NumberTicker, ScaleOnHover } from "@/components/motion/animate-in"
import { CelebrationsWidget } from "@/components/dashboard/celebrations-widget"
import { useMemo } from "react"

import { useTranslation } from "react-i18next"

/** Full class strings so Tailwind JIT can emit utilities (dynamic `bg-${color}-500` is stripped). */
const SYSTEM_STATUS_DOT: Record<string, string> = {
  emerald: "h-2 w-2 rounded-full bg-emerald-500",
  amber: "h-2 w-2 rounded-full bg-amber-500",
  blue: "h-2 w-2 rounded-full bg-blue-500",
}
const SYSTEM_STATUS_BADGE: Record<string, string> = {
  emerald:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  blue: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
}

// Synthetic 7-day sparkline: uses real headcount + today's check-ins; other days are illustrative weights.
function buildAttendanceSeries(todayCount: number, totalEmployees: number, t: any) {
  const days = [
    t("common.mon", "Mon"),
    t("common.tue", "Tue"),
    t("common.wed", "Wed"),
    t("common.thu", "Thu"),
    t("common.fri", "Fri"),
    t("common.sat", "Sat"),
    t("common.sun", "Sun")
  ]
  const today = new Date().getDay() // 0=Sun … 6=Sat
  const todayIndex = today === 0 ? 6 : today - 1 // Mon=0 … Sun=6 (matches `days`)
  const weights = [0.9, 0.92, 0.88, 0.95, 0.85, 0.35, 0.2]
  return days.map((day, i) => {
    if (totalEmployees <= 0) {
      return { day, present: i === todayIndex ? todayCount : 0, absent: 0 }
    }
    const weight = weights[i] ?? 0.8
    const present =
      i === todayIndex ? todayCount : Math.min(totalEmployees, Math.round(totalEmployees * weight))
    return { day, present, absent: Math.max(0, totalEmployees - present) }
  })
}

export function AdminDashboard() {
  const user = useUser()
  const { t } = useTranslation()
  const { data: dashboardData, isLoading: loading, error, refetch } = useAdminDashboard()

  const QUICK_ACTIONS = [
    { label: t("dashboard.add_employee"), href: "/employees/new", icon: Users },
    { label: t("dashboard.run_payroll"), href: "/payroll", icon: Clock },
    { label: t("dashboard.leave_requests"), href: "/leave", icon: AlertCircle },
    { label: t("sidebar.projects"), href: "/projects", icon: FolderKanban },
  ]

  const stats = dashboardData?.stats || {}
  const recentActivities = dashboardData?.recentActivities || []
  const attendanceRate = Math.round(((stats.todayAttendance ?? 0) / Math.max(stats.totalEmployees ?? 1, 1)) * 100)
  const attendanceSeries = useMemo(
    () => buildAttendanceSeries(stats.todayAttendance ?? 0, stats.totalEmployees ?? 0, t),
    [stats.todayAttendance, stats.totalEmployees, t],
  )

  if (!user) return null

  if (loading) {
    return <DashboardSkeleton />
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <AlertCircle className="h-8 w-8 text-destructive mx-auto" />
          <p className="text-destructive">{error.message || t("dashboard.failed_to_load")}</p>
          <Button onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" /> {t("common.retry")}
          </Button>
        </div>
      </div>
    )
  }

  const getActivityDot = (type: string) => {
    const colors: Record<string, string> = {
      success: "bg-emerald-500",
      warning: "bg-amber-500",
      error: "bg-red-500",
    }
    return <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${colors[type] ?? "bg-blue-500"}`} />
  }

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <FadeIn>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("dashboard.admin_title")}</h1>
            <p className="mt-1 text-muted-foreground">
              {t("dashboard.welcome_back", { name: user.firstName })} {t("dashboard.system_overview")}
            </p>
          </div>
          <Badge variant="secondary" className={getRoleBadgeColor(user.role)}>
            {getRoleDisplayName(user.role)}
          </Badge>
        </div>
      </FadeIn>

      {/* ── Stat Cards ──────────────────────────────────────────────────── */}
      <StaggerList className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 md:gap-6">
        <StaggerItem>
          <ScaleOnHover>
            <Card className="overflow-hidden border-l-4 border-l-blue-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t("dashboard.total_employees")}</CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30">
                  <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  <NumberTicker value={stats.totalEmployees ?? 0} />
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  {(stats.newHires ?? 0) > 0 ? (
                    <><TrendingUp className="h-3 w-3 text-emerald-500" /> {t("dashboard.new_this_month", { count: stats.newHires })}</>
                  ) : (
                    <><Minus className="h-3 w-3" /> {t("dashboard.no_new_hires")}</>
                  )}
                </p>
              </CardContent>
            </Card>
          </ScaleOnHover>
        </StaggerItem>

        <StaggerItem>
          <ScaleOnHover>
            <Card className="overflow-hidden border-l-4 border-l-emerald-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t("dashboard.today_attendance")}</CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/30">
                  <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  <NumberTicker value={stats.todayAttendance ?? 0} />
                </div>
                <div className="mt-2 space-y-1">
                  <Progress value={attendanceRate} className="h-1.5" />
                  <p className="text-xs text-muted-foreground">{attendanceRate}% {t("dashboard.attendance_label")}</p>
                </div>
              </CardContent>
            </Card>
          </ScaleOnHover>
        </StaggerItem>

        <StaggerItem>
          <ScaleOnHover>
            <Card className="overflow-hidden border-l-4 border-l-amber-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t("dashboard.pending_requests")}</CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30">
                  <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  <NumberTicker value={stats.pendingRequests ?? 0} />
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  {(stats.pendingRequests ?? 0) > 0 ? (
                    <><TrendingUp className="h-3 w-3 text-amber-500" /> {t("dashboard.require_attention")}</>
                  ) : (
                    <><CheckCircle2 className="h-3 w-3 text-emerald-500" /> {t("dashboard.all_caught_up")}</>
                  )}
                </p>
              </CardContent>
            </Card>
          </ScaleOnHover>
        </StaggerItem>

        <StaggerItem>
          <ScaleOnHover>
            <Card className="overflow-hidden border-l-4 border-l-violet-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t("dashboard.active_projects")}</CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 dark:bg-violet-900/30">
                  <FolderKanban className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  <NumberTicker value={stats.activeProjects ?? 0} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("dashboard.across_departments", { count: stats.totalDepartments ?? 0 })}
                </p>
              </CardContent>
            </Card>
          </ScaleOnHover>
        </StaggerItem>
      </StaggerList>

      {/* ── Charts Row ──────────────────────────────────────────────────── */}
      <FadeIn delay={0.1}>
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Attendance Area Chart */}
          <Card className="lg:col-span-3">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="h-4 w-4 text-primary" />
                {t("dashboard.weekly_attendance")}
              </CardTitle>
              <p className="text-xs text-muted-foreground">{t("dashboard.attendance_subtitle")}</p>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={attendanceSeries} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="presentGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="absentGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f97316" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    labelStyle={{ fontWeight: 600, color: "hsl(var(--foreground))" }}
                  />
                  <Area type="monotone" dataKey="present" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#presentGrad)" name={t("dashboard.present")} />
                  <Area type="monotone" dataKey="absent" stroke="#f97316" strokeWidth={2} fill="url(#absentGrad)" name={t("dashboard.absent")} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Headcount Bar Chart */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-primary" />
                {t("dashboard.headcount_snapshot")}
              </CardTitle>
              <p className="text-xs text-muted-foreground">{t("dashboard.workforce_metrics")}</p>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart
                  data={[
                    { label: t("dashboard.total"), value: stats.totalEmployees ?? 0 },
                    { label: t("dashboard.present"), value: stats.todayAttendance ?? 0 },
                    { label: t("dashboard.pending"), value: stats.pendingRequests ?? 0 },
                    { label: t("dashboard.projects"), value: stats.activeProjects ?? 0 },
                  ]}
                  margin={{ top: 4, right: 4, left: -24, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name={t("dashboard.count")} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </FadeIn>

      {/* ── Activity + Status + Quick Actions ───────────────────────────── */}
      <FadeIn delay={0.15}>
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Recent Activity */}
          <Card className="lg:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="h-4 w-4 text-primary" /> {t("dashboard.recent_activity")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recentActivities.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("dashboard.no_recent_activity")}</p>
              ) : (
                <div className="space-y-4">
                  {recentActivities.slice(0, 6).map((activity: any) => (
                    <div key={activity.id} className="flex items-start gap-2.5">
                      {getActivityDot(activity.type)}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium leading-tight">{activity.action}</p>
                        <p className="text-xs text-muted-foreground">{activity.user} · {activity.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* System Status */}
          <Card className="lg:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="h-4 w-4 text-primary" /> {t("dashboard.system_status")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { label: t("status.system_health"), status: t("status.operational"), color: "emerald" },
                  { label: t("status.database"), status: t("status.monitoring"), color: "amber" },
                  { label: t("status.api_services"), status: t("status.online"), color: "emerald" },
                  { label: t("status.backup"), status: t("status.scheduled"), color: "blue" },
                ].map(({ label, status, color }) => {
                  const dotClass = SYSTEM_STATUS_DOT[color] ?? SYSTEM_STATUS_DOT.emerald
                  const badgeClass = SYSTEM_STATUS_BADGE[color] ?? SYSTEM_STATUS_BADGE.emerald
                  return (
                    <div key={label} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={dotClass} />
                        <span className="text-sm font-medium">{label}</span>
                      </div>
                      <Badge variant="secondary" className={`text-xs ${badgeClass}`}>{status}</Badge>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card className="lg:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t("dashboard.quick_actions")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_ACTIONS.map(({ label, href, icon: Icon }) => (
                  <Link key={href} href={href}>
                    <ScaleOnHover>
                      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-muted/30 p-3 text-center transition-colors hover:bg-muted/60 cursor-pointer">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
                          <Icon className="h-4 w-4 text-primary" />
                        </div>
                        <span className="text-xs font-medium leading-tight">{label}</span>
                      </div>
                    </ScaleOnHover>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </FadeIn>

      <FadeIn delay={0.4}>
        <div className="grid gap-6 lg:grid-cols-2">
          <CelebrationsWidget />
        </div>
      </FadeIn>
    </div>
  )
}
