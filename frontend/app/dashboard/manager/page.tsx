import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Users, Clock, FolderKanban, Target, TrendingUp, Calendar } from "lucide-react"
import Link from "next/link"

export default function ManagerDashboard() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-serif font-bold text-3xl mb-2">Manager Dashboard</h1>
        <p className="text-muted-foreground">Manage your team and track performance</p>
      </div>

      {/* Team Stats */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Team Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">+1</span> new member
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Team Attendance</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">96.8%</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">+1.2%</span> this week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">8</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-blue-600">2</span> due this week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Goals Completed</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">85%</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">+5%</span> this month
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              Team Management
            </CardTitle>
            <CardDescription>View and manage your team members</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link href="/team">View Team</Link>
              </Button>
              <Button variant="outline" asChild className="w-full bg-transparent">
                <Link href="/team/performance">Performance Reviews</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderKanban className="h-5 w-5 text-primary" />
              Project Oversight
            </CardTitle>
            <CardDescription>Monitor project progress and deadlines</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link href="/projects">View Projects</Link>
              </Button>
              <Button variant="outline" asChild className="w-full bg-transparent">
                <Link href="/projects/new">Create Project</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Attendance Review
            </CardTitle>
            <CardDescription>Review team attendance and time tracking</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link href="/attendance">Team Attendance</Link>
              </Button>
              <Button variant="outline" asChild className="w-full bg-transparent">
                <Link href="/attendance/approve">Approve Requests</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Team Performance & Upcoming */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Team Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Sarah Johnson</p>
                  <p className="text-sm text-muted-foreground">Senior Developer</p>
                </div>
                <Badge className="bg-green-100 text-green-800">Excellent</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Mike Chen</p>
                  <p className="text-sm text-muted-foreground">UI Designer</p>
                </div>
                <Badge className="bg-blue-100 text-blue-800">Good</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Alex Rodriguez</p>
                  <p className="text-sm text-muted-foreground">QA Engineer</p>
                </div>
                <Badge className="bg-yellow-100 text-yellow-800">Needs Review</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              Upcoming Deadlines
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Mobile App Release</p>
                  <p className="text-sm text-muted-foreground">Final testing phase</p>
                </div>
                <Badge variant="destructive">2 days</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Q4 Performance Reviews</p>
                  <p className="text-sm text-muted-foreground">Team evaluations</p>
                </div>
                <Badge className="bg-yellow-100 text-yellow-800">1 week</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Budget Planning</p>
                  <p className="text-sm text-muted-foreground">2024 team budget</p>
                </div>
                <Badge variant="secondary">2 weeks</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
