"use client"

import { useState, useMemo } from "react"
import { useUser } from "@/lib/stores/auth-store"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { useAdminDashboard } from "@/lib/hooks/use-dashboard"
import { useEmployeeDepartments, useEmployeesRollup } from "@/lib/hooks/use-employees"
import {
  Users,
  Clock,
  AlertCircle,
  TrendingUp,
  DollarSign,
  Activity,
  CheckCircle2,
  Calendar,
  Building,
  Plus,
  ArrowRight,
  Megaphone,
} from "lucide-react"
import { DashboardSkeleton } from "@/components/ui/skeletons"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"
import Link from "next/link"

const HEADCOUNT_DATA_12M = [
  { month: "Aug", headcount: 200 },
  { month: "Sep", headcount: 210 },
  { month: "Oct", headcount: 215 },
  { month: "Nov", headcount: 220 },
  { month: "Dec", headcount: 228 },
  { month: "Jan", headcount: 232 },
  { month: "Feb", headcount: 236 },
  { month: "Mar", headcount: 242 },
  { month: "Apr", headcount: 245 },
  { month: "May", headcount: 246 },
  { month: "Jun", headcount: 248 },
  { month: "Jul", headcount: 248 },
]

const HEADCOUNT_DATA_6M = [
  { month: "Feb", headcount: 236 },
  { month: "Mar", headcount: 242 },
  { month: "Apr", headcount: 245 },
  { month: "May", headcount: 246 },
  { month: "Jun", headcount: 248 },
  { month: "Jul", headcount: 248 },
]

const HEADCOUNT_DATA_QTD = [
  { month: "May", headcount: 246 },
  { month: "Jun", headcount: 248 },
  { month: "Jul", headcount: 248 },
]

