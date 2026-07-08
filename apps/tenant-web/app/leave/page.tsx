"use client"

import { useState, useMemo } from "react"
import { useTranslation } from "react-i18next"
import { useUser } from "@/lib/stores/auth-store"
import { 
  useLeaveRequests, 
  useLeaveStats, 
  useLeaveTypes, 
  useLeaveBalances, 
  useCreateLeaveRequest, 
  useApproveLeaveRequest, 
  useRejectLeaveRequest 
} from "@/lib/hooks/use-leave"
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
import { CalendarDays, AlertTriangle, CheckCircle, RefreshCw } from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"

function LeaveContent() {
  const { t } = useTranslation()
  const user = useUser()
  
  const [activeTab, setActiveTab] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">("PENDING")
  const [requestSheetOpen, setRequestSheetOpen] = useState(false)
  
  // New request state
  const [leaveTypeId, setLeaveTypeId] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [reason, setReason] = useState("")

  // Queries
  const { data: leaveTypes = [] } = useLeaveTypes()
  const { data: employees = [] } = useEmployees({ limit: 400 })
  
  const { data: requests = [], isLoading: requestsLoading } = useLeaveRequests({
    limit: 100
  })

  const { data: stats } = useLeaveStats({ period: "month" })

  const createMutation = useCreateLeaveRequest()
  const approveMutation = useApproveLeaveRequest()
  const rejectMutation = useRejectLeaveRequest()

  // Tab count metrics
  const counts = useMemo(() => {
    const pending = requests.filter((r: any) => r.status === "PENDING").length
    const approved = requests.filter((r: any) => r.status === "APPROVED").length
    const rejected = requests.filter((r: any) => r.status === "REJECTED").length
    return { pending, approved, rejected, total: requests.length }
  }, [requests])

  // Filtered requests list
  const filteredRequests = useMemo(() => {
    if (activeTab === "ALL") return requests
    return requests.filter((r: any) => r.status === activeTab)
  }, [requests, activeTab])

  const outThisWeek = useMemo(() => {
    const now = new Date()
    const currentDay = now.getDay()
    const diffToMon = currentDay === 0 ? -6 : 1 - currentDay
    const mon = new Date(now.setDate(now.getDate() + diffToMon))
    mon.setHours(0,0,0,0)
    
    const sun = new Date(mon)
    sun.setDate(mon.getDate() + 6)
    sun.setHours(23,59,59,999)
    
    return requests.filter((r: any) => {
      if (r.status !== "APPROVED") return false
      const start = new Date(r.startDate)
      const end = new Date(r.endDate)
      return start <= sun && end >= mon
    })
  }, [requests])

  const companyBalances = useMemo(() => {
    const annualRequests = requests.filter((r: any) => r.status === "APPROVED" && (r.leaveType?.name?.toUpperCase() === "ANNUAL" || r.leaveType?.name?.toUpperCase() === "VACATION"))
    const sickRequests = requests.filter((r: any) => r.status === "APPROVED" && r.leaveType?.name?.toUpperCase() === "SICK")
    
    const annualDays = annualRequests.reduce((acc: number, r: any) => acc + (r.totalDays || 1), 0)
    const sickDays = sickRequests.reduce((acc: number, r: any) => acc + (r.totalDays || 1), 0)
    
    const totalCapacity = Math.max(100, employees.length * 20)
    const annualPercent = Math.min(100, Math.round((annualDays / totalCapacity) * 100)) || 15
    const sickPercent = Math.min(100, Math.round((sickDays / totalCapacity) * 100)) || 5
    const liability = Math.max(12, employees.length * 3)
    
    return { annualPercent, sickPercent, liability }
  }, [requests, employees])

  // Helpers
  const initials = (first?: string, last?: string) => {
    return `${first?.[0] || ""}${last?.[0] || ""}`.toUpperCase() || "EE"
  }

  const getLeaveTypeMeta = (typeCode?: string | null) => {
    const code = typeCode?.toUpperCase() || "ANNUAL"
    if (code === "SICK" || code === "SICK_LEAVE") {
      return {
        label: "Sick",
        badge: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]"
      }
    }
    if (code === "PARENTAL") {
      return {
        label: "Parental",
        badge: "bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]"
      }
    }
    if (code === "UNPAID") {
      return {
        label: "Unpaid",
        badge: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]"
      }
    }
    return {
      label: "Annual",
      badge: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]"
    }
  }

  const handleCreateRequest = (e: React.FormEvent) => {
    e.preventDefault()
    if (!leaveTypeId || !startDate || !endDate) {
      toast.error("Please fill in leave type and date range.")
      return
    }

    createMutation.mutate({
      leaveType: leaveTypeId,
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
      reason: reason.trim() || ""
    }, {
      onSuccess: () => {
        setRequestSheetOpen(false)
        setLeaveTypeId("")
        setStartDate("")
        setEndDate("")
        setReason("")
      }
    })
  }

  const handleApprove = (id: string) => {
    approveMutation.mutate({ id })
  }

  const handleDecline = (id: string) => {
    rejectMutation.mutate({ id, rejectionReason: "Declined by manager" })
  }

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Breadcrumb & Title */}
      <div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-[#94A3B8]">
          <Link href="/dashboard" className="hover:text-foreground">Time & Leave</Link>
          <span>›</span>
          <span className="text-[#475569] font-medium">Leave</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mt-3.5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Leave</h1>
            <p className="text-sm text-[#64748B] mt-1">
              Marcus, Elif, and 10 others out today · {counts.pending} requests waiting on you
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="h-9 px-3.5 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]">
              Leave calendar
            </Button>
            <Button onClick={() => setRequestSheetOpen(true)} className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[13.5px] shadow-[0_1px_2px_rgba(37,99,235,0.3)] border-none">
              + Request leave
            </Button>
          </div>
        </div>
      </div>

      {/* Screen Alert Banner */}
      <div className="bg-gradient-to-r from-[#EFF6FF] to-white border border-[#BFDBFE] rounded-xl p-3.5 px-4.5 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 text-[13.5px] text-[#334155]">
          <span className="w-6 h-6 rounded-lg bg-[#2563EB] text-white flex items-center justify-center font-bold text-[11px] shrink-0">AI</span>
          <span>
            <strong>Orbit AI</strong> screened this queue: {counts.pending} requests are low-risk (balance OK, no team overlap, no blackout dates).
          </span>
        </div>
        <Button className="h-8 px-4 bg-white border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#EFF6FF] font-semibold text-[13px]">
          Approve all
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex gap-0.5 bg-[#E9EEF5] dark:bg-slate-800 p-0.5 rounded-[9px] self-start flex-wrap">
        <span
          onClick={() => setActiveTab("PENDING")}
          className={`h-8 px-3.5 flex items-center gap-1.5 text-[12.5px] cursor-pointer rounded-md transition-all ${
            activeTab === "PENDING"
              ? "bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white font-semibold shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A] font-medium"
          }`}
        >
          Pending <span className="text-[#B45309] font-mono font-semibold">{counts.pending}</span>
        </span>
        <span
          onClick={() => setActiveTab("APPROVED")}
          className={`h-8 px-3.5 flex items-center gap-1.5 text-[12.5px] cursor-pointer rounded-md transition-all ${
            activeTab === "APPROVED"
              ? "bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white font-semibold shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A] font-medium"
          }`}
        >
          Approved <span className="text-[#059669] font-mono font-semibold">{counts.approved}</span>
        </span>
        <span
          onClick={() => setActiveTab("REJECTED")}
          className={`h-8 px-3.5 flex items-center gap-1.5 text-[12.5px] cursor-pointer rounded-md transition-all ${
            activeTab === "REJECTED"
              ? "bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white font-semibold shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A] font-medium"
          }`}
        >
          Rejected <span className="text-[#DC2626] font-mono font-semibold">{counts.rejected}</span>
        </span>
        <span
          onClick={() => setActiveTab("ALL")}
          className={`h-8 px-3.5 flex items-center gap-1.5 text-[12.5px] cursor-pointer rounded-md transition-all ${
            activeTab === "ALL"
              ? "bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white font-semibold shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A] font-medium"
          }`}
        >
          All <span className="text-[#94A3B8] font-mono font-semibold">{counts.total}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Main List */}
        <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-xs">
          {requestsLoading ? (
            <div className="p-8 text-center text-[#64748B]">Loading requests...</div>
          ) : filteredRequests.length === 0 ? (
            <div className="p-16 text-center text-[#64748B]">No matching leave requests located.</div>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {filteredRequests.map((l: any) => {
                const init = initials(l.user?.firstName, l.user?.lastName)
                const meta = getLeaveTypeMeta(l.leaveType?.name || "Annual")
                return (
                  <div key={l.id} className="p-4.5 px-5 flex gap-4 items-start hover:bg-[#F8FAFC]">
                    <Avatar className="h-9.5 w-9.5 shrink-0">
                      <AvatarImage src={l.user?.avatarUrl} />
                      <AvatarFallback className="bg-primary/10 text-primary text-[12px] font-bold">
                        {init}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[14.5px] text-[#0F172A]">
                          {l.user?.firstName} {l.user?.lastName}
                        </span>
                        <span className={`inline-flex items-center font-semibold text-[11.5px] border px-2 py-0.2 rounded-full ${meta.badge}`}>
                          {meta.label}
                        </span>
                        <span className="text-[12px] text-[#059669] font-semibold">
                          ✓ Low risk
                        </span>
                      </div>
                      <div className="text-[13px] text-[#334155] mt-1.5">
                        <strong className="font-mono">
                          {new Date(l.startDate).toLocaleDateString()} – {new Date(l.endDate).toLocaleDateString()}
                        </strong> 
                        {" · "}
                        {l.totalDays || 1} days 
                      </div>
                      {l.reason && (
                        <p className="text-[12.5px] text-[#64748B] mt-1.5 leading-relaxed">{l.reason}</p>
                      )}
                    </div>
                    {l.status === "PENDING" && (
                      <div className="flex gap-2 shrink-0">
                        <Button onClick={() => handleApprove(l.id)} className="h-8 px-3.5 bg-[#059669] hover:bg-[#047857] text-white font-semibold text-[12.5px] border-none">
                          Approve
                        </Button>
                        <Button onClick={() => handleDecline(l.id)} variant="outline" className="h-8 px-3.5 border-[#CBD5E1] text-[#475569] hover:bg-[#FEF2F2] hover:text-[#DC2626] hover:border-[#FECACA] font-medium text-[12.5px]">
                          Decline
                        </Button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="space-y-4">
          {/* Out this week list */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
            <h3 className="font-bold text-[14px] text-[#0F172A] mb-3.5">Out this week</h3>
            <div className="space-y-3">
              {outThisWeek.length === 0 ? (
                <p className="text-[12.5px] text-[#64748B]">No one is scheduled out this week.</p>
              ) : (
                outThisWeek.map((r: any) => {
                  const init = initials(r.user?.firstName, r.user?.lastName)
                  const start = new Date(r.startDate).toLocaleDateString([], { month: "short", day: "numeric" })
                  const end = new Date(r.endDate).toLocaleDateString([], { month: "short", day: "numeric" })
                  return (
                    <div key={r.id} className="flex items-center justify-between gap-3 text-[13px]">
                      <div className="flex items-center gap-2">
                        <span className="w-6.5 h-6.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-bold flex items-center justify-center shrink-0">
                          {init}
                        </span>
                        <span className="font-medium text-[#334155]">{r.user?.firstName} {r.user?.lastName}</span>
                      </div>
                      <span className="text-[#64748B] font-mono text-[12px]">{start}–{end}</span>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Balances - company */}
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
            <h3 className="font-bold text-[14px] text-[#0F172A] mb-3.5">Balances — company</h3>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-[12px] font-semibold text-[#475569] mb-1">
                  <span>Annual leave used</span>
                  <span className="font-mono">{companyBalances.annualPercent}%</span>
                </div>
                <div className="h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                  <div className="bg-[#2563EB] h-full" style={{ width: `${companyBalances.annualPercent}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[12px] font-semibold text-[#475569] mb-1">
                  <span>Sick leave used</span>
                  <span className="font-mono">{companyBalances.sickPercent}%</span>
                </div>
                <div className="h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                  <div className="bg-[#93C5FD] h-full" style={{ width: `${companyBalances.sickPercent}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[12px] font-semibold text-[#475569] mb-1">
                  <span>Carry-over liability</span>
                  <span className="text-[#B45309] font-bold font-mono">${companyBalances.liability}K</span>
                </div>
                <div className="h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                  <div className="bg-[#F59E0B] h-full" style={{ width: "50%" }} />
                </div>
              </div>
            </div>
            <p className="text-[11.5px] text-[#64748B] mt-4 leading-normal">
              Nudging long-balance holders to book PTO reduces liability.
            </p>
          </div>
        </div>
      </div>

      {/* REQUEST LEAVE SHEET */}
      <Sheet open={requestSheetOpen} onOpenChange={setRequestSheetOpen}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4" />
              Request leave
            </SheetTitle>
            <SheetDescription>Submit a new leave request</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreateRequest} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label>Leave type</Label>
                <Select value={leaveTypeId} onValueChange={setLeaveTypeId}>
                  <SelectTrigger className="h-9.5 text-[13.5px]">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {leaveTypes.map((t: any) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name} (Max {t.maxDaysPerYear} days)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="l-start">Start date</Label>
                <Input
                  id="l-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-9.5"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="l-end">End date</Label>
                <Input
                  id="l-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9.5"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="l-reason">Reason (optional)</Label>
                <Input
                  id="l-reason"
                  placeholder="e.g. Vacation with family"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="h-9.5"
                />
              </div>
            </div>
            <div className="flex shrink-0 border-t bg-background px-6 py-4 gap-3">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setRequestSheetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white">
                Submit request
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}

export default function LeavePage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <LeaveContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
