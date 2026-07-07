"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Users,
  Search,
  Calendar,
  Clock,
  TrendingUp,
  Mail,
  Phone,
  RefreshCw,
  AlertTriangle,
} from "lucide-react"
import { useUser } from "@/lib/stores/auth-store"
import { useTeamMembers } from "@/lib/hooks/use-employees"
import { useLeaveRequests } from "@/lib/hooks/use-leave"
import { ListPageSkeleton } from "@/components/ui/skeletons"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"
import Link from "next/link"

function TeamContent() {
  const { t } = useTranslation()
  const user = useUser()
  const [searchTerm, setSearchTerm] = useState("")

  const {
    data: teamMembers = [],
    isLoading,
    error,
    refetch,
  } = useTeamMembers(user?.id || "")

  const { data: pendingRequests = [] } = useLeaveRequests({ status: "PENDING", managerId: user?.id })

  const filtered = teamMembers.filter((m: any) => {
    const name = `${m.firstName} ${m.lastName}`.toLowerCase()
    const email = (m.email || "").toLowerCase()
    const q = searchTerm.toLowerCase()
    return name.includes(q) || email.includes(q)
  })

  // Get status color configs
  const getStatusBadgeMeta = (st?: string | null) => {
    const s = st?.toUpperCase() || "ACTIVE"
    if (s === "ON_LEAVE" || s === "LEAVE") {
      return {
        label: "On leave",
        badge: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
        dot: "bg-[#D97706]",
      }
    }
    if (s === "NOTICE") {
      return {
        label: "Notice",
        badge: "bg-[#FEF2F2] text-[#DC2626] border-[#FEE2E2]",
        dot: "bg-[#DC2626]",
      }
    }
    return {
      label: "Active",
      badge: "bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]",
      dot: "bg-[#059669]",
    }
  }

  if (isLoading) {
    return <ListPageSkeleton statCount={3} rows={4} cols={4} />
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <AlertTriangle className="h-8 w-8 text-destructive mx-auto" />
          <p className="text-destructive">{(error as Error).message}</p>
          <Button onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t("common.retry")}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Breadcrumb & Welcome header */}
      <div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-[#94A3B8]">
          <Link href="/dashboard" className="hover:text-foreground">People</Link>
          <span>›</span>
          <span className="text-[#475569] font-medium">Team</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mt-3.5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">My team</h1>
            <p className="text-sm text-[#64748B] mt-1">
              {filtered.length} direct reports · Engineering — Platform
            </p>
          </div>
          <Button
            variant="outline"
            className="h-9 px-3.5 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]"
            onClick={() => toast.success("Opening 1:1 scheduler...")}
          >
            1:1 schedule
          </Button>
        </div>
      </div>

      {/* Team Roster Tabs */}
      <Tabs defaultValue="list" className="space-y-5">
        <TabsList className="flex h-auto p-1 bg-muted/50 rounded-xl w-fit">
          <TabsTrigger value="list" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:shadow-sm">
            <Users className="h-4 w-4" />
            Team Roster
          </TabsTrigger>
          <TabsTrigger value="capacity" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:shadow-sm">
            <Calendar className="h-4 w-4" />
            Capacity
          </TabsTrigger>
          <TabsTrigger value="performance" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:shadow-sm">
            <TrendingUp className="h-4 w-4" />
            Performance
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-5">
          {/* Team Stat Cards Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* In Today */}
            <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-5">
              <h3 className="text-[13px] font-medium text-[#64748B]">In today</h3>
              <div className="text-[24px] font-bold text-[#0F172A] mt-2 tabular-nums">
                {teamMembers.length - teamMembers.filter((m: any) => m.status === 'ON_LEAVE').length}<span className="text-[14px] text-[#64748B] font-medium"> / {teamMembers.length}</span>
              </div>
              <div className="text-[12px] text-[#64748B] mt-1">
                {teamMembers.filter((m: any) => m.status === 'ON_LEAVE').map((m: any) => m.firstName).join(", ")
                  ? `${teamMembers.filter((m: any) => m.status === 'ON_LEAVE').map((m: any) => m.firstName).join(", ")} on leave`
                  : "All team members in today"}
              </div>
            </Card>

            {/* Awaiting My Approval */}
            <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-5">
              <h3 className="text-[13px] font-medium text-[#64748B]">Awaiting my approval</h3>
              <div className="text-[24px] font-bold text-[#0F172A] mt-2 tabular-nums">{pendingRequests.length}</div>
              <Link href="/leave">
                <div className="text-[12px] text-[#2563EB] hover:underline font-medium mt-1 cursor-pointer">
                  {pendingRequests.length} leave request{pendingRequests.length === 1 ? "" : "s"} →
                </div>
              </Link>
            </Card>

            {/* Team Pulse */}
            <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-5">
              <h3 className="text-[13px] font-medium text-[#64748B]">Team pulse</h3>
              <div className="text-[24px] font-bold text-[#0F172A] mt-2 tabular-nums">
                8.2<span className="text-[14px] text-[#64748B] font-medium"> / 10</span>
              </div>
              <div className="text-[12px] text-[#059669] mt-1 font-medium">↗ +0.4 vs last sprint</div>
            </Card>
          </div>

          {/* Search box toolbar */}
          <div className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search team members..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-9.5 text-[13.5px]"
              />
            </div>
          </div>

          {/* Direct Reports List */}
          <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-2xl overflow-hidden">
            <div className="p-4 px-5 border-b border-[#F1F5F9] flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-[#0F172A]">Direct reports</h3>
              <span className="text-[12.5px] text-[#64748B]">Sorted by next 1:1</span>
            </div>
            {filtered.length === 0 ? (
              <div className="p-16 text-center text-[#64748B] text-sm">
                No team roster records located.
              </div>
            ) : (
              <div className="divide-y divide-[#F1F5F9]">
                {filtered.map((t: any, idx) => {
                  const meta = getStatusBadgeMeta(t.status || (t.isActive ? "ACTIVE" : "ON_LEAVE"))
                  const initials = `${t.firstName?.[0] || ""}${t.lastName?.[0] || ""}`.toUpperCase() || "TM"
                  
                  // illustrative dates/balances
                  const oneOnOnes = [
                    "Tomorrow at 10:00",
                    "Thursday at 14:00",
                    "Next Monday at 11:30",
                    "Next Tuesday at 15:00",
                  ]
                  const oneOnOne = oneOnOnes[idx % oneOnOnes.length]
                  const leaveDays = [14, 18, 9, 22][idx % 4]

                  return (
                    <div
                      key={t.id}
                      className="p-3.5 px-5 flex items-center gap-4 hover:bg-[#F8FAFC] transition-colors cursor-pointer flex-wrap"
                    >
                      {/* Initials Badge */}
                      <div className="w-9 h-9 rounded-full bg-primary/10 text-primary text-[12.5px] font-bold flex items-center justify-center shrink-0">
                        {initials}
                      </div>

                      {/* Name & Role */}
                      <div className="w-[200px] shrink-0">
                        <div className="font-semibold text-[#0F172A] text-[14px]">
                          {t.firstName} {t.lastName}
                        </div>
                        <div className="text-[12.5px] text-[#64748B] mt-0.5">
                          {t.position?.title || t.roleRef?.name || t.role}
                        </div>
                      </div>

                      {/* Status Badge */}
                      <span className={`inline-flex items-center gap-1.5 font-semibold text-[12px] border px-2.5 py-0.5 rounded-full shrink-0 ${meta.badge}`}>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                        {meta.label}
                      </span>

                      <div className="flex-1 min-w-0" />

                      {/* 1:1 Time Slot */}
                      <div className="text-[12.5px] text-[#64748B] whitespace-nowrap">
                        Next 1:1 · <span className="text-[#334155] font-semibold">{oneOnOne}</span>
                      </div>

                      {/* Leave balance */}
                      <div className="text-[12.5px] text-[#64748B] whitespace-nowrap">
                        Leave balance · <span className="text-[#334155] font-semibold font-mono">{leaveDays}d</span>
                      </div>

                      {/* Profile Button link */}
                      <Link href={`/employees/${t.id}`}>
                        <Button className="h-7 px-3 border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC] font-semibold text-[12.5px]">
                          Profile
                        </Button>
                      </Link>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="capacity">
          <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-12 text-center text-muted-foreground">
            Capacity calendar visualization coming soon in Phase 3.
          </Card>
        </TabsContent>

        <TabsContent value="performance">
          <Card className="bg-white border-[#E2E8F0] shadow-sm rounded-xl p-12 text-center text-muted-foreground">
            Performance assessment matrix coming soon in Phase 5 & 6.
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default function TeamPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <TeamContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
