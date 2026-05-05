"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Search, Users, Mail, Phone, RefreshCw, AlertTriangle } from "lucide-react"
import { useUser } from "@/lib/stores/auth-store"
import { useTeamMembers, useEmployees, useEmployeeManagers } from "@/lib/hooks/use-employees"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"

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
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <BrandSpinner />
          <p className="text-muted-foreground">Loading your team...</p>
        </div>
      </div>
    )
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
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">My Team</h1>
          <p className="text-muted-foreground mt-1">
            {teamMembers.length} assigned employee{teamMembers.length !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {canSelectAssignee && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">View Assigned Employees By Lead</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-w-md space-y-2">
              <p className="text-sm text-muted-foreground">
                Select a manager, HR, or admin to view the employees assigned to them.
              </p>
              <Select value={selectedAssigneeId} onValueChange={setSelectedAssigneeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select lead" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="me">My Assignments</SelectItem>
                  {assignableLeads.map((lead) => (
                    <SelectItem key={lead.id} value={lead.id}>
                      {lead.firstName} {lead.lastName} ({lead.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamMembers.length}</div>
            <p className="text-xs text-muted-foreground">Assigned employees</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <Users className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {teamMembers.filter((m: any) => m.isActive).length}
            </div>
            <p className="text-xs text-muted-foreground">Currently active</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Departments</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {new Set(teamMembers.map((m: any) => m.department?.id).filter(Boolean)).size}
            </div>
            <p className="text-xs text-muted-foreground">Across departments</p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search team members..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Team Members
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                {teamMembers.length === 0 ? "No team members assigned" : "No results found"}
              </h3>
              <p className="text-muted-foreground">
                {teamMembers.length === 0
                  ? "Employees will appear here once they are assigned to you."
                  : "Try a different search term."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Position</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((member: any) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <span className="text-xs font-semibold text-primary">
                              {member.firstName?.[0]}{member.lastName?.[0]}
                            </span>
                          </div>
                          <div>
                            <div className="font-medium">{member.firstName} {member.lastName}</div>
                            <div className="text-sm text-muted-foreground">{member.email}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{getRoleBadge(member.role)}</TableCell>
                      <TableCell>
                        <span className="text-sm">{member.department?.name || "—"}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{member.position?.title || "—"}</span>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {member.email && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Mail className="h-3 w-3" />
                              {member.email}
                            </div>
                          )}
                          {member.phone && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Phone className="h-3 w-3" />
                              {member.phone}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={member.isActive
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-600"}
                        >
                          {member.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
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
