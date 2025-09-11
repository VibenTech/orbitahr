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
  FileText,
  BarChart3,
  UserPlus,
  Calendar,
  Briefcase,
  TrendingUp,
  AlertCircle,
  CheckCircle
} from "lucide-react"
import Link from "next/link"

function HRDashboardContent() {
  const user = useUser()

  if (!user) return null

  // Mock data - in real app, this would come from API calls
  const stats = {
    totalEmployees: 156,
    newHires: 8,
    pendingLeaves: 12,
    activeJobPostings: 5,
    payrollProcessed: 98,
    attendanceRate: 94.2,
    upcomingReviews: 15,
    departmentCount: 8
  }

  const recentHRActivities = [
    { id: 1, action: "New employee onboarded", employee: "Sarah Johnson", department: "Engineering", time: "2 hours ago", type: "success" },
    { id: 2, action: "Leave request approved", employee: "Mike Chen", department: "Marketing", time: "4 hours ago", type: "info" },
    { id: 3, action: "Payroll processed for March", employee: "System", department: "All", time: "6 hours ago", type: "success" },
    { id: 4, action: "Performance review scheduled", employee: "Lisa Wang", department: "Sales", time: "1 day ago", type: "warning" },
    { id: 5, action: "Job posting published", employee: "HR Team", department: "Engineering", time: "2 days ago", type: "info" }
  ]

  const departmentStats = [
    { name: "Engineering", employees: 45, attendance: 96.5, projects: 8 },
    { name: "Marketing", employees: 22, attendance: 92.1, projects: 5 },
    { name: "Sales", employees: 28, attendance: 89.3, projects: 6 },
    { name: "HR", employees: 8, attendance: 98.7, projects: 2 },
    { name: "Finance", employees: 12, attendance: 95.2, projects: 3 },
    { name: "Operations", employees: 18, attendance: 91.8, projects: 4 },
    { name: "Design", employees: 15, attendance: 93.4, projects: 7 },
    { name: "Support", employees: 8, attendance: 90.5, projects: 1 }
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
            HR Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">
            Welcome back, {user.firstName}! Here's your HR overview.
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
              +{stats.newHires} new hires this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.attendanceRate}%</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Company-wide average
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Leaves</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.pendingLeaves}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Require approval
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Job Postings</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.activeJobPostings}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Currently recruiting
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
            {hasPermission(user.role, 'manage_employees') && (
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
                    <div className="text-xs text-muted-foreground">Track employee attendance</div>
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
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity & Department Overview */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              Recent HR Activities
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentHRActivities.map((activity) => (
                <div key={activity.id} className="flex items-start space-x-3">
                  {getActivityIcon(activity.type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{activity.action}</p>
                    <p className="text-xs text-muted-foreground">
                      {activity.employee} • {activity.department} • {activity.time}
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
              <TrendingUp className="h-5 w-5 text-primary" />
              Department Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {departmentStats.slice(0, 6).map((dept, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{dept.name}</p>
                    <p className="text-xs text-muted-foreground">{dept.employees} employees</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">{dept.attendance}%</p>
                    <p className="text-xs text-muted-foreground">attendance</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* HR Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              Payroll Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{stats.payrollProcessed}%</div>
              <p className="text-sm text-muted-foreground">Processed this month</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className="bg-green-600 h-2 rounded-full" 
                  style={{ width: `${stats.payrollProcessed}%` }}
                ></div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              Upcoming Reviews
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{stats.upcomingReviews}</div>
              <p className="text-sm text-muted-foreground">Performance reviews</p>
              <p className="text-xs text-muted-foreground mt-1">Scheduled this month</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-600" />
              Pending Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{stats.pendingLeaves}</div>
              <p className="text-sm text-muted-foreground">Leave requests</p>
              <p className="text-xs text-muted-foreground mt-1">Awaiting approval</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function HRDashboardPage() {
  return (
    <ClientOnly>
      <HRDashboardContent />
    </ClientOnly>
  )
}