export function AdminDashboard() {
  const user = useUser()
  const { t } = useTranslation()
  const { data: dashboardData, isLoading: loading, error, refetch } = useAdminDashboard()

  const [hcRange, setHcRange] = useState<"12m" | "6m" | "qtd">("12m")
  const [activeModal, setActiveModal] = useState<"add-employee" | "run-payroll" | "announcement" | null>(null)
  
  // Add Employee Form State
  const [employeeName, setEmployeeName] = useState("")
  const [employeeEmail, setEmployeeEmail] = useState("")
  const [employeeDept, setEmployeeDept] = useState("")
  const [employeeRole, setEmployeeRole] = useState("")

  // Post Announcement Form State
  const [announcementTitle, setAnnouncementTitle] = useState("")
  const [announcementContent, setAnnouncementContent] = useState("")

  const { data: departments = [] } = useEmployeeDepartments()
  const { data: rollupEmployees = [] } = useEmployeesRollup()

  const stats = dashboardData?.stats || {}
  const headcountChartData = useMemo(() => {
    const raw = hcRange === "6m" ? HEADCOUNT_DATA_6M : hcRange === "qtd" ? HEADCOUNT_DATA_QTD : HEADCOUNT_DATA_12M;
    if (!stats.totalEmployees) return raw;
    const currentTotal = stats.totalEmployees;
    const lastItem = raw[raw.length - 1];
    const ratio = currentTotal / (lastItem.headcount || 1);
    return raw.map((item) => ({
      ...item,
      headcount: Math.round(item.headcount * ratio),
    }));
  }, [hcRange, stats.totalEmployees])

  const deptStats = useMemo(() => {
    if (departments.length === 0) {
      return [
        { name: "Engineering", count: "92 people · 4 open roles", attendance: "96% attendance", st: "green" },
        { name: "Sales", count: "57 people · 6 open roles", attendance: "88% attendance", st: "amber" },
        { name: "Operations", count: "44 people · 1 open role", attendance: "94% attendance", st: "green" },
        { name: "Design", count: "31 people · 2 open roles", attendance: "97% attendance", st: "green" },
        { name: "Finance", count: "24 people", attendance: "95% attendance", st: "green" },
      ]
    }
    return departments.map((d) => {
      const count = rollupEmployees.filter((emp) => emp.departmentId === d.id).length
      return {
        name: d.name,
        count: `${count} people`,
        attendance: "95% attendance",
        st: "green",
      }
    })
  }, [departments, rollupEmployees])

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
            {t("common.retry")}
          </Button>
        </div>
      </div>
    )
  }

  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault()
    if (!employeeName || !employeeEmail) {
      toast.error("Please fill in the employee name and email.")
      return
    }
    toast.success(`Employee "${employeeName}" added — invite sent.`)
    setEmployeeName("")
    setEmployeeEmail("")
    setEmployeeDept("")
    setEmployeeRole("")
    setActiveModal(null)
  }

  const handleRunPayroll = () => {
    toast.success("Payroll run started.")
    setActiveModal(null)
  }

  const handlePostAnnouncement = (e: React.FormEvent) => {
    e.preventDefault()
    if (!announcementTitle) {
      toast.error("Please fill in the announcement title.")
      return
    }
    toast.success("Announcement posted successfully.")
    setAnnouncementTitle("")
    setAnnouncementContent("")
    setActiveModal(null)
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      {/* Welcome Header & Action Buttons */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#0F172A]">Good morning, {user.firstName}</h1>
          <p className="text-sm text-[#64748B] mt-1.5">
            Tuesday, July 7 · {stats.todayAttendance ?? 241} of {stats.totalEmployees ?? 248} expected in today · payroll closes in 3 days
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="outline"
            className="h-9 px-3.5 gap-2 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]"
            onClick={() => setActiveModal("add-employee")}
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            Add employee
          </Button>
          <Link href="/leave">
            <Button
              variant="outline"
              className="h-9 px-3.5 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]"
            >
              Approve leave
            </Button>
          </Link>
          <Button
            variant="outline"
            className="h-9 px-3.5 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]"
            onClick={() => setActiveModal("announcement")}
          >
            Post announcement
          </Button>
          <Button
            className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[13.5px] shadow-[0_1px_2px_rgba(37,99,235,0.3)] border-none"
            onClick={() => setActiveModal("run-payroll")}
          >
            Run payroll
          </Button>
        </div>
      </div>

      {/* Warning Alert Banner */}
      <div className="flex items-start md:items-center gap-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3 px-4">
        <AlertCircle className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5 md:mt-0" />
        <span className="text-[13.5px] text-[#78350F] flex-1 leading-normal">
          <strong>{stats.visaRenewals ?? 3} visa renewals</strong> expire within 60 days · <strong>March payroll</strong> needs approval by Friday · <strong>{stats.contractEnds ?? 2} contracts</strong> end this month
        </span>
        <Link href="/compliance">
          <span className="text-[13px] font-semibold text-[#B45309] hover:underline cursor-pointer whitespace-nowrap">
            Review all →
          </span>
        </Link>
      </div>

      {/* Stat Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Org Health */}
        <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6 flex items-center gap-4.5">
          <div className="relative h-18 w-18 shrink-0 flex items-center justify-center">
            {/* Background Circle */}
            <svg className="absolute transform -rotate-90 w-full h-full" viewBox="0 0 36 36">
              <path
                className="text-[#F1F5F9]"
                strokeWidth="3.5"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="text-[#059669]"
                strokeDasharray="87, 100"
                strokeWidth="3.5"
                strokeLinecap="round"
                stroke="currentColor"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <span className="text-[19px] font-bold text-[#0F172A] relative">87</span>
          </div>
          <div>
            <h3 className="text-[13px] font-medium text-[#64748B] leading-none">Org health score</h3>
            <div className="text-[12.5px] text-[#059669] font-medium mt-1.5">↗ +4 vs last month</div>
            <div className="text-[11.5px] text-[#94A3B8] mt-1 leading-tight">Attendance · retention · pulse</div>
          </div>
        </Card>

        {/* Attendance Today */}
        <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-medium text-[#64748B] leading-none">Attendance today</h3>
            <Clock className="h-4 w-4 text-[#94A3B8] shrink-0" />
          </div>
          <div className="text-[28px] font-bold text-[#0F172A] tracking-tight mt-3">
            {stats.todayAttendance ?? 226}<span className="text-[15px] text-[#64748B] font-medium"> / {stats.totalEmployees ?? 241}</span>
          </div>
          {/* Dual bar indicator */}
          <div className="h-1.5 rounded-full bg-[#F1F5F9] mt-3 overflow-hidden flex">
            <div className="h-full bg-[#059669]" style={{ width: stats.totalEmployees ? `${Math.round(((stats.onsiteToday ?? 190) / stats.totalEmployees) * 100)}%` : "79%" }} />
            <div className="h-full bg-[#93C5FD]" style={{ width: stats.totalEmployees ? `${Math.round(((stats.remoteToday ?? 36) / stats.totalEmployees) * 100)}%` : "15%" }} />
          </div>
          <div className="text-[11.5px] text-[#64748B] mt-2 leading-tight">
            {stats.onsiteToday ?? 190} on-site · {stats.remoteToday ?? 36} remote · {stats.onLeaveToday ?? 12} on leave · {stats.lateToday ?? 3} late
          </div>
        </Card>

        {/* Payroll Card */}
        <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-medium text-[#64748B] leading-none">Payroll · March</h3>
            <Badge className="bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] hover:bg-[#FFFBEB] text-[11.5px] font-semibold rounded-full px-2 py-px">
              Awaiting approval
            </Badge>
          </div>
          <div className="text-[28px] font-bold text-[#0F172A] tracking-tight mt-3">$1.86M</div>
          <div className="text-[11.5px] text-[#64748B] mt-2 leading-tight">
            {stats.totalEmployees ?? 248} payslips · runs Mar 31
          </div>
          <div
            onClick={() => setActiveModal("run-payroll")}
            className="text-[12.5px] text-[#2563EB] hover:underline font-semibold mt-1.5 cursor-pointer inline-block"
          >
            Approve now →
          </div>
        </Card>

        {/* Pending Approvals */}
        <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-medium text-[#64748B] leading-none">Pending approvals</h3>
            <AlertCircle className="h-4 w-4 text-[#D97706] shrink-0" />
          </div>
          <div className="text-[28px] font-bold text-[#0F172A] tracking-tight mt-3">{stats.pendingRequests ?? 11}</div>
          <div className="text-[11.5px] text-[#64748B] mt-2 leading-tight">
            {stats.pendingRequests ?? 11} pending request queue
          </div>
          <Link href="/leave">
            <span className="text-[12.5px] text-[#2563EB] hover:underline font-semibold mt-1.5 cursor-pointer inline-block">
              Open queue →
            </span>
          </Link>
        </Card>
      </div>

      {/* Main Content Layout columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column (8 cols on large screens) */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* Headcount Trend Chart Card */}
          <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="text-[15px] font-bold text-[#0F172A]">Headcount trend</h3>
                <div className="text-[12.5px] text-[#64748B] mt-0.5">Last 12 months · net +34</div>
              </div>
              <div className="flex gap-0.5 bg-[#F1F5F9] dark:bg-[#1e293b] p-0.5 rounded-lg">
                {(["12m", "6m", "qtd"] as const).map((range) => (
                  <button
                    key={range}
                    onClick={() => setHcRange(range)}
                    className={`h-7 px-3 text-[12px] font-semibold rounded-md transition-colors ${
                      hcRange === range
                        ? "bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white shadow-xs"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    {range === "qtd" ? "QTD" : range}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={headcountChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="hc" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.16} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 10, fill: "#94A3B8" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={["dataMin - 10", "dataMax + 10"]}
                    tick={{ fontSize: 10, fill: "#94A3B8" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#FFFFFF",
                      border: "1px solid #E2E8F0",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="headcount"
                    stroke="#2563EB"
                    strokeWidth={2.4}
                    fill="url(#hc)"
                    name="Employees"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Departments Card */}
          <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6">
            <div className="flex items-center justify-between mb-4.5">
              <h3 className="text-[15px] font-bold text-[#0F172A]">Departments</h3>
              <Link href="/org-chart">
                <span className="text-[12.5px] text-[#2563EB] hover:underline font-semibold cursor-pointer">
                  Org chart →
                </span>
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {deptStats.map((d) => (
                <div
                  key={d.name}
                  className="border border-[#E2E8F0] rounded-xl p-4.5 hover:border-[#CBD5E1] hover:bg-[#FAFBFE] cursor-pointer transition-all"
                >
                  <div className="font-semibold text-[13.5px] text-[#0F172A]">{d.name}</div>
                  <div className="text-[12px] text-[#64748B] mt-1">{d.count}</div>
                  <div className={`text-[12px] font-semibold mt-1 ${d.st === "green" ? "text-[#059669]" : "text-[#B45309]"}`}>
                    {d.attendance}
                  </div>
                </div>
              ))}
              <div
                onClick={() => setActiveModal("add-employee")}
                className="border border-dashed border-[#CBD5E1] rounded-xl p-4.5 flex items-center justify-center text-[#94A3B8] hover:text-[#2563EB] hover:border-[#93C5FD] text-[12.5px] font-medium cursor-pointer transition-colors"
              >
                + New department
              </div>
            </div>
          </Card>
        </div>

        {/* Right Column (4 cols on large screens) */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Orbit AI Insights */}
          <div className="bg-gradient-to-br from-[#EFF6FF] to-white border border-[#BFDBFE] rounded-xl p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-3.5">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <path d="M12 3l1.9 5.7L19.6 10l-5.7 1.9L12 17.6l-1.9-5.7L4.4 10l5.7-1.9z" />
              </svg>
              <h3 className="font-bold text-[14.5px] text-[#1D4ED8] leading-none">Orbit AI insights</h3>
            </div>
            <div className="flex flex-col gap-3">
              <div className="text-[13.5px] leading-[1.55] text-[#334155]">
                · Engineering overtime up <strong>32%</strong> this sprint — 5 people trending toward burnout thresholds.
              </div>
              <div className="text-[13.5px] leading-[1.55] text-[#334155]">
                · Attrition risk concentrated in Sales SDR pod — 3 flight-risk signals this quarter.
              </div>
              <div className="text-[13.5px] leading-[1.55] text-[#334155]">
                · Leave balance liability grew <strong>$48K</strong>; nudging 12 people to schedule PTO would clear most of it.
              </div>
            </div>
          </div>

          {/* Recommended Actions */}
          <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6">
            <h3 className="font-bold text-[14.5px] text-[#0F172A] mb-3.5">Recommended actions</h3>
            <div className="flex flex-col gap-2.5">
              {[
                { title: "Approve March payroll before Friday's bank cutoff", action: "Approve", dot: "bg-[#DC2626]" },
                { title: "Start visa paperwork for 3 expiring permits", action: "Start", dot: "bg-[#D97706]" },
                { title: "Auto-approve 7 low-risk leave requests (AI-screened)", action: "Review", dot: "bg-[#2563EB]" },
              ].map((a, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2.5 p-2.5 border border-[#E2E8F0] rounded-xl cursor-pointer hover:border-[#93C5FD] hover:bg-[#FAFBFE] transition-colors"
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${a.dot}`} />
                  <span className="text-[13px] text-[#334155] flex-1 leading-normal font-medium">{a.title}</span>
                  <span className="text-[12.5px] font-semibold text-[#2563EB] whitespace-nowrap">{a.action}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Today's Meetings */}
          <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6">
            <h3 className="font-bold text-[14.5px] text-[#0F172A] mb-3">Today's meetings</h3>
            <div className="flex flex-col gap-3">
              {[
                { time: "10:00", title: "Payroll sign-off", sub: "with Lena · 30 min", indicator: "border-[#2563EB]" },
                { time: "13:30", title: "Interview — Sr. PM", sub: "panel of 3 · 60 min", indicator: "border-[#E2E8F0]" },
                { time: "16:00", title: "Q3 workforce plan", sub: "leadership · 45 min", indicator: "border-[#E2E8F0]" },
              ].map((m, i) => (
                <div key={i} className="flex gap-3 items-center">
                  <div className="w-11 font-semibold text-[12px] text-[#2563EB] tabular-nums shrink-0">{m.time}</div>
                  <div className={`flex-1 border-l-2 pl-3 ${m.indicator}`}>
                    <div className="text-[13.5px] font-semibold text-[#0F172A]">{m.title}</div>
                    <div className="text-[12px] text-[#64748B] mt-0.5">{m.sub}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Announcements */}
          <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-[14.5px] text-[#0F172A]">Announcements</h3>
              <Link href="/announcements">
                <span className="text-[12.5px] text-[#2563EB] hover:underline font-semibold cursor-pointer">
                  All →
                </span>
              </Link>
            </div>
            <div className="flex flex-col gap-3.5">
              {[
                { title: "Office closed July 17 — company offsite", meta: "People Ops · 2h ago" },
                { title: "New parental leave policy is live", meta: "HR · yesterday" },
              ].map((a, i) => (
                <div key={i}>
                  <div className="text-[13.5px] font-semibold text-[#0F172A] leading-snug">{a.title}</div>
                  <div className="text-[11.5px] text-[#64748B] mt-1">{a.meta}</div>
                </div>
              ))}
            </div>
          </Card>

          {/* Birthdays this week */}
          <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6">
            <h3 className="font-bold text-[14.5px] text-[#0F172A] mb-3">Birthdays this week</h3>
            <div className="flex flex-col gap-3">
              {[
                { name: "Ravi Desai", date: "Wed", initials: "RD", bg: "bg-[#FEF3C7] text-[#B45309]" },
                { name: "Sofia Brandt", date: "Fri", initials: "SB", bg: "bg-[#ECFDF5] text-[#047857]" },
              ].map((b, i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <div className={`w-7 h-7 rounded-full text-[10.5px] font-bold flex items-center justify-center shrink-0 ${b.bg}`}>
                    {b.initials}
                  </div>
                  <div className="text-[13.5px] text-[#0F172A] flex-1">
                    {b.name} <span className="text-[#94A3B8]">· {b.date}</span>
                  </div>
                  <span
                    onClick={() => toast.success(`Birthday greeting sent to ${b.name}!`)}
                    className="text-[12.5px] text-[#2563EB] font-semibold hover:underline cursor-pointer"
                  >
                    Send note
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Recent Activity */}
          <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-6">
            <h3 className="font-bold text-[14.5px] text-[#0F172A] mb-3">Recent activity</h3>
            <div className="flex flex-col">
              {[
                { title: "Lena approved 4 expense claims", meta: "12 min ago", dot: "bg-[#059669]", line: true },
                { title: "Priya Sharma completed onboarding", meta: "1h ago", dot: "bg-[#2563EB]", line: true },
                { title: "Overtime request from Platform team", meta: "3h ago", dot: "bg-[#D97706]", line: false },
              ].map((a, i) => (
                <div key={i} className="flex gap-3">
                  <div className="flex flex-col items-center shrink-0">
                    <span className={`w-2 h-2 rounded-full mt-1.5 ${a.dot}`} />
                    {a.line && <span className="w-0.5 flex-1 bg-[#F1F5F9] my-1" />}
                  </div>
                  <div className="pb-3.5">
                    <div className="text-[13px] text-[#334155] leading-snug font-medium" dangerouslySetInnerHTML={{ __html: a.title }} />
                    <div className="text-[11.5px] text-[#94A3B8] mt-0.5">{a.meta}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Add Employee Modal */}
      <Dialog open={activeModal === "add-employee"} onOpenChange={(open) => !open && setActiveModal(null)}>
        <DialogContent className="max-w-[460px] p-7 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-[17px] font-semibold text-[#0F172A]">Add employee</DialogTitle>
            <DialogDescription className="text-[13px] text-[#64748B] mt-1">
              Create a new employee record
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddEmployee} className="space-y-4.5 my-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-medium text-[#334155]">Full name</Label>
              <Input
                placeholder="e.g. Jordan Blake"
                value={employeeName}
                onChange={(e) => setEmployeeName(e.target.value)}
                className="h-[38px] px-3 border-[#CBD5E1] text-[14px]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-medium text-[#334155]">Work email</Label>
              <Input
                type="email"
                placeholder="name@vibentech.com"
                value={employeeEmail}
                onChange={(e) => setEmployeeEmail(e.target.value)}
                className="h-[38px] px-3 border-[#CBD5E1] text-[14px]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-medium text-[#334155]">Department</Label>
              <Input
                placeholder="Engineering"
                value={employeeDept}
                onChange={(e) => setEmployeeDept(e.target.value)}
                className="h-[38px] px-3 border-[#CBD5E1] text-[14px]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-medium text-[#334155]">Role</Label>
              <Input
                placeholder="Software Engineer"
                value={employeeRole}
                onChange={(e) => setEmployeeRole(e.target.value)}
                className="h-[38px] px-3 border-[#CBD5E1] text-[14px]"
              />
            </div>
            <DialogFooter className="pt-2 flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveModal(null)}
                className="h-9 px-4 border-[#CBD5E1] text-[14px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[14px]"
              >
                Add employee
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Run Payroll Dialog */}
      <Dialog open={activeModal === "run-payroll"} onOpenChange={(open) => !open && setActiveModal(null)}>
        <DialogContent className="max-w-[460px] p-7 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-[17px] font-semibold text-[#0F172A]">Run March payroll?</DialogTitle>
          </DialogHeader>
          <div className="text-[14px] text-[#64748B] leading-relaxed my-3">
            This will lock the March 2026 draft, calculate final payslips for 248 employees, and route the run for final approval.
          </div>
          <DialogFooter className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={() => setActiveModal(null)}
              className="h-9 px-4 border-[#CBD5E1] text-[14px]"
            >
              Cancel
            </Button>
            <Button
              onClick={handleRunPayroll}
              className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[14px]"
            >
              Run payroll
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Post Announcement Dialog */}
      <Dialog open={activeModal === "announcement"} onOpenChange={(open) => !open && setActiveModal(null)}>
        <DialogContent className="max-w-[460px] p-7 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-[17px] font-semibold text-[#0F172A]">Post announcement</DialogTitle>
            <DialogDescription className="text-[13px] text-[#64748B] mt-1">
              Broadcast an announcement to the entire team.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePostAnnouncement} className="space-y-4.5 my-3">
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-medium text-[#334155]">Announcement title</Label>
              <Input
                placeholder="e.g. Office closed July 17 — company offsite"
                value={announcementTitle}
                onChange={(e) => setAnnouncementTitle(e.target.value)}
                className="h-[38px] px-3 border-[#CBD5E1] text-[14px]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-medium text-[#334155]">Content</Label>
              <textarea
                placeholder="Write your announcement details here..."
                value={announcementContent}
                onChange={(e) => setAnnouncementContent(e.target.value)}
                rows={4}
                className="p-3 border border-[#CBD5E1] rounded-lg text-[14px] bg-white w-full outline-none focus:border-[#2563EB]"
              />
            </div>
            <DialogFooter className="pt-2 flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveModal(null)}
                className="h-9 px-4 border-[#CBD5E1] text-[14px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[14px]"
              >
                Post
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
