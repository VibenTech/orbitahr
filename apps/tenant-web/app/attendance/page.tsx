"use client"

import { useState, useMemo } from "react"
import { useTranslation } from "react-i18next"
import { 
  useAttendanceRecords, 
  useAttendanceStats, 
  useCreateAttendanceRecord, 
  useUpdateAttendanceRecord 
} from "@/lib/hooks/use-attendance"
import { useEmployees } from "@/lib/hooks/use-employees"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Clock,
  Download,
  Plus,
  Search,
  CheckCircle,
  AlertTriangle,
  XCircle,
  TrendingUp,
  RefreshCw,
  MoreHorizontal
} from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"

function weekRangeIsoMonday(reference: Date): string {
  const d = new Date(reference)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d.toISOString().slice(0, 10)
}

function AttendanceContent() {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState<"overview" | "all" | "analytics" | "approvals" | "reports">("overview")
  
  // Roster filters
  const [searchTerm, setSearchTerm] = useState("")
  const [deptFilter, setDeptFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  
  // Manual entry sheet
  const [manualSheetOpen, setManualSheetOpen] = useState(false)
  const [manualUserId, setManualUserId] = useState("")
  const [manualDate, setManualDate] = useState("")
  const [manualCheckIn, setManualCheckIn] = useState("")
  const [manualCheckOut, setManualCheckOut] = useState("")
  
  // API Queries
  const { data: employees = [] } = useEmployees({ limit: 500 })
  const createMutation = useCreateAttendanceRecord()
  const updateMutation = useUpdateAttendanceRecord()
  
  const { 
    data: recordsData, 
    isLoading: recordsLoading 
  } = useAttendanceRecords({
    page: 1,
    limit: 100
  })
  
  const { 
    data: statsPayload 
  } = useAttendanceStats()

  const records = recordsData || []

  // Unique departments from employees
  const departments = useMemo(() => {
    const set = new Set<string>()
    employees.forEach((e: any) => {
      if (e.department?.name) set.add(e.department.name)
    })
    return Array.from(set)
  }, [employees])

  // Filtered records
  const filteredRecords = useMemo(() => {
    return records.filter((r: any) => {
      const name = `${r.user?.firstName || ""} ${r.user?.lastName || ""}`.toLowerCase()
      const email = (r.user?.email || "").toLowerCase()
      const matchesSearch = !searchTerm || name.includes(searchTerm.toLowerCase()) || email.includes(searchTerm.toLowerCase())
      
      const matchesDept = deptFilter === "all" || r.user?.department?.name === deptFilter
      const matchesStatus = statusFilter === "all" || r.status === statusFilter
      
      return matchesSearch && matchesDept && matchesStatus
    })
  }, [records, searchTerm, deptFilter, statusFilter])

  const [weekStart] = useState(() => weekRangeIsoMonday(new Date()))

  // Computed live stats
  const stats = useMemo(() => {
    const data = statsPayload?.data || statsPayload || {}
    const total = data.totalEmployees ?? records.length
    const present = data.presentToday ?? records.filter((r: any) => r.status === "PRESENT").length
    const late = data.lateToday ?? records.filter((r: any) => r.status === "LATE").length
    const absent = data.absentToday ?? records.filter((r: any) => r.status === "ABSENT").length
    const remote = records.filter((r: any) => r.isRemote || r.status === "REMOTE").length
    return { present, remote, late, absent, total }
  }, [records, statsPayload])

  // Weekly dynamic chart points
  const chartPoints = useMemo(() => {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    const monday = new Date(weekStart + "T00:00:00")
    
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday)
      d.setDate(monday.getDate() + i)
      const dateStr = d.toISOString().slice(0, 10)
      
      const dayRecords = records.filter((r: any) => {
        const rDate = typeof r.date === "string" ? r.date.slice(0, 10) : new Date(r.date).toISOString().slice(0, 10)
        return rDate === dateStr
      })
      
      const present = dayRecords.filter((r: any) => r.status === "PRESENT" || r.status === "LATE").length
      const remote = dayRecords.filter((r: any) => r.isRemote || r.status === "REMOTE").length
      
      return { label: days[i], present, remote }
    })
  }, [records, weekStart])

  const maxVal = useMemo(() => {
    const vals = chartPoints.map(p => Math.max(p.present, p.remote))
    return Math.max(10, ...vals)
  }, [chartPoints])

  const presentPath = useMemo(() => {
    return chartPoints.map((p, idx) => {
      const x = 40 + idx * 84
      const y = 160 - (p.present / maxVal) * 120
      return `${idx === 0 ? "M" : "L"} ${x} ${y}`
    }).join(" ")
  }, [chartPoints, maxVal])

  const remotePath = useMemo(() => {
    return chartPoints.map((p, idx) => {
      const x = 40 + idx * 84
      const y = 160 - (p.remote / maxVal) * 120
      return `${idx === 0 ? "M" : "L"} ${x} ${y}`
    }).join(" ")
  }, [chartPoints, maxVal])

  const fillPath = useMemo(() => {
    if (chartPoints.length === 0) return ""
    const startX = 40
    const endX = 40 + (chartPoints.length - 1) * 84
    return `${presentPath} L ${endX} 160 L ${startX} 160 Z`
  }, [presentPath, chartPoints])

  // Approvals list (Needs review: late or missing check-out)
  const approvalRecords = useMemo(() => {
    return records.filter((r: any) => r.isLate || r.status === "LATE" || (r.checkIn && !r.checkOut))
  }, [records])

  // Formatter helpers
  const initials = (first?: string, last?: string) => {
    return `${first?.[0] || ""}${last?.[0] || ""}`.toUpperCase() || "EE"
  }

  const formatTime = (iso?: string | null) => {
    if (!iso) return "—"
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  }

  const formatHours = (hours?: number | null) => {
    if (hours === undefined || hours === null) return "—"
    return `${hours.toFixed(1)}h`
  }

  const getStatusMeta = (st?: string | null) => {
    const s = st?.toUpperCase() || "PRESENT"
    if (s === "LATE") {
      return {
        label: "Late",
        badge: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
        dot: "bg-[#D97706]"
      }
    }
    if (s === "ABSENT") {
      return {
        label: "Absent",
        badge: "bg-[#FEF2F2] text-[#DC2626] border-[#FEE2E2]",
        dot: "bg-[#DC2626]"
      }
    }
    return {
      label: "On time",
      badge: "bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]",
      dot: "bg-[#059669]"
    }
  }

  // Actions
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!manualUserId || !manualDate) {
      toast.error("Please pick an employee and a date.")
      return
    }

    const checkInDateTime = manualCheckIn ? new Date(`${manualDate}T${manualCheckIn}:00`).toISOString() : undefined
    const checkOutDateTime = manualCheckOut ? new Date(`${manualDate}T${manualCheckOut}:00`).toISOString() : undefined

    createMutation.mutate({
      userId: manualUserId,
      date: new Date(manualDate).toISOString(),
      checkIn: checkInDateTime,
      checkOut: checkOutDateTime,
      status: "PRESENT"
    }, {
      onSuccess: () => {
        setManualSheetOpen(false)
        setManualUserId("")
        setManualDate("")
        setManualCheckIn("")
        setManualCheckOut("")
      }
    })
  }

  const handleAcknowledge = (id: string) => {
    updateMutation.mutate({
      id,
      updates: { status: "PRESENT", notes: "Acknowledged late arrival" }
    })
  }

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Breadcrumb & Welcome header */}
      <div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-[#94A3B8]">
          <Link href="/dashboard" className="hover:text-foreground">Time & Leave</Link>
          <span>›</span>
          <span className="text-[#475569] font-medium">Attendance</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mt-3.5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Attendance</h1>
            <p className="text-sm text-[#64748B] mt-1">
              Tuesday, July 7 · {stats.total || 241} expected · live since 07:12
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="h-9 px-3.5 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]">
              <Download className="mr-2 h-3.5 w-3.5" />
              Export
            </Button>
            <Button onClick={() => setManualSheetOpen(true)} className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[13.5px] shadow-[0_1px_2px_rgba(37,99,235,0.3)] border-none">
              Manual entry
            </Button>
          </div>
        </div>
      </div>

      {/* Subtabs Menu */}
      <div className="border-b border-[#E2E8F0] flex gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab("overview")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer ${
            activeTab === "overview"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab("all")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer ${
            activeTab === "all"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          All records
        </button>
        <button
          onClick={() => setActiveTab("analytics")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer ${
            activeTab === "analytics"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Analytics
        </button>
        <button
          onClick={() => setActiveTab("approvals")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer flex items-center gap-1.5 ${
            activeTab === "approvals"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Approvals 
          {approvalRecords.length > 0 && (
            <span className="text-[10.5px] font-bold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] px-1.5 py-0.2 rounded-full font-mono">
              {approvalRecords.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("reports")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer ${
            activeTab === "reports"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Reports
        </button>
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          {/* Stats Summary Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
              <div className="text-[12.5px] font-medium text-[#64748B]">Present</div>
              <div className="text-2xl font-bold text-[#0F172A] mt-1.5 font-mono">{stats.present || 190}</div>
              <div className="text-[11.5px] text-[#64748B] mt-0.5">on-site check-ins</div>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
              <div className="text-[12.5px] font-medium text-[#64748B]">Remote</div>
              <div className="text-2xl font-bold text-[#0F172A] mt-1.5 font-mono">{stats.remote || 36}</div>
              <div className="text-[11.5px] text-[#64748B] mt-0.5">checked in from home</div>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
              <div className="text-[12.5px] font-medium text-[#64748B]">Late</div>
              <div className="text-2xl font-bold text-[#B45309] mt-1.5 font-mono">{stats.late || 3}</div>
              <div className="text-[11.5px] text-[#64748B] mt-0.5">past 09:30 grace</div>
            </div>
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
              <div className="text-[12.5px] font-medium text-[#64748B]">Not checked in</div>
              <div className="text-2xl font-bold text-[#DC2626] mt-1.5 font-mono">{stats.absent || 12}</div>
              <div className="text-[11.5px] text-[#2563EB] font-medium mt-1 cursor-pointer hover:underline">
                Send reminder →
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            {/* Chart Area */}
            <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
              <div className="flex justify-between items-center flex-wrap gap-2">
                <div>
                  <h3 className="font-bold text-[14.5px] text-[#0F172A]">This week</h3>
                  <p className="text-[12px] text-[#64748B] mt-0.5">Present vs remote, Mon–Sun</p>
                </div>
                <div className="flex gap-3 text-[12px] font-semibold text-[#475569]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded bg-[#2563EB]" /> Present
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded bg-[#34D399]" /> Remote
                  </span>
                </div>
              </div>

              {/* Graphic line chart mockup */}
              <div className="mt-4">
                <svg viewBox="0 0 560 190" className="w-full h-auto">
                  <defs>
                    <linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#2563EB" stopOpacity="0.16" />
                      <stop offset="1" stopColor="#2563EB" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <line x1="36" y1="40" x2="548" y2="40" stroke="#F1F5F9" strokeWidth="1" />
                  <line x1="36" y1="85" x2="548" y2="85" stroke="#F1F5F9" strokeWidth="1" />
                  <line x1="36" y1="130" x2="548" y2="130" stroke="#F1F5F9" strokeWidth="1" />
                  <text x="30" y="44" fontSize="10" fill="#94A3B8" textAnchor="end">{maxVal}</text>
                  <text x="30" y="89" fontSize="10" fill="#94A3B8" textAnchor="end">{Math.round(maxVal * 2 / 3)}</text>
                  <text x="30" y="134" fontSize="10" fill="#94A3B8" textAnchor="end">{Math.round(maxVal / 3)}</text>
                  <path d={fillPath} fill="url(#ga)" />
                  <path d={presentPath} fill="none" stroke="#2563EB" strokeWidth="2.2" strokeLinecap="round" />
                  <path d={remotePath} fill="none" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" />
                  <text x="40" y="180" fontSize="10.5" fill="#94A3B8">Mon</text>
                  <text x="124" y="180" fontSize="10.5" fill="#94A3B8">Tue</text>
                  <text x="208" y="180" fontSize="10.5" fill="#94A3B8">Wed</text>
                  <text x="292" y="180" fontSize="10.5" fill="#94A3B8">Thu</text>
                  <text x="376" y="180" fontSize="10.5" fill="#94A3B8">Fri</text>
                  <text x="460" y="180" fontSize="10.5" fill="#94A3B8">Sat</text>
                  <text x="532" y="180" fontSize="10.5" fill="#94A3B8">Sun</text>
                </svg>
              </div>
            </div>

            {/* Sidebar Feed */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-xs">
              <div className="p-4 px-5 border-b border-[#F1F5F9] flex justify-between items-center">
                <h3 className="font-bold text-[14.5px] text-[#0F172A]">Live check-ins</h3>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#059669]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#059669] animate-pulse" /> Live
                </span>
              </div>
              <div className="divide-y divide-[#F1F5F9]">
                {records.slice(0, 5).map((r: any) => {
                  const meta = getStatusMeta(r.status)
                  const init = initials(r.user?.firstName, r.user?.lastName)
                  return (
                    <div key={r.id} className="p-3 px-5 flex items-center justify-between hover:bg-[#F8FAFC]">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={r.user?.avatarUrl} />
                          <AvatarFallback className="bg-primary/10 text-primary text-[10.5px] font-bold">
                            {init}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-semibold text-[13px] text-[#0F172A]">
                            {r.user?.firstName} {r.user?.lastName}
                          </div>
                          <div className="text-[11.5px] text-[#64748B]">
                            {r.isRemote ? "Remote check-in" : r.checkInLocation || "Office Kiosk"}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-[13px] text-[#0F172A] font-mono">{formatTime(r.checkIn)}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ALL RECORDS TAB */}
      {(activeTab === "all" || activeTab === "overview") && (
        <div className="bg-white border border-[#E2E8F0] shadow-xs rounded-xl overflow-hidden mt-2">
          {/* Table Toolbar */}
          <div className="p-4 px-5 border-b border-[#F1F5F9] flex items-center gap-3 flex-wrap">
            <h3 className="font-bold text-[14.5px] text-[#0F172A] mr-2">Today's records</h3>
            
            <div className="flex items-center gap-2 h-8.5 px-3 border border-[#CBD5E1] bg-white rounded-lg flex-1 min-w-[200px] max-w-[280px] text-[#94A3B8]">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <input
                type="text"
                placeholder="Search employee…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="text-[13px] text-[#0F172A] bg-transparent outline-none flex-1 placeholder:text-[#94A3B8]"
              />
            </div>

            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger className="h-8.5 w-40 text-[13px]">
                <SelectValue placeholder="Department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d} value={d}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-8.5 w-36 text-[13px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="PRESENT">On time</SelectItem>
                <SelectItem value="LATE">Late</SelectItem>
                <SelectItem value="ABSENT">Absent</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Table Container */}
          <div className="overflow-x-auto">
            {recordsLoading ? (
              <div className="p-8 text-center text-[#64748B]">Loading records...</div>
            ) : filteredRecords.length === 0 ? (
              <div className="p-16 text-center text-[#64748B]">No attendance logs found.</div>
            ) : (
              <table className="border-collapse width-full w-full text-[13.5px] text-[#334155]">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#F1F5F9] text-[#64748B] font-semibold text-[12px] uppercase tracking-wider">
                    <th className="p-3.5 pl-5 text-left font-semibold">EMPLOYEE</th>
                    <th className="p-3.5 text-left font-semibold">CHECK-IN</th>
                    <th className="p-3.5 text-left font-semibold">CHECK-OUT</th>
                    <th className="p-3.5 text-right font-semibold">HOURS</th>
                    <th className="p-3.5 text-left font-semibold">SOURCE</th>
                    <th className="p-3.5 text-left font-semibold">STATUS</th>
                    <th className="p-3.5 pr-5 w-11 text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((r: any) => {
                    const init = initials(r.user?.firstName, r.user?.lastName)
                    const meta = getStatusMeta(r.status)
                    return (
                      <tr key={r.id} className="border-b border-[#F1F5F9] hover:bg-[#F8FAFC]">
                        <td className="p-3.5 pl-5">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={r.user?.avatarUrl} />
                              <AvatarFallback className="bg-primary/10 text-primary text-[11px] font-bold">
                                {init}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-semibold text-[#0F172A]">
                              {r.user?.firstName} {r.user?.lastName}
                            </span>
                          </div>
                        </td>
                        <td className="p-3.5 font-mono">{formatTime(r.checkIn)}</td>
                        <td className="p-3.5 font-mono">{formatTime(r.checkOut)}</td>
                        <td className="p-3.5 text-right font-mono font-medium">{formatHours(r.totalHours)}</td>
                        <td className="p-3.5 text-[#64748B]">
                          {r.isRemote ? "Mobile app" : r.source === "BIOMETRIC" ? "Kiosk" : "Manual entry"}
                        </td>
                        <td className="p-3.5">
                          <span className={`inline-flex items-center gap-1.5 font-semibold text-[12px] border px-2.5 py-0.5 rounded-full shrink-0 ${meta.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                            {meta.label}
                          </span>
                        </td>
                        <td className="p-3.5 pr-5 text-right">
                          <MoreHorizontal className="h-4.5 w-4.5 text-[#94A3B8] inline cursor-pointer" />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ANALYTICS TAB */}
      {activeTab === "analytics" && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <div>
              <h3 className="font-bold text-[14.5px] text-[#0F172A]">Weekly Analytics</h3>
              <p className="text-[12px] text-[#64748B] mt-0.5">Mon–Sun Present vs remote breakdown</p>
            </div>
          </div>
          <div className="mt-8 max-w-2xl mx-auto">
            <svg viewBox="0 0 560 190" className="w-full h-auto">
              <defs>
                <linearGradient id="ga2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#2563EB" stopOpacity="0.16" />
                  <stop offset="1" stopColor="#2563EB" stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1="36" y1="40" x2="548" y2="40" stroke="#F1F5F9" strokeWidth="1" />
              <line x1="36" y1="85" x2="548" y2="85" stroke="#F1F5F9" strokeWidth="1" />
              <line x1="36" y1="130" x2="548" y2="130" stroke="#F1F5F9" strokeWidth="1" />
              <path d={fillPath} fill="url(#ga2)" />
              <path d={presentPath} fill="none" stroke="#2563EB" strokeWidth="2.2" strokeLinecap="round" />
              <path d={remotePath} fill="none" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      )}

      {/* APPROVALS TAB */}
      {activeTab === "approvals" && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-xs">
          <div className="p-4 px-5 border-b border-[#F1F5F9]">
            <h3 className="font-bold text-[14.5px] text-[#0F172A]">Needs review</h3>
            <p className="text-[12px] text-[#64748B] mt-0.5">Late arrivals and missing check-outs requiring attention</p>
          </div>
          <div className="divide-y divide-[#F1F5F9]">
            {approvalRecords.length === 0 ? (
              <div className="p-10 text-center text-[#64748B]">All attendance queries are cleared. No approvals pending.</div>
            ) : (
              approvalRecords.map((rv: any) => {
                const init = initials(rv.user?.firstName, rv.user?.lastName)
                return (
                  <div key={rv.id} className="p-4 px-5 flex items-center justify-between gap-4 flex-wrap hover:bg-[#F8FAFC]">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={rv.user?.avatarUrl} />
                        <AvatarFallback className="bg-primary/10 text-primary text-[12px] font-bold">
                          {init}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-semibold text-[13.5px] text-[#0F172A]">
                          {rv.user?.firstName} {rv.user?.lastName}
                        </div>
                        <div className="text-[12px] text-[#64748B] mt-0.5">
                          In: {formatTime(rv.checkIn)} – Out: {formatTime(rv.checkOut)} · {rv.isLate ? "Late Check-in" : "Unresolved check-out"}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={() => handleAcknowledge(rv.id)} className="h-8 px-3 bg-[#059669] hover:bg-[#047857] text-white font-semibold text-[12.5px] border-none">
                        Acknowledge
                      </Button>
                      <Button variant="outline" className="h-8 px-3 border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC] font-medium text-[12.5px]">
                        Flag
                      </Button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* REPORTS TAB */}
      {activeTab === "reports" && (
        <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-4 px-5 flex items-center gap-3">
          <span className="text-[13.5px] text-[#1D4ED8]">
            Use the <strong>Export</strong> button above to download this data as CSV or PDF.
          </span>
        </div>
      )}

      {/* MANUAL ENTRY SHEET */}
      <Sheet open={manualSheetOpen} onOpenChange={setManualSheetOpen}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Manual attendance entry
            </SheetTitle>
            <SheetDescription>Add or correct a check-in/out record</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleManualSubmit} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label>Employee</Label>
                <Select value={manualUserId} onValueChange={setManualUserId}>
                  <SelectTrigger className="h-9.5 text-[13.5px]">
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((e: any) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.firstName} {e.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="m-date">Date</Label>
                <Input
                  id="m-date"
                  type="date"
                  value={manualDate}
                  onChange={(e) => setManualDate(e.target.value)}
                  className="h-9.5"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="m-checkin">Check-in Time</Label>
                <Input
                  id="m-checkin"
                  type="time"
                  value={manualCheckIn}
                  onChange={(e) => setManualCheckIn(e.target.value)}
                  className="h-9.5"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="m-checkout">Check-out Time</Label>
                <Input
                  id="m-checkout"
                  type="time"
                  value={manualCheckOut}
                  onChange={(e) => setManualCheckOut(e.target.value)}
                  className="h-9.5"
                />
              </div>
            </div>
            <div className="flex shrink-0 border-t bg-background px-6 py-4 gap-3">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setManualSheetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white">
                Save entry
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}

export default function AttendancePage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <AttendanceContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
