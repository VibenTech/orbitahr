"use client"

import { useUser } from "@/lib/stores/auth-store"
import { ClientOnly } from "@/components/client-only"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getRoleDisplayName, getRoleBadgeColor, hasPermission } from "@/lib/role-utils"
import { Clock, FolderKanban, User, Calendar, CheckCircle, DollarSign, FileText, MessageSquare, Target, TrendingUp } from "lucide-react"
import Link from "next/link"

function EmployeeDashboardContent() {
  const user = useUser()

  if (!user) return null

  // Mock data - in real app, this would come from API calls
  const stats = {
    hoursThisWeek: 38.5,
    attendanceRate: 98.2,
    activeProjects: 4,
    leaveBalance: 12,
    pendingTasks: 3,
    completedTasks: 15,
    upcomingDeadlines: 2,
    performanceScore: 4.3
  }

  const recentTasks = [
    { id: 1, title: "Complete user authentication", project: "Mobile App Project", status: "in_progress", dueDate: "Today", priority: "high" },
    { id: 2, title: "Review design mockups", project: "Website Redesign", status: "pending", dueDate: "Tomorrow", priority: "medium" },
    { id: 3, title: "Update documentation", project: "API Documentation", status: "completed", dueDate: "This Week", priority: "low" },
    { id: 4, title: "Code review for payment module", project: "E-commerce Platform", status: "in_progress", dueDate: "Friday", priority: "high" }
  ]

  const upcomingEvents = [
    { id: 1, title: "Team Standup", description: "Daily sync meeting", time: "9:00 AM", type: "meeting" },
    { id: 2, title: "Performance Review", description: "Q4 evaluation with manager", time: "Friday", type: "review" },
    { id: 3, title: "Company All-Hands", description: "Monthly company meeting", time: "Next Week", type: "company" },
    { id: 4, title: "Project Deadline", description: "Mobile App Phase 1", time: "Next Friday", type: "deadline" }
  ]

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed': return <Badge className="bg-green-100 text-green-800">Completed</Badge>
      case 'in_progress': return <Badge className="bg-blue-100 text-blue-800">In Progress</Badge>
      case 'pending': return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>
      default: return <Badge variant="secondary">Unknown</Badge>
    }
  }

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'high': return <Badge variant="destructive">High</Badge>
      case 'medium': return <Badge className="bg-yellow-100 text-yellow-800">Medium</Badge>
      case 'low': return <Badge variant="secondary">Low</Badge>
      default: return <Badge variant="outline">Normal</Badge>
    }
  }

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'meeting': return <Calendar className="h-4 w-4 text-blue-600" />
      case 'review': return <User className="h-4 w-4 text-green-600" />
      case 'company': return <MessageSquare className="h-4 w-4 text-purple-600" />
      case 'deadline': return <Target className="h-4 w-4 text-red-600" />
      default: return <Calendar className="h-4 w-4 text-gray-600" />
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            My Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">
            Welcome back, {user.firstName}! Here's your personal overview.
          </p>
        </div>
        <Badge variant="secondary" className={getRoleBadgeColor(user.role)}>
          {getRoleDisplayName(user.role)}
        </Badge>
      </div>

      {/* Personal Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Hours This Week</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.hoursThisWeek}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              <span className="text-green-600">+2.5</span> from last week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Attendance Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.attendanceRate}%</div>
            <p className="text-xs sm:text-sm text-muted-foreground">This month</p>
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
              <span className="text-blue-600">{stats.upcomingDeadlines}</span> due this week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Leave Balance</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.leaveBalance}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">days remaining</p>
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
            {hasPermission(user.role, 'manage_own_attendance') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/attendance">
                  <Clock className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">My Attendance</div>
                    <div className="text-xs text-muted-foreground">Check in/out and view records</div>
                  </div>
                </Link>
              </Button>
            )}

            {hasPermission(user.role, 'view_assigned_tasks') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/projects">
                  <FolderKanban className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">My Projects</div>
                    <div className="text-xs text-muted-foreground">View assigned projects</div>
                  </div>
                </Link>
              </Button>
            )}

            {hasPermission(user.role, 'view_own_payroll') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/payroll">
                  <DollarSign className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">My Payroll</div>
                    <div className="text-xs text-muted-foreground">View payslips and benefits</div>
                  </div>
                </Link>
              </Button>
            )}

            <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
              <Link href="/leave">
                <Calendar className="h-6 w-6 text-primary" />
                <div className="text-left">
                  <div className="font-medium">Leave Management</div>
                  <div className="text-xs text-muted-foreground">Request and track leave</div>
                </div>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recent Activity & Upcoming */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              My Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentTasks.map((task) => (
                <div key={task.id} className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{task.title}</p>
                    <p className="text-sm text-muted-foreground">{task.project}</p>
                  </div>
                  <div className="flex items-center space-x-2 ml-2">
                    {getStatusBadge(task.status)}
                    {getPriorityBadge(task.priority)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Upcoming Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {upcomingEvents.map((event) => (
                <div key={event.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {getEventIcon(event.type)}
                    <div>
                      <p className="font-medium">{event.title}</p>
                      <p className="text-sm text-muted-foreground">{event.description}</p>
                    </div>
                  </div>
                  <Badge variant="outline">{event.time}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Performance Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Performance Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">{stats.completedTasks}</div>
              <p className="text-sm text-muted-foreground">Tasks Completed</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className="bg-primary h-2 rounded-full" 
                  style={{ width: `${Math.min((stats.completedTasks / 20) * 100, 100)}%` }}
                ></div>
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{stats.performanceScore}/5</div>
              <p className="text-sm text-muted-foreground">Performance Score</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className="bg-green-600 h-2 rounded-full" 
                  style={{ width: `${(stats.performanceScore / 5) * 100}%` }}
                ></div>
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">{stats.pendingTasks}</div>
              <p className="text-sm text-muted-foreground">Pending Tasks</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className="bg-orange-600 h-2 rounded-full" 
                  style={{ width: `${Math.min((stats.pendingTasks / 10) * 100, 100)}%` }}
                ></div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function EmployeeDashboardPage() {
  return (
    <ClientOnly>
      <EmployeeDashboardContent />
    </ClientOnly>
  )
}
