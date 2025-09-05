import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Clock, FolderKanban, User, Calendar, CheckCircle } from "lucide-react"
import Link from "next/link"

export default function EmployeeDashboard() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-serif font-bold text-3xl mb-2">My Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here's your personal overview</p>
      </div>

      {/* Personal Stats */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Hours This Week</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">38.5</div>
            <p className="text-xs text-muted-foreground">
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
            <div className="text-2xl font-bold">98.2%</div>
            <p className="text-xs text-muted-foreground">This month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">4</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-blue-600">1</span> due this week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Leave Balance</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
            <p className="text-xs text-muted-foreground">days remaining</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Time Tracking
            </CardTitle>
            <CardDescription>Check in/out and view your attendance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link href="/my-attendance">View Attendance</Link>
              </Button>
              <Button variant="outline" asChild className="w-full bg-transparent">
                <Link href="/my-attendance/request">Request Leave</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderKanban className="h-5 w-5 text-primary" />
              My Projects
            </CardTitle>
            <CardDescription>View and manage your assigned projects</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link href="/projects">View Projects</Link>
              </Button>
              <Button variant="outline" asChild className="w-full bg-transparent">
                <Link href="/projects/tasks">My Tasks</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-primary" />
              Profile & Settings
            </CardTitle>
            <CardDescription>Update your profile and preferences</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link href="/profile">View Profile</Link>
              </Button>
              <Button variant="outline" asChild className="w-full bg-transparent">
                <Link href="/my-payroll">View Payslips</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity & Upcoming */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderKanban className="h-5 w-5 text-primary" />
              My Tasks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Complete user authentication</p>
                  <p className="text-sm text-muted-foreground">Mobile App Project</p>
                </div>
                <Badge variant="destructive">Due Today</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Review design mockups</p>
                  <p className="text-sm text-muted-foreground">Website Redesign</p>
                </div>
                <Badge className="bg-yellow-100 text-yellow-800">Tomorrow</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Update documentation</p>
                  <p className="text-sm text-muted-foreground">API Documentation</p>
                </div>
                <Badge variant="secondary">This Week</Badge>
              </div>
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
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Team Standup</p>
                  <p className="text-sm text-muted-foreground">Daily sync meeting</p>
                </div>
                <Badge variant="outline">9:00 AM</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Performance Review</p>
                  <p className="text-sm text-muted-foreground">Q4 evaluation with manager</p>
                </div>
                <Badge variant="outline">Friday</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Company All-Hands</p>
                  <p className="text-sm text-muted-foreground">Monthly company meeting</p>
                </div>
                <Badge variant="outline">Next Week</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
