"use client"

import { useUser } from "@/lib/stores/auth-store"
import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { DashboardLayout } from "@/components/layout/dashboard-layout"
import { ClientOnly } from "@/components/client-only"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { getRoleDisplayName, getRoleBadgeColor } from "@/lib/role-utils"
import { 
  Users, 
  Clock, 
  DollarSign, 
  Briefcase, 
  FolderKanban, 
  MessageSquare,
  BarChart3
} from "lucide-react"

function DashboardContent() {
  const user = useUser()

  if (!user) return null

  const getDashboardStats = () => {
    // This would typically come from API calls
    const stats = {
      totalEmployees: 0,
      todayAttendance: 0,
      pendingRequests: 0,
      activeProjects: 0,
    }

    return stats
  }

  const stats = getDashboardStats()

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{`Welcome back, ${user.firstName}!`}</h1>
          <p className="text-muted-foreground">{`Here's what's happening with your ${getRoleDisplayName(user.role).toLowerCase()} dashboard today.`}</p>
        </div>
        <Badge variant="secondary" className={getRoleBadgeColor(user.role)}>
          {getRoleDisplayName(user.role)}
        </Badge>
      </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold">{stats.totalEmployees}</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  +2 from last month
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Today's Attendance</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold">{stats.todayAttendance}</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  +12% from yesterday
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold">{stats.pendingRequests}</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  -3 from last week
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
                <FolderKanban className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-xl sm:text-2xl font-bold">{stats.activeProjects}</div>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  +1 new project
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="flex items-center space-x-3 p-3 md:p-4 border rounded-lg hover:bg-muted/50 cursor-pointer">
                  <Users className="h-6 w-6 md:h-8 md:w-8 text-primary" />
                  <div>
                    <h3 className="font-medium text-sm md:text-base">Manage Employees</h3>
                    <p className="text-xs md:text-sm text-muted-foreground">View and manage team members</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-3 p-3 md:p-4 border rounded-lg hover:bg-muted/50 cursor-pointer">
                  <Clock className="h-6 w-6 md:h-8 md:w-8 text-primary" />
                  <div>
                    <h3 className="font-medium text-sm md:text-base">Attendance</h3>
                    <p className="text-xs md:text-sm text-muted-foreground">Track employee attendance</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-3 p-3 md:p-4 border rounded-lg hover:bg-muted/50 cursor-pointer">
                  <DollarSign className="h-6 w-6 md:h-8 md:w-8 text-primary" />
                  <div>
                    <h3 className="font-medium text-sm md:text-base">Payroll</h3>
                    <p className="text-xs md:text-sm text-muted-foreground">Manage salary and benefits</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
  )
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardLayout>
        <ClientOnly>
          <DashboardContent />
        </ClientOnly>
      </DashboardLayout>
    </ProtectedRoute>
  )
}
