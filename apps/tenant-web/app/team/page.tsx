"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, Mail, Phone, RefreshCw, AlertTriangle, Network, Users as UsersIcon, Calendar as CalendarIcon, TrendingUp } from "lucide-react"
import { useUser } from "@/lib/stores/auth-store"
import { useTeamMembers, useEmployees, useEmployeeManagers } from "@/lib/hooks/use-employees"
import { useTeamLeaveRequests } from "@/lib/hooks/use-leave"
import { ListPageSkeleton, TableSkeleton } from "@/components/ui/skeletons"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { useHasPermission } from "@/components/auth/permission-guard"
import { ClientOnly } from "@/components/client-only"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { OrgChart } from "@/components/team/org-chart"
import { format, addDays, startOfWeek, endOfWeek, isWithinInterval } from "date-fns"
import { useTranslation } from "react-i18next"

function TeamContent() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedAssigneeId, setSelectedAssigneeId] = useState("me")
  const isManager = hasPermission("team:view")
  const isAdminOrHR = hasPermission("employees:view")
  const canSelectAssignee = isAdminOrHR
  const assigneeId = selectedAssigneeId === "me" ? user?.id : selectedAssigneeId

  const { data: assignableLeads = [] } = useEmployeeManagers()
  const {
    data: managerTeamMembers = [],
    isLoading: managerLoading,
    error: managerError,
    refetch: refetchManager,
  } = useTeamMembers(user?.id || "")
  const {
    data: selectedAssigneeMembers = [],
    isLoading: selectedAssigneeLoading,
    error: selectedAssigneeError,
    refetch: refetchSelectedAssignee,
  } = useEmployees(
    assigneeId
      ? {
          manager: assigneeId,
          limit: 200,
        }
      : {},
  )
  const teamMembers = isManager ? managerTeamMembers : selectedAssigneeMembers
  const isLoading = isManager ? managerLoading : selectedAssigneeLoading
  const error = isManager ? managerError : selectedAssigneeError
  const refetch = isManager ? refetchManager : refetchSelectedAssignee

  // Team Leave for Capacity View
  const nextWeekStart = startOfWeek(addDays(new Date(), 7), { weekStartsOn: 1 })
  const nextWeekEnd = endOfWeek(nextWeekStart, { weekStartsOn: 1 })
  
  const { data: leaveRequestsRes, isLoading: leaveLoading } = useTeamLeaveRequests(assigneeId || "", {
    status: 'APPROVED',
  })
  const teamLeaves = leaveRequestsRes || []

  const nextWeekLeaves = teamLeaves.filter((l: any) => {
    const start = new Date(l.startDate)
    const end = new Date(l.endDate)
    return isWithinInterval(start, { start: nextWeekStart, end: nextWeekEnd }) ||
           isWithinInterval(end, { start: nextWeekStart, end: nextWeekEnd }) ||
           (start < nextWeekStart && end > nextWeekEnd)
  })

  const filtered = teamMembers.filter((m: any) => {
    const name = `${m.firstName} ${m.lastName}`.toLowerCase()
    const email = (m.email || "").toLowerCase()
    const q = searchTerm.toLowerCase()
    return name.includes(q) || email.includes(q)
  })

  const getRoleBadge = (role: string) => {
    const colors: Record<string, string> = {
      MANAGER: "bg-blue-100 text-blue-800",
      HR: "bg-green-100 text-green-800",
      EMPLOYEE: "bg-gray-100 text-gray-800",
      ADMIN: "bg-red-100 text-red-800",
    }
    const labels: Record<string, string> = {
      MANAGER: t('dashboard.manager'), HR: t('dashboard.hr'), EMPLOYEE: t('dashboard.employee'), ADMIN: t('dashboard.admin'),
    }
    return <Badge className={colors[role] || "bg-gray-100 text-gray-800"}>{labels[role] || role}</Badge>
  }

  if (!user) return null

  if (isLoading) {
    return <ListPageSkeleton statCount={4} rows={6} cols={5} />
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <AlertTriangle className="h-8 w-8 text-destructive mx-auto" />
          <p className="text-destructive">{(error as Error).message}</p>
          <Button onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t('common.retry')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pt-2 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight flex items-center gap-2">
            <UsersIcon className="h-5 w-5 text-primary" />
            {t('team.title')}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t('team.subtitle')}
          </p>
        </div>
      </div>

      <Tabs defaultValue="list" className="space-y-6">
        <TabsList className="flex h-auto p-1 bg-muted/50 rounded-xl w-fit">
          <TabsTrigger value="list" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:shadow-sm">
             <UsersIcon className="h-4 w-4" />
             {t('team.my_team')}
          </TabsTrigger>
          <TabsTrigger value="capacity" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:shadow-sm">
             <CalendarIcon className="h-4 w-4" />
             {t('team.capacity')}
          </TabsTrigger>
          {(isAdminOrHR || isManager) && (
            <TabsTrigger value="performance" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:shadow-sm">
               <TrendingUp className="h-4 w-4" />
               {t('team.performance')}
            </TabsTrigger>
          )}
          <TabsTrigger value="org-chart" className="flex items-center gap-2 px-4 py-2 rounded-lg data-[state=active]:shadow-sm">
             <Network className="h-4 w-4" />
             {t('team.org_chart')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('team.search_placeholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            {canSelectAssignee && (
              <Select value={selectedAssigneeId} onValueChange={setSelectedAssigneeId}>
                <SelectTrigger className="w-full md:w-[280px]">
                  <SelectValue placeholder={t('team.view_team_of')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="me">{t('team.my_team')}</SelectItem>
                  {assignableLeads.map((lead: any) => (
                    <SelectItem key={lead.id} value={lead.id}>
                      {t('team.team_of', { name: `${lead.firstName} ${lead.lastName}` })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base">{t('team.team_roster')}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {filtered.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground">
                  {t('team.no_members')}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-[300px]">{t('employees.employee')}</TableHead>
                        <TableHead>{t('employees.department')} & {t('employees.position')}</TableHead>
                        <TableHead>{t('employees.role')}</TableHead>
                        <TableHead className="text-right">{t('employees.contact')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((m: any) => (
                        <TableRow key={m.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                                {m.firstName[0]}{m.lastName[0]}
                              </div>
                              <div className="flex flex-col">
                                <span className="font-medium">{m.firstName} {m.lastName}</span>
                                <span className="text-xs text-muted-foreground">ID: {m.id.slice(0, 8)}</span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="text-sm">{m.department?.name || "—"}</span>
                              <span className="text-xs text-muted-foreground">{m.position?.title || "—"}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {getRoleBadge(m.role)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              {m.email && (
                                <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                  <a href={`mailto:${m.email}`} title={m.email}>
                                    <Mail className="h-4 w-4" />
                                  </a>
                                </Button>
                              )}
                              {(m.phone || m.phoneNumber) && (
                                <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                  <a href={`tel:${m.phone || m.phoneNumber}`} title={m.phone || m.phoneNumber}>
                                    <Phone className="h-4 w-4" />
                                  </a>
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="capacity" className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">{t('team.upcoming_availability')}</h2>
            <div className="text-sm text-muted-foreground text-right">
              {format(nextWeekStart, "MMM d")} - {format(nextWeekEnd, "MMM d, yyyy")}
            </div>
          </div>

          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base">{t('team.leaves_time_off')}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {leaveLoading ? (
                <div className="p-6"><TableSkeleton rows={3} /></div>
              ) : nextWeekLeaves.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground">
                  {t('team.full_capacity')}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('employees.employee')}</TableHead>
                        <TableHead>{t('profile.type')}</TableHead>
                        <TableHead>{t('team.period')}</TableHead>
                        <TableHead className="text-right">{t('team.duration')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {nextWeekLeaves.map((l: any) => (
                        <TableRow key={l.id}>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              <div className="h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold">
                                {l.user?.firstName?.[0]}{l.user?.lastName?.[0]}
                              </div>
                              {l.user?.firstName} {l.user?.lastName}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">{l.leaveType?.name}</Badge>
                          </TableCell>
                          <TableCell className="text-sm">
                            {format(new Date(l.startDate), "MMM d")} - {format(new Date(l.endDate), "MMM d")}
                          </TableCell>
                          <TableCell className="text-right font-bold text-sm">
                            {t('team.days', { count: l.daysRequested })}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance" className="space-y-6">
           <Card>
             <CardHeader>
               <CardTitle>{t('team.performance_summary')}</CardTitle>
             </CardHeader>
             <CardContent className="py-12 text-center text-muted-foreground">
               <TrendingUp className="h-12 w-12 mx-auto mb-4 opacity-20" />
               <p>{t('team.performance_coming_soon')}</p>
             </CardContent>
           </Card>
        </TabsContent>

        <TabsContent value="org-chart">
           <OrgChart />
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
