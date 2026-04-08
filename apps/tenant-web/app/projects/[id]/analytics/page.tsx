"use client"

import { useState } from "react"
import { use } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ArrowLeft,
  Users,
  CheckCircle,
  Clock,
  AlertCircle,
  Target,
  TrendingUp,
  BarChart3,
  Calendar,
  FileText,
  Star,
  Activity,
  Zap,
} from "lucide-react"
import Link from "next/link"

// Mock data for project analytics
const projectData = {
  id: 1,
  name: "Website Redesign",
  description: "Complete overhaul of the company website with modern design and improved UX",
  department: "Engineering",
  status: "In Progress",
  progress: 65,
  startDate: "2024-01-15",
  endDate: "2024-04-15",
  budget: 25000,
  actualCost: 15000,
  totalTasks: 24,
  completedTasks: 16,
  pendingTasks: 5,
  overdueTasks: 3,
  teamMembers: [
    {
      id: "1",
      name: "John Doe",
      role: "Project Manager",
      avatar: "JD",
      tasksCompleted: 8,
      tasksPending: 2,
      productivity: 85,
      lastActive: "2 hours ago",
    },
    {
      id: "2",
      name: "Jane Smith",
      role: "UI/UX Designer",
      avatar: "JS",
      tasksCompleted: 6,
      tasksPending: 3,
      productivity: 78,
      lastActive: "1 hour ago",
    },
    {
      id: "3",
      name: "Mike Johnson",
      role: "Frontend Developer",
      avatar: "MJ",
      tasksCompleted: 2,
      tasksPending: 0,
      productivity: 92,
      lastActive: "30 minutes ago",
    },
  ],
  taskStats: {
    byStatus: [
      { status: "Completed", count: 16, percentage: 67, color: "bg-green-500" },
      { status: "In Progress", count: 5, percentage: 21, color: "bg-blue-500" },
      { status: "Pending", count: 2, percentage: 8, color: "bg-yellow-500" },
      { status: "Overdue", count: 1, percentage: 4, color: "bg-red-500" },
    ],
    byPriority: [
      { priority: "High", count: 8, percentage: 33, color: "bg-red-500" },
      { priority: "Medium", count: 12, percentage: 50, color: "bg-yellow-500" },
      { priority: "Low", count: 4, percentage: 17, color: "bg-green-500" },
    ],
    byAssignee: [
      { assignee: "John Doe", count: 10, percentage: 42 },
      { assignee: "Jane Smith", count: 9, percentage: 38 },
      { assignee: "Mike Johnson", count: 5, percentage: 20 },
    ],
  },
  timeline: [
    { date: "2024-01-15", event: "Project Started", type: "start" },
    { date: "2024-01-20", event: "Requirements Gathering", type: "milestone" },
    { date: "2024-02-01", event: "Design Phase", type: "milestone" },
    { date: "2024-02-15", event: "Development Started", type: "milestone" },
    { date: "2024-03-01", event: "Testing Phase", type: "milestone" },
    { date: "2024-04-15", event: "Project Completion", type: "end" },
  ],
}

export default function ProjectAnalyticsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [selectedView, setSelectedView] = useState("overview")

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "completed": return "bg-green-100 text-green-800"
      case "in progress": return "bg-blue-100 text-blue-800"
      case "pending": return "bg-yellow-100 text-yellow-800"
      case "overdue": return "bg-red-100 text-red-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case "high": return "bg-red-100 text-red-800"
      case "medium": return "bg-yellow-100 text-yellow-800"
      case "low": return "bg-green-100 text-green-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <Button asChild variant="ghost" size="sm">
            <Link href={`/projects/${id}`}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Project
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
                <Users className="w-4 h-4" />
                <span>Project Analytics</span>
              </div>
            </div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{projectData.name}</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Project Performance & Team Analytics</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <BarChart3 className="w-4 h-4 mr-2" />
            Export Report
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <Tabs value={selectedView} onValueChange={setSelectedView} className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="team">Team Performance</TabsTrigger>
          <TabsTrigger value="tasks">Task Analytics</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Target className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Progress</p>
                    <p className="text-2xl font-bold">{projectData.progress}%</p>
                  </div>
                </div>
                <Progress value={projectData.progress} className="mt-3" />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Completed Tasks</p>
                    <p className="text-2xl font-bold">{projectData.completedTasks}/{projectData.totalTasks}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Overdue Tasks</p>
                    <p className="text-2xl font-bold">{projectData.overdueTasks}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Team Productivity</p>
                    <p className="text-2xl font-bold">78%</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Project Details */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Project Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Status</p>
                    <Badge className={getStatusColor(projectData.status)}>
                      {projectData.status}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Department</p>
                    <p className="font-medium">{projectData.department}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Start Date</p>
                    <p className="font-medium">{projectData.startDate}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">End Date</p>
                    <p className="font-medium">{projectData.endDate}</p>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Budget</p>
                  <p className="font-medium">${projectData.budget.toLocaleString()}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Task Status Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {projectData.taskStats.byStatus.map((stat) => (
                    <div key={stat.status} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${stat.color}`} />
                        <span className="text-sm">{stat.status}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{stat.count}</span>
                        <span className="text-sm text-gray-500">({stat.percentage}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Team Performance Tab */}
        <TabsContent value="team" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projectData.teamMembers.map((member) => (
              <Card key={member.id}>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                      <span className="font-semibold text-blue-600">{member.avatar}</span>
                    </div>
                    <div>
                      <CardTitle className="text-lg">{member.name}</CardTitle>
                      <CardDescription>{member.role}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-gray-600 dark:text-gray-400">Tasks Completed</p>
                      <p className="font-medium">{member.tasksCompleted}</p>
                    </div>
                    <div>
                      <p className="text-gray-600 dark:text-gray-400">Tasks Pending</p>
                      <p className="font-medium">{member.tasksPending}</p>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-sm mb-2">
                      <span className="text-gray-600 dark:text-gray-400">Productivity</span>
                      <span className="font-medium">{member.productivity}%</span>
                    </div>
                    <Progress value={member.productivity} className="h-2" />
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    <span className="flex items-center gap-1">
                      <Activity className="w-4 h-4" />
                      Last active: {member.lastActive}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Task Analytics Tab */}
        <TabsContent value="tasks" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Tasks by Priority</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {projectData.taskStats.byPriority.map((stat) => (
                    <div key={stat.priority} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge className={getPriorityColor(stat.priority)}>
                          {stat.priority}
                        </Badge>
                        <span className="text-sm">{stat.count} tasks</span>
                      </div>
                      <span className="text-sm text-gray-500">{stat.percentage}%</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tasks by Assignee</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {projectData.taskStats.byAssignee.map((stat) => (
                    <div key={stat.assignee} className="flex items-center justify-between">
                      <span className="text-sm">{stat.assignee}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{stat.count}</span>
                        <span className="text-sm text-gray-500">({stat.percentage}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Timeline Tab */}
        <TabsContent value="timeline" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Project Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {projectData.timeline.map((item, index) => (
                  <div key={index} className="flex items-center gap-4">
                    <div className="flex flex-col items-center">
                      <div className={`w-4 h-4 rounded-full ${
                        item.type === 'start' ? 'bg-green-500' :
                        item.type === 'end' ? 'bg-red-500' :
                        'bg-blue-500'
                      }`} />
                      {index < projectData.timeline.length - 1 && (
                        <div className="w-0.5 h-8 bg-gray-300 mt-2" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">{item.event}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">{item.date}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
