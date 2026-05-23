"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, Mail, Phone, RefreshCw, AlertTriangle, Network, Users as UsersIcon } from "lucide-react"
import { useUser } from "@/lib/stores/auth-store"
import { useTeamMembers, useEmployees, useEmployeeManagers } from "@/lib/hooks/use-employees"
import { ListPageSkeleton } from "@/components/ui/skeletons"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { OrgChart } from "@/components/team/org-chart"

function TeamContent() {
  const user = useUser()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedAssigneeId, setSelectedAssigneeId] = useState("me")
  const isManager = user?.role === "MANAGER"
  const canSelectAssignee = user?.role === "ADMIN" || user?.role === "HR"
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
      MANAGER: "Manager", HR: "HR", EMPLOYEE: "Employee", ADMIN: "Admin",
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
            Retry
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Team & Hierarchy</h1>
          <p className="text-muted-foreground mt-1">
            Manage your direct reports and view the organization structure.
          </p>
        </div>
      </div>

      <Tabs defaultValue="list" className="space-y-6">
        <TabsList className="grid w-full sm:w-[400px] grid-cols-2">
          <TabsTrigger value="list" className="flex items-center gap-2">
             <UsersIcon className="h-4 w-4" />
             My Team
          </TabsTrigger>
          <TabsTrigger value="org-chart" className="flex items-center gap-2">
             <Network className="h-4 w-4" />
             Org Chart
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search team members..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            {canSelectAssignee && (
              <Select value={selectedAssigneeId} onValueChange={setSelectedAssigneeId}>
                <SelectTrigger className="w-full md:w-[280px]">
                  <SelectValue placeholder="View team of..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="me">My Team</SelectItem>
                  {assignableLeads.map((lead: any) => (
                    <SelectItem key={lead.id} value={lead.id}>
                      Team: {lead.firstName} {lead.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base">Team Roster</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {filtered.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground">
                  No team members found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-[300px]">Employee</TableHead>
                        <TableHead>Department & Position</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead className="text-right">Contact</TableHead>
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
                              {m.phoneNumber && (
                                <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                  <a href={`tel:${m.phoneNumber}`} title={m.phoneNumber}>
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
