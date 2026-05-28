"use client"

import { useEffect, useMemo, useState } from "react"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { motion } from "framer-motion"
import {
  Activity,
  Banknote,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Minus,
  RefreshCw,
  Users,
} from "lucide-react"
import { useTranslation } from "react-i18next"

// ── Types ─────────────────────────────────────────────────────────────────────

interface PayrollDeptRow {
  departmentId: string | null
  departmentName: string
  totalNet: number
  employeeCount: number
}

interface AnalyticsData {
  leaveUtilization?: {
    year: number
    totalApprovedDays: number
    totalAllocatedDays: number
    utilizationRate?: number | null
  }
  projectCompletionRate?: { completed: number; total: number; rate?: number | null }
  payrollCostByDepartment?: PayrollDeptRow[]
  attendanceHeatmap?: { date: string; present: number; absent: number; late: number }[]
  headcountTrend?: { month: string; activeUsers: number }[]
}

// ── Palette ───────────────────────────────────────────────────────────────────

const PALETTE = [
  "#6366f1", "#8b5cf6", "#ec4899", "#f97316",
  "#14b8a6", "#3b82f6", "#ef4444", "#84cc16",
]
const PRIMARY = "#6366f1"
const EMERALD = "#10b981"
const AMBER   = "#f59e0b"

// ── Animation variants ────────────────────────────────────────────────────────

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.07, duration: 0.45, ease: [0.22, 1, 0.36, 1] as const },
  }),
}

// ── Animated counter ──────────────────────────────────────────────────────────

function CountUp({ to, prefix = "", suffix = "", decimals = 0 }: {
  to: number; prefix?: string; suffix?: string; decimals?: number
}) {
  const [val, setVal] = useState(0)
  useEffect(() => {
    if (!to) { setVal(0); return }
    const duration = 1400
    const startTime = Date.now()
    const tick = () => {
      const p = Math.min((Date.now() - startTime) / duration, 1)
      const eased = 1 - Math.pow(1 - p, 3)
      setVal(to * eased)
      if (p < 1) requestAnimationFrame(tick)
      else setVal(to)
    }
    requestAnimationFrame(tick)
  }, [to])
  const display = decimals ? val.toFixed(decimals) : Math.round(val).toLocaleString()
  return <span>{prefix}{display}{suffix}</span>
}

// ── SVG ring chart ────────────────────────────────────────────────────────────

function RingChart({ pct, color, size = 88 }: { pct: number; color: string; size?: number }) {
  const r = (size - 12) / 2
  const circ = 2 * Math.PI * r
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={8} className="stroke-muted/30" />
      <motion.circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none" strokeWidth={8} stroke={color} strokeLinecap="round"
        strokeDasharray={circ}
        initial={{ strokeDashoffset: circ }}
        animate={{ strokeDashoffset: circ - (Math.min(pct, 100) / 100) * circ }}
        transition={{ duration: 1.4, ease: [0.25, 0.46, 0.45, 0.94] as const }}
      />
    </svg>
  )
}

// ── Custom recharts tooltip ───────────────────────────────────────────────────

function ChartTooltip({ active, payload, label, currency = false }: {
  active?: boolean; payload?: { name: string; value: number; color?: string; fill?: string }[]; label?: string; currency?: boolean
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-border bg-popover/95 backdrop-blur px-3.5 py-2.5 shadow-lg text-sm">
      {label && <p className="font-semibold text-foreground mb-1.5">{label}</p>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: p.color ?? p.fill }} />
          <span className="text-muted-foreground">{p.name}:</span>
          <span className="font-medium text-foreground">
            {currency ? `$${Number(p.value).toLocaleString()}` : p.value?.toLocaleString?.() ?? p.value}
          </span>
        </div>
      ))}
    </div>
  )
}

// ── Skeleton helpers ──────────────────────────────────────────────────────────

function Skel({ className }: { className?: string }) {
  return <div className={`rounded-md bg-muted/60 animate-pulse ${className ?? ""}`} />
}

function StatSkeleton() {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-3 flex-1">
            <Skel className="h-3 w-24" />
            <Skel className="h-8 w-32" />
            <Skel className="h-2.5 w-20" />
          </div>
          <Skel className="h-12 w-12 rounded-xl" />
        </div>
      </CardContent>
    </Card>
  )
}

// ── KPI stat card ─────────────────────────────────────────────────────────────

