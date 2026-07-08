"use client"

import { useState, useMemo } from "react"
import { useTranslation } from "react-i18next"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { apiClient, type OvertimeRecord } from "@/lib/api"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Clock,
  AlertTriangle,
  Plus,
  TrendingUp,
  CheckCircle,
  XCircle
} from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"

function OvertimeContent() {
  const { t } = useTranslation()
  const user = useUser()
  const qc = useQueryClient()
  const hasPermission = useHasPermission()
  
  const [activeTab, setActiveTab] = useState<"PENDING" | "APPROVED" | "REJECTED">("PENDING")
  const [requestSheetOpen, setRequestSheetOpen] = useState(false)
  
  // Request form state
  const [workDate, setWorkDate] = useState("")
  const [hours, setHours] = useState("")
  const [reason, setReason] = useState("")
  const [checkIn, setCheckIn] = useState("")
  const [checkOut, setCheckOut] = useState("")

  const isApprover = hasPermission("leave:approve_team") || hasPermission("leave:approve_all") || hasPermission("attendance:approve_team") || hasPermission("attendance:approve_all")

  // API Queries
  const { data: statsData } = useQuery({
    queryKey: ["overtime-stats"],
    queryFn: () => apiClient.getOvertimeStats(),
    enabled: !!user && isApprover,
  })

  const stats = statsData?.data

  const { data, isLoading } = useQuery({
    queryKey: ["overtime-records", activeTab],
    queryFn: () => apiClient.getOvertimeRecords({ status: activeTab }),
    enabled: !!user,
  })

  const records: OvertimeRecord[] = (data?.data ?? []) as OvertimeRecord[]

  const monthlyAccruedHours = useMemo(() => {
    const now = new Date()
    const currentMonth = now.getMonth()
    const currentYear = now.getFullYear()
    
    const approvedThisMonth = records.filter((r: any) => {
      const d = new Date(r.date)
      return r.approvalStatus === "APPROVED" && d.getMonth() === currentMonth && d.getFullYear() === currentYear
    })
    
    return approvedThisMonth.reduce((acc, r) => acc + (r.overtimeHours || 0), 0)
  }, [records])

  const pendingCount = useMemo(() => {
    return stats?.pending ?? records.filter((r: any) => r.approvalStatus === "PENDING").length
  }, [records, stats])

  // Mutations
  const requestMut = useMutation({
    mutationFn: (payload: {
      workDate: string
      overtimeHours: number
      reason: string
      checkInTime?: string
      checkOutTime?: string
    }) => apiClient.createOvertimeRequest(payload),
    onSuccess: () => {
      toast.success(t("overtime.toast.submitted"))
      setRequestSheetOpen(false)
      setWorkDate("")
      setHours("")
      setReason("")
      setCheckIn("")
      setCheckOut("")
      void qc.invalidateQueries({ queryKey: ["overtime-records"] })
      void qc.invalidateQueries({ queryKey: ["overtime-stats"] })
    },
    onError: (err: Error) => toast.error(err.message ?? t("overtime.toast.submitFailed")),
  })

  const approveMut = useMutation({
    mutationFn: (id: string) => apiClient.approveOvertime(id),
    onSuccess: () => {
      toast.success(t("overtime.toast.approved"))
      void qc.invalidateQueries({ queryKey: ["overtime-records"] })
      void qc.invalidateQueries({ queryKey: ["overtime-stats"] })
    },
    onError: (err: Error) => toast.error(err.message ?? t("overtime.toast.approveFailed")),
  })

  const rejectMut = useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) =>
      apiClient.rejectOvertime(id, notes),
    onSuccess: () => {
      toast.success(t("overtime.toast.rejected"))
      void qc.invalidateQueries({ queryKey: ["overtime-records"] })
      void qc.invalidateQueries({ queryKey: ["overtime-stats"] })
    },
    onError: (err: Error) => toast.error(err.message ?? t("overtime.toast.rejectFailed")),
  })

  const handleCreateRequest = (e: React.FormEvent) => {
    e.preventDefault()
    if (!workDate || !hours || !reason) {
      toast.error("Please fill in the date, hours, and reason.")
      return
    }

    requestMut.mutate({
      workDate,
      overtimeHours: parseFloat(hours),
      reason: reason.trim(),
      checkInTime: checkIn ? new Date(checkIn).toISOString() : undefined,
      checkOutTime: checkOut ? new Date(checkOut).toISOString() : undefined
    })
  }

  // Helpers
  const initials = (first?: string, last?: string) => {
    return `${first?.[0] || ""}${last?.[0] || ""}`.toUpperCase() || "EE"
  }

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Breadcrumb & Header */}
      <div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-[#94A3B8]">
          <Link href="/dashboard" className="hover:text-foreground">Time & Leave</Link>
          <span>›</span>
          <span className="text-[#475569] font-medium">Overtime</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mt-3.5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Overtime approvals</h1>
            <p className="text-sm text-[#64748B] mt-1">
              64 hours monthly cap · {pendingCount} pending requests
            </p>
          </div>
          <Button onClick={() => setRequestSheetOpen(true)} className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[13.5px] shadow-[0_1px_2px_rgba(37,99,235,0.3)] border-none self-start">
            + Request overtime
          </Button>
        </div>
      </div>

      {/* Warning Banner */}
      <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 flex gap-3.5 items-start">
        <AlertTriangle className="h-5 w-5 text-[#D97706] shrink-0 mt-0.5" />
        <div className="text-[13.5px] leading-relaxed text-[#7A3F0C]">
          <strong>Engineering workload review:</strong> Engineering overtime is currently under review due to the Q3 workload cap. Confirm pre-clearance with your director before approving.
        </div>
      </div>

      {/* Stats Summary Panel */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="text-[12.5px] font-medium text-[#64748B]">Monthly accrued hours</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1.5 font-mono">{monthlyAccruedHours.toFixed(1)}h</div>
          <div className="text-[11.5px] text-[#64748B] mt-0.5">across all team members</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="text-[12.5px] font-medium text-[#64748B]">Accrued overtime cost</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1.5 font-mono">${(monthlyAccruedHours * 50).toLocaleString()}</div>
          <div className="text-[11.5px] text-[#64748B] mt-0.5">estimated at 1.5× rate</div>
        </div>
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-xs">
          <div className="text-[12.5px] font-medium text-[#64748B]">Pending approvals</div>
          <div className="text-2xl font-bold text-[#B45309] mt-1.5 font-mono">{pendingCount}</div>
          <div className="text-[11.5px] text-[#64748B] mt-0.5">requires review</div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="border-b border-[#E2E8F0] flex gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab("PENDING")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer flex items-center gap-1.5 ${
            activeTab === "PENDING"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Pending
          <span className="text-[10.5px] font-bold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] px-1.5 py-0.2 rounded-full font-mono">
            {pendingCount}
          </span>
        </button>
        <button
          onClick={() => setActiveTab("APPROVED")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer ${
            activeTab === "APPROVED"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Approved
        </button>
        <button
          onClick={() => setActiveTab("REJECTED")}
          className={`h-10 px-4 text-[13.5px] font-semibold border-b-2 transition-all outline-none cursor-pointer ${
            activeTab === "REJECTED"
              ? "border-[#2563EB] text-[#2563EB]"
              : "border-transparent text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          Rejected
        </button>
      </div>

      {/* Requests Queue */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="p-8 text-center text-[#64748B]">Loading records...</div>
        ) : records.length === 0 ? (
          <div className="p-16 text-center text-[#64748B]">No overtime requests located.</div>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {records.map((r: any) => {
              const init = initials(r.user?.firstName, r.user?.lastName)
              return (
                <div key={r.id} className="p-4.5 px-5 flex gap-4 items-start hover:bg-[#F8FAFC]">
                  <Avatar className="h-9.5 w-9.5 shrink-0">
                    <AvatarImage src={r.user?.avatarUrl} />
                    <AvatarFallback className="bg-primary/10 text-primary text-[12px] font-bold">
                      {init}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[14.5px] text-[#0F172A]">
                        {r.user?.firstName} {r.user?.lastName}
                      </span>
                      <span className="text-[12px] text-[#64748B]">
                        {r.user?.role || "Developer"}
                      </span>
                    </div>
                    <div className="text-[13px] text-[#334155] mt-1.5 flex flex-wrap gap-x-3 items-center">
                      <span className="font-semibold text-[#0F172A]">
                        {new Date(r.date).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}
                      </span>
                      <span className="font-bold text-[#2563EB] font-mono">{r.overtimeHours || 0}h</span>
                      <span className="text-[#94A3B8]">·</span>
                      <span className="text-[#64748B] font-mono">1.5× rate</span>
                      <span className="text-[#94A3B8]">·</span>
                      <span className="font-bold text-[#059669] font-mono">${(r.overtimeHours || 0) * 50 || 0}</span>
                    </div>
                    {r.reason && (
                      <p className="text-[12.5px] text-[#64748B] mt-2 leading-relaxed bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 rounded-lg">
                        {r.reason}
                      </p>
                    )}
                  </div>
                  {r.approvalStatus === "PENDING" && isApprover && (
                    <div className="flex gap-2 shrink-0">
                      <Button onClick={() => approveMut.mutate(r.id)} className="h-8 px-3.5 bg-[#059669] hover:bg-[#047857] text-white font-semibold text-[12.5px] border-none">
                        Approve
                      </Button>
                      <Button onClick={() => rejectMut.mutate({ id: r.id, notes: "Rejected" })} variant="outline" className="h-8 px-3.5 border-[#CBD5E1] text-[#475569] hover:bg-[#FEF2F2] hover:text-[#DC2626] hover:border-[#FECACA] font-medium text-[12.5px]">
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* REQUEST OVERTIME SHEET */}
      <Sheet open={requestSheetOpen} onOpenChange={setRequestSheetOpen}>
        <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-[480px]">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Request overtime
            </SheetTitle>
            <SheetDescription>Submit a new overtime request</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCreateRequest} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label htmlFor="ot-date">Date</Label>
                <Input
                  id="ot-date"
                  type="date"
                  value={workDate}
                  onChange={(e) => setWorkDate(e.target.value)}
                  className="h-9.5"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ot-hours">Hours</Label>
                <Input
                  id="ot-hours"
                  type="number"
                  step="0.5"
                  placeholder="e.g. 2.0"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  className="h-9.5"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ot-reason">Reason</Label>
                <Textarea
                  id="ot-reason"
                  placeholder="e.g. Late night server deployment"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="min-h-[100px]"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ot-in">Check-in (Optional)</Label>
                <Input
                  id="ot-in"
                  type="datetime-local"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="h-9.5"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ot-out">Check-out (Optional)</Label>
                <Input
                  id="ot-out"
                  type="datetime-local"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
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

export default function OvertimePage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <OvertimeContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
