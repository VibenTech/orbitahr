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
  FolderKanban, 
  MessageSquare,
  BarChart3,
  UserCheck,
  Calendar,
  Target,
  TrendingUp,
  AlertTriangle
} from "lucide-react"
import Link from "next/link"

function ManagerDashboardContent() {
  const user = useUser()

  if (!user) return null

  // Mock data - in real app, this would come from API calls
  const stats = {
    teamSize: 12,
    teamAttendance: 11,
    teamProjects: 5,
    pendingApprovals: 3,
    teamProductivity: 87,
    overdueTasks: 2,
    upcomingDeadlines: 4,
    teamSatisfaction: 4.2
  }

  const teamMembers = [
    { id: 1, name: "Alice Johnson", role: "Senior Developer", status: "present", project: "Mobile App" },
    { id: 2, name: "Bob Smith", role: "UI Designer", status: "present", project: "Website Redesign" },
    { id: 3, name: "Carol Davis", role: "QA Engineer", status: "absent", project: "Testing Suite" },
    { id: 4, name: "David Wilson", role: "Backend Developer", status: "present", project: "API Development" },
    { id: 5, name: "Eva Brown", role: "Frontend Developer", status: "late", project: "Mobile App" }
  ]

  const upcomingTasks = [
    { id: 1, title: "Code review for authentication module", assignee: "Alice Johnson", dueDate: "Today", priority: "high" },
    { id: 2, title: "Design mockups for dashboard", assignee: "Bob Smith", dueDate: "Tomorrow", priority: "medium" },
    { id: 3, title: "API documentation update", assignee: "David Wilson", dueDate: "This week", priority: "low" },
    { id: 4, title: "Test case execution", assignee: "Carol Davis", dueDate: "Friday", priority: "high" }
  ]

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'present': return <Badge className="bg-green-100 text-green-800">Present</Badge>
      case 'absent': return <Badge variant="destructive">Absent</Badge>
      case 'late': return <Badge className="bg-yellow-100 text-yellow-800">Late</Badge>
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-4 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Manager Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">
            Welcome back, {user.firstName}! Here's your team overview.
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
            <CardTitle className="text-sm font-medium">Team Size</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.teamSize}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Direct reports
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Team Attendance</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.teamAttendance}/{stats.teamSize}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {Math.round((stats.teamAttendance / stats.teamSize) * 100)}% present today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.teamProjects}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {stats.upcomingDeadlines} deadlines this week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl sm:text-2xl font-bold">{stats.pendingApprovals}</div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Requires your review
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
            {hasPermission(user.role, 'view_team_data') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/team">
                  <Users className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">Team Overview</div>
                    <div className="text-xs text-muted-foreground">View team performance</div>
                  </div>
                </Link>
              </Button>
            )}

            {hasPermission(user.role, 'manage_team_attendance') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/attendance">
                  <Clock className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">Team Attendance</div>
                    <div className="text-xs text-muted-foreground">Track team attendance</div>
                  </div>
                </Link>
              </Button>
            )}

            {hasPermission(user.role, 'manage_team_projects') && (
              <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
                <Link href="/projects">
                  <FolderKanban className="h-6 w-6 text-primary" />
                  <div className="text-left">
                    <div className="font-medium">Team Projects</div>
                    <div className="text-xs text-muted-foreground">Manage team projects</div>
                  </div>
                </Link>
              </Button>
            )}

            <Button asChild variant="outline" className="h-auto p-4 flex flex-col items-start space-y-2">
              <Link href="/reports">
                <BarChart3 className="h-6 w-6 text-primary" />
                <div className="text-left">
                  <div className="font-medium">Team Reports</div>
                  <div className="text-xs text-muted-foreground">Generate team reports</div>
                </div>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Team Status & Upcoming Tasks */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-primary" />
              Team Status Today
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {teamMembers.map((member) => (
                <div key={member.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                      <span className="text-sm font-medium text-primary">
                        {member.name.split(' ').map(n => n[0]).join('')}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium">{member.name}</p>
                      <p className="text-xs text-muted-foreground">{member.role}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    {getStatusBadge(member.status)}
                    <p className="text-xs text-muted-foreground mt-1">{member.project}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              Upcoming Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {upcomingTasks.map((task) => (
                <div key={task.id} className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{task.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {task.assignee} • Due {task.dueDate}
                    </p>
                  </div>
                  <div className="ml-2">
                    {getPriorityBadge(task.priority)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Team Performance Metrics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Team Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-primary">{stats.teamProductivity}%</div>
              <p className="text-sm text-muted-foreground">Team Productivity</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className="bg-primary h-2 rounded-full" 
                  style={{ width: `${stats.teamProductivity}%` }}
                ></div>
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{stats.teamSatisfaction}/5</div>
              <p className="text-sm text-muted-foreground">Team Satisfaction</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className="bg-green-600 h-2 rounded-full" 
                  style={{ width: `${(stats.teamSatisfaction / 5) * 100}%` }}
                ></div>
              </div>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-bold text-red-600">{stats.overdueTasks}</div>
              <p className="text-sm text-muted-foreground">Overdue Tasks</p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className="bg-red-600 h-2 rounded-full" 
                  style={{ width: `${Math.min((stats.overdueTasks / 10) * 100, 100)}%` }}
                ></div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function ManagerDashboardPage() {
  return (
    <ClientOnly>
      <ManagerDashboardContent />
    </ClientOnly>
  )
}