function StatCard({ label, value, sub, icon: Icon, color, prefix, suffix, decimals, trend, index }: {
  label: string; value: number; sub?: string; icon: React.ElementType
  color: string; prefix?: string; suffix?: string; decimals?: number; trend?: number; index?: number
}) {
  const { t } = useTranslation()
  return (
    <motion.div custom={index} variants={fadeUp} initial="hidden" animate="visible">
      <Card className="overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest mb-2">{label}</p>
              <p className="text-3xl font-bold tracking-tight text-foreground leading-none">
                <CountUp to={value} prefix={prefix} suffix={suffix} decimals={decimals} />
              </p>
              {sub && <p className="text-xs text-muted-foreground mt-2">{sub}</p>}
              {trend !== undefined && (
                <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${
                  trend > 0 ? "text-emerald-600" : trend < 0 ? "text-destructive" : "text-muted-foreground"
                }`}>
                  {trend > 0 ? <ChevronUp className="h-3 w-3" /> : trend < 0 ? <ChevronDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                  {t("analytics.vsPrevMonth", {
                    value: trend > 0 ? `+${trend}` : trend === 0 ? t("analytics.noChange") : trend,
                  })}
                </div>
              )}
            </div>
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl" style={{ background: `${color}18` }}>
              <Icon className="h-6 w-6" style={{ color }} />
            </div>
          </div>
        </CardContent>
        <div className="h-1 w-full" style={{ background: `linear-gradient(to right, ${color}50, ${color})` }} />
      </Card>
    </motion.div>
  )
}

// ── Attendance heatmap (GitHub-style) ─────────────────────────────────────────

function AttendanceHeatmap({ data }: { data: { date: string; present: number; absent: number; late: number }[] }) {
  const { t, i18n } = useTranslation()
  const today = new Date()
  const WEEKS = 15

  const cells = useMemo(() => {
    const arr: ({ date: string; present: number; absent: number; late: number } | null)[] = []
    for (let w = WEEKS - 1; w >= 0; w--) {
      for (let d = 0; d < 7; d++) {
        const dt = new Date(today)
        dt.setDate(today.getDate() - w * 7 - (6 - d))
        if (dt > today) { arr.push(null); continue }
        const key = dt.toISOString().slice(0, 10)
        arr.push(data.find((r) => r.date === key) ?? { date: key, present: 0, absent: 0, late: 0 })
      }
    }
    return arr
  }, [data])

  const maxTotal = Math.max(1, ...data.map((r) => r.present + r.absent + r.late))

  const DAYS = useMemo(() => {
    const days = []
    const baseDate = new Date(2024, 0, 1) // A Monday
    for (let i = 0; i < 7; i++) {
      const d = new Date(baseDate)
      d.setDate(baseDate.getDate() + i)
      days.push(d.toLocaleDateString(i18n.language, { weekday: "short" }))
    }
    return days
  }, [i18n.language])

  const monthLabels = useMemo(() => {
    const labels: { label: string; col: number }[] = []
    for (let w = 0; w < WEEKS; w++) {
      const dt = new Date(today)
      dt.setDate(today.getDate() - (WEEKS - 1 - w) * 7)
      if (w === 0 || dt.getDate() <= 7) {
        labels.push({ label: dt.toLocaleDateString(i18n.language, { month: "short" }), col: w })
      }
    }
    return labels
  }, [i18n.language])

  return (
    <div className="space-y-2 min-w-[520px]">
      {/* Month row */}
      <div className="flex gap-1 pl-9">
        {Array.from({ length: WEEKS }, (_, w) => {
          const ml = monthLabels.find((m) => m.col === w)
          return <div key={w} className="flex-1 text-[10px] text-muted-foreground">{ml?.label ?? ""}</div>
        })}
      </div>

      {/* Day labels + grid */}
      <div className="flex gap-1">
        <div className="flex flex-col gap-1 pr-2">
          {DAYS.map((d) => (
            <div key={d} className="h-4 w-7 text-[10px] text-muted-foreground flex items-center justify-end">
              {d}
            </div>
          ))}
        </div>
        <div className="flex gap-1 flex-1">
          {Array.from({ length: WEEKS }, (_, w) => (
            <div key={w} className="flex flex-col gap-1 flex-1">
              {Array.from({ length: 7 }, (_, d) => {
                const cell = cells[w * 7 + d]
                if (!cell) return <div key={d} className="h-4 rounded-sm" />
                const total = cell.present + cell.absent + cell.late
                const intensity = total === 0 ? 0 : (cell.present + cell.late * 0.5) / maxTotal
                return (
                  <motion.div
                    key={d}
                    title={`${cell.date}: ${cell.present} ${t("analytics.present").toLowerCase()} · ${cell.late} ${t("analytics.late").toLowerCase()} · ${cell.absent} ${t("analytics.absent").toLowerCase()}`}
                    className="h-4 rounded-sm border border-border/20 cursor-default"
                    style={{
                      backgroundColor: total === 0
                        ? "hsl(var(--muted)/0.4)"
                        : `rgba(99,102,241,${0.12 + intensity * 0.88})`,
                    }}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: (w * 7 + d) * 0.003, duration: 0.18 }}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-2 justify-end text-[10px] text-muted-foreground pt-1">
        <span>{t("analytics.less")}</span>
        {[0, 0.25, 0.5, 0.75, 1].map((v, i) => (
          <div key={i} className="h-3 w-3 rounded-sm" style={{
            background: v === 0 ? "hsl(var(--muted)/0.4)" : `rgba(99,102,241,${0.12 + v * 0.88})`,
          }} />
        ))}
        <span>{t("analytics.more")}</span>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

function AnalyticsContent() {
  const { t } = useTranslation()
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = (silent = false) => {
    if (!silent) setLoading(true)
    else setRefreshing(true)
    setError(null)
    void apiClient
      .getAnalyticsSummary()
      .then((r) => {
        if (r.success) setData(r.data as AnalyticsData)
        else setError(r.message || t("analytics.loadFailed"))
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => { setLoading(false); setRefreshing(false) })
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [])

  // Derived values
  const headcount   = useMemo(() => data?.headcountTrend ?? [], [data])
  const currentHc   = headcount[headcount.length - 1]?.activeUsers ?? 0
  const prevHc      = headcount[headcount.length - 2]?.activeUsers ?? 0
  const hcTrend     = currentHc - prevHc
  const leaveRate   = data?.leaveUtilization?.utilizationRate ?? 0
  const projRate    = data?.projectCompletionRate?.rate ?? 0
  const totalPayroll = useMemo(
    () => (data?.payrollCostByDepartment ?? []).reduce((s, r) => s + r.totalNet, 0),
    [data],
  )
  const deptPayroll = useMemo(
    () => [...(data?.payrollCostByDepartment ?? [])].sort((a, b) => b.totalNet - a.totalNet).slice(0, 8),
    [data],
  )
  const headcountChart = useMemo(
    () => headcount.map((h) => ({ month: h.month.slice(5), Employees: h.activeUsers })),
    [headcount],
  )
  const heatmapData = useMemo(() => data?.attendanceHeatmap ?? [], [data])
  const attSummary = useMemo(() => ({
    present: heatmapData.reduce((s, r) => s + r.present, 0),
    absent:  heatmapData.reduce((s, r) => s + r.absent, 0),
    late:    heatmapData.reduce((s, r) => s + r.late, 0),
  }), [heatmapData])

  // Loading skeleton
  if (loading) {
    return (
      <div className="container max-w-7xl py-8 space-y-6">
        <div className="flex items-center justify-between"><Skel className="h-8 w-32" /><Skel className="h-9 w-40" /></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0,1,2,3].map((i) => <StatSkeleton key={i} />)}</div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2"><CardContent className="p-6"><Skel className="h-64 w-full" /></CardContent></Card>
          <Card><CardContent className="p-6"><Skel className="h-64 w-full" /></CardContent></Card>
        </div>
        <div className="grid gap-4 lg:grid-cols-5">
          <Card className="lg:col-span-3"><CardContent className="p-6"><Skel className="h-56 w-full" /></CardContent></Card>
          <Card className="lg:col-span-2"><CardContent className="p-6"><Skel className="h-56 w-full" /></CardContent></Card>
        </div>
        <Card><CardContent className="p-6"><Skel className="h-36 w-full" /></CardContent></Card>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container max-w-7xl py-8">
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <Activity className="h-8 w-8 text-destructive" />
          </div>
          <p className="font-semibold text-lg">{t("analytics.loadFailed")}</p>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button onClick={() => load()}>{t("analytics.tryAgain")}</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="container max-w-7xl py-8 space-y-6">
      {/* Header */}
      <motion.div variants={fadeUp} initial="hidden" animate="visible" className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("analytics.title")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("analytics.subtitle", { year: data?.leaveUtilization?.year ?? new Date().getFullYear() })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => load(true)} disabled={refreshing} title={t("analytics.refresh")}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={apiClient.getAnalyticsExportUrl("csv")}><Download className="h-4 w-4 mr-2" />{t("analytics.exportCsv")}</a>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={apiClient.getAnalyticsExportUrl("pdf")}><Download className="h-4 w-4 mr-2" />{t("analytics.exportPdf")}</a>
          </Button>
        </div>
      </motion.div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard index={0} label={t("analytics.headcount")} value={currentHc} icon={Users} color={PRIMARY} trend={hcTrend}
          sub={t("analytics.headcountSub", { count: headcount.length })} />
        <StatCard index={1} label={t("analytics.leaveUtil")} value={leaveRate ?? 0} suffix="%" decimals={1}
          icon={CalendarDays} color={AMBER}
          sub={t("analytics.leaveUtilSub", { approved: data?.leaveUtilization?.totalApprovedDays ?? 0, allocated: data?.leaveUtilization?.totalAllocatedDays ?? 0 })} />
        <StatCard index={2} label={t("analytics.projectCompletion")} value={projRate ?? 0} suffix="%" decimals={1}
          icon={CheckCircle2} color={EMERALD}
          sub={t("analytics.projectCompletionSub", { completed: data?.projectCompletionRate?.completed ?? 0, total: data?.projectCompletionRate?.total ?? 0 })} />
        <StatCard index={3} label={t("analytics.payrollSpend")} value={totalPayroll} prefix="$"
          icon={Banknote} color="#ec4899"
          sub={deptPayroll.length === 1 ? t("analytics.payrollSpendSub", { count: deptPayroll.length }) : t("analytics.payrollSpendSubPlural", { count: deptPayroll.length })} />
      </div>

      {/* Headcount trend + rings */}
      <div className="grid gap-4 lg:grid-cols-3">
        <motion.div custom={4} variants={fadeUp} initial="hidden" animate="visible" className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">{t("analytics.headcountTrend")}</CardTitle>
                  <CardDescription>{t("analytics.headcountTrendDesc")}</CardDescription>
                </div>
                <Badge variant="secondary">{t("analytics.months", { count: headcount.length })}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={headcountChart} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
                  <defs>
                    <linearGradient id="hcGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor={PRIMARY} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={PRIMARY} stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ stroke: `${PRIMARY}30`, strokeWidth: 2 }} />
                  <Area type="monotone" dataKey="Employees" stroke={PRIMARY} strokeWidth={2.5}
                    fill="url(#hcGrad)" dot={false}
                    activeDot={{ r: 5, fill: PRIMARY, stroke: "hsl(var(--background))", strokeWidth: 2 }}
                    isAnimationActive animationDuration={1200} animationEasing="ease-out" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div custom={5} variants={fadeUp} initial="hidden" animate="visible">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t("analytics.utilizationRates")}</CardTitle>
              <CardDescription>{t("analytics.utilizationRatesDesc")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 pt-2">
              {/* Leave ring */}
              <div className="flex items-center gap-4">
                <div className="relative flex-shrink-0">
                  <RingChart pct={leaveRate ?? 0} color={AMBER} size={88} />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-sm font-bold"><CountUp to={leaveRate ?? 0} suffix="%" /></span>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold">{t("analytics.leave")}</p>
                  <p className="text-xs text-muted-foreground">{t("analytics.approved", { count: data?.leaveUtilization?.totalApprovedDays ?? 0 })}</p>
                  <p className="text-xs text-muted-foreground">{t("analytics.allocated", { count: data?.leaveUtilization?.totalAllocatedDays ?? 0 })}</p>
                  <Badge className="mt-1.5 text-[10px] px-1.5" style={{ background: `${AMBER}18`, color: AMBER, border: "none" }}>
                    {t("analytics.fy", { year: data?.leaveUtilization?.year })}
                  </Badge>
                </div>
              </div>
              <div className="h-px bg-border" />
              {/* Project ring */}
              <div className="flex items-center gap-4">
                <div className="relative flex-shrink-0">
                  <RingChart pct={projRate ?? 0} color={EMERALD} size={88} />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-sm font-bold"><CountUp to={projRate ?? 0} suffix="%" /></span>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold">{t("analytics.projects")}</p>
                  <p className="text-xs text-muted-foreground">{t("analytics.completed", { count: data?.projectCompletionRate?.completed ?? 0 })}</p>
                  <p className="text-xs text-muted-foreground">{t("analytics.total", { count: data?.projectCompletionRate?.total ?? 0 })}</p>
                  <Badge className="mt-1.5 text-[10px] px-1.5" style={{ background: `${EMERALD}18`, color: EMERALD, border: "none" }}>
                    {t("analytics.allTime")}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Payroll bar + attendance donut */}
      <div className="grid gap-4 lg:grid-cols-5">
        <motion.div custom={6} variants={fadeUp} initial="hidden" animate="visible" className="lg:col-span-3">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">{t("analytics.payrollByDept")}</CardTitle>
                  <CardDescription>{t("analytics.payrollByDeptDesc")}</CardDescription>
                </div>
                <p className="text-sm font-bold">${totalPayroll.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
              </div>
            </CardHeader>
            <CardContent>
              {deptPayroll.length === 0 ? (
                <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">{t("analytics.noPayroll")}</div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(200, deptPayroll.length * 44)}>
                    <BarChart
                      data={deptPayroll.map((r) => ({ name: r.departmentName, Payroll: r.totalNet, Employees: r.employeeCount }))}
                      layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                        axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                      <YAxis type="category" dataKey="name" width={88}
                        tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                      <Tooltip content={<ChartTooltip currency />} cursor={{ fill: "hsl(var(--muted)/0.3)" }} />
                      <Bar dataKey="Payroll" radius={[0, 4, 4, 0]} isAnimationActive animationDuration={1000}>
                        {deptPayroll.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    {deptPayroll.map((row, i) => (
                      <div key={row.departmentId ?? row.departmentName} className="flex items-center gap-1.5 min-w-0">
                        <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: PALETTE[i % PALETTE.length] }} />
                        <span className="text-xs text-muted-foreground truncate">{row.departmentName}</span>
                        <span className="text-xs font-medium ml-auto flex-shrink-0 pl-1">{t("analytics.empCount", { count: row.employeeCount })}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div custom={7} variants={fadeUp} initial="hidden" animate="visible" className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t("analytics.attendanceSummary")}</CardTitle>
              <CardDescription>{t("analytics.attendanceSummaryDesc", { count: heatmapData.length })}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-4">
              {attSummary.present + attSummary.absent + attSummary.late === 0 ? (
                <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">{t("analytics.noData")}</div>
              ) : (
                <>
                  <div className="relative">
                    <ResponsiveContainer width={200} height={200}>
                      <PieChart>
                        <Pie
                          data={[
                            { name: t("analytics.present"), value: attSummary.present },
                            { name: t("analytics.late"), value: attSummary.late },
                            { name: t("analytics.absent"), value: attSummary.absent },
                          ]}
                          cx="50%" cy="50%" innerRadius={58} outerRadius={88}
                          paddingAngle={3} dataKey="value"
                          isAnimationActive animationDuration={1000}
                        >
                          <Cell fill={EMERALD} />
                          <Cell fill={AMBER} />
                          <Cell fill="#ef4444" />
                        </Pie>
                        <Tooltip content={<ChartTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-2xl font-bold">{(attSummary.present + attSummary.absent + attSummary.late).toLocaleString()}</span>
                      <span className="text-xs text-muted-foreground">{t("analytics.records")}</span>
                    </div>
                  </div>
                  <div className="w-full space-y-2">
                    {([
                      { label: t("analytics.present"), value: attSummary.present, color: EMERALD },
                      { label: t("analytics.late"), value: attSummary.late, color: AMBER },
                      { label: t("analytics.absent"), value: attSummary.absent, color: "#ef4444" },
                    ] as const).map((item) => {
                      const total = attSummary.present + attSummary.absent + attSummary.late
                      const pct = total ? ((item.value / total) * 100).toFixed(1) : "0"
                      return (
                        <div key={item.label} className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ background: item.color }} />
                          <span className="text-sm text-muted-foreground flex-1">{item.label}</span>
                          <span className="text-sm font-semibold">{item.value.toLocaleString()}</span>
                          <span className="text-xs text-muted-foreground w-10 text-right">{pct}%</span>
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Attendance heatmap */}
      <motion.div custom={8} variants={fadeUp} initial="hidden" animate="visible">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">{t("analytics.heatmap")}</CardTitle>
                <CardDescription>{t("analytics.heatmapDesc")}</CardDescription>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: PRIMARY }} />{t("analytics.present")}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-muted/50" />{t("analytics.noDataLegend")}
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto pb-4">
            <AttendanceHeatmap data={heatmapData} />
          </CardContent>
        </Card>
      </motion.div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function AnalyticsPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <AnalyticsContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
