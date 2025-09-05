import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Users, Clock, DollarSign, Briefcase, UserPlus, FileText } from "lucide-react"
import Link from "next/link"

export default function HRDashboard() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-serif font-bold text-3xl mb-2">HR Dashboard</h1>
        <p className="text-muted-foreground">Manage human resources and employee lifecycle</p>
      </div>

      {/* HR Stats */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">247</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-green-600">+12</span> this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">18</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-red-600">+3</span> new today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Payroll Status</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Ready</div>
            <p className="text-xs text-muted-foreground">
              Due in <span className="text-yellow-600">3 days</span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open Positions</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12</div>
            <p className="text-xs text-muted-foreground">
              <span className="text-blue-600">45</span> applications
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
              Employee Management
            </CardTitle>
            <CardDescription>Manage employee records and onboarding</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link href="/employees">All Employees</Link>
              </Button>
              <Button variant="outline" asChild className="w-full bg-transparent">
                <Link href="/employees/onboarding">Onboarding Queue</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-primary" />
              Recruitment
            </CardTitle>
            <CardDescription>Manage job postings and applications</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link href="/jobs">View Jobs</Link>
              </Button>
              <Button variant="outline" asChild className="w-full bg-transparent">
                <Link href="/jobs/applications">Review Applications</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-primary" />
              Payroll Processing
            </CardTitle>
            <CardDescription>Process payroll and manage compensation</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button asChild className="w-full">
                <Link href="/payroll">Manage Payroll</Link>
              </Button>
              <Button variant="outline" asChild className="w-full bg-transparent">
                <Link href="/payroll/benefits">Benefits Admin</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activities & Pending Tasks */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" />
              Recent Hires
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Sarah Johnson</p>
                  <p className="text-sm text-muted-foreground">Senior Developer - Engineering</p>
                </div>
                <Badge className="bg-green-100 text-green-800">Onboarding</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Mike Chen</p>
                  <p className="text-sm text-muted-foreground">UI Designer - Design</p>
                </div>
                <Badge variant="secondary">Completed</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Alex Rodriguez</p>
                  <p className="text-sm text-muted-foreground">QA Engineer - Engineering</p>
                </div>
                <Badge className="bg-yellow-100 text-yellow-800">Documents Pending</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Pending Approvals
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Leave Request</p>
                  <p className="text-sm text-muted-foreground">Emma Wilson - 3 days vacation</p>
                </div>
                <Badge variant="outline">Review</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Salary Adjustment</p>
                  <p className="text-sm text-muted-foreground">John Smith - Performance raise</p>
                </div>
                <Badge variant="outline">Review</Badge>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Policy Update</p>
                  <p className="text-sm text-muted-foreground">Remote work policy revision</p>
                </div>
                <Badge variant="outline">Review</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
