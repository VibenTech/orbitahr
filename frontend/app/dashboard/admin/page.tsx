"use client"

import { useUser } from "@/lib/stores/auth-store"
import { ClientOnly } from "@/components/client-only"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getRoleDisplayName, getRoleBadgeColor, hasPermission } from "@/lib/role-utils"
import { 
  Users, 
  Clock, 
  DollarSign, 
  FolderKanban, 
  MessageSquare,
  BarChart3,
  UserPlus,
  FileText,
  Settings,
  Briefcase,
  Calendar,
  AlertCircle
} from "lucide-react"
import Link from "next/link"

function AdminDashboardContent() {
  const user = useUser()

  if (!user) return null

  // Mock data - in real app, this would come from API calls
  const stats = {
    totalEmployees: 156,
    todayAttendance: 142,
    pendingRequests: 8,
    activeProjects: 12,
    totalDepartments: 8,
    monthlyRevenue: 125000,
    upcomingHolidays: 3,
    systemAlerts: 2
  }

  const recentActivities = [
    { id: 1, action: "New employee onboarded", user: "John Doe", time: "2 hours ago", type: "success" },
    { id: 2, action: "Leave request approved", user: "Jane Smith", time: "4 hours ago", type: "info" },
    { id: 3, action: "Payroll processed", user: "System", time: "6 hours ago", type: "success" },
    { id: 4, action: "Project deadline approaching", user: "Mobile App Project", time: "1 day ago", type: "warning" },
    { id: 5, action: "System maintenance scheduled", user: "IT Team", time: "2 days ago", type: "info" }
  ]

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'success': return <div className="w-2 h-2 bg-green-500 rounded-full"></div>
      case 'warning': return <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
      case 'error': return <div className="w-2 h-2 bg-red-500 rounded-full"></div>
      default: return <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Admin Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">
            Welcome back, {user.firstName}! Here's your complete system overview.
          </p>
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
              +5 from last month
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
              {Math.round((stats.todayAttendance / stats.totalEmployees) * 100)}% attendance rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.pendingRequests}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Requires your attention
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
              Across {stats.totalDepartments} departments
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {hasPermission(user.role, 'manage_users') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/employees">
                  <UserPlus className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">Manage Employees</div>
                    <div className="text-xs text-muted-foreground">Add, edit, or remove employees</div>
                  </div>
                </Link>
              </Button>
            )}

            {hasPermission(user.role, 'manage_attendance') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/attendance">
                  <Clock className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">Attendance</div>
                    <div className="text-xs text-muted-foreground">Track and manage attendance</div>
                  </div>
                </Link>
              </Button>
            )}

            {hasPermission(user.role, 'manage_payroll') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/payroll">
                  <DollarSign className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">Payroll</div>
                    <div className="text-xs text-muted-foreground">Manage salaries and benefits</div>
                  </div>
                </Link>
              </Button>
            )}

            {hasPermission(user.role, 'manage_projects') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/projects">
                  <FolderKanban className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">Projects</div>
                    <div className="text-xs text-muted-foreground">Manage all projects</div>
                  </div>
                </Link>
              </Button>
            )}

            {hasPermission(user.role, 'manage_jobs') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/jobs">
                  <Briefcase className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">Job Postings</div>
                    <div className="text-xs text-muted-foreground">Manage job openings</div>
                  </div>
                </Link>
              </Button>
            )}

            <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
              <Link href="/settings">
                <Settings className="h-6 w-6 text-primary" />
                <div className="text-left">
                  <div className="font-medium">Settings</div>
                  <div className="text-xs text-muted-foreground">System configuration</div>
                </div>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity & System Status */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentActivities.map((activity) => (
                <div key={activity.id} className="flex items-start space-x-3">
                  {getActivityIcon(activity.type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{activity.action}</p>
                    <p className="text-xs text-muted-foreground">
                      {activity.user} • {activity.time}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-primary" />
              System Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span className="text-sm font-medium">System Health</span>
                </div>
                <Badge variant="secondary" className="bg-green-100 text-green-800">Operational</Badge>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                  <span className="text-sm font-medium">Database Performance</span>
                </div>
                <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Monitoring</Badge>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span className="text-sm font-medium">API Services</span>
                </div>
                <Badge variant="secondary" className="bg-green-100 text-green-800">Online</Badge>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span className="text-sm font-medium">Backup Status</span>
                </div>
                <Badge variant="secondary" className="bg-blue-100 text-blue-800">Scheduled</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function AdminDashboardPage() {
  return (
    <ClientOnly>
      <AdminDashboardContent />
    </ClientOnly>
  )
}