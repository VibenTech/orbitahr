"use client"

import { useState } from "react"
import { use } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar as CalendarIcon, ArrowLeft, Plus, Filter, Search } from "lucide-react"
import Link from "next/link"

// Mock data for project calendar
const projectData = {
  id: 1,
  name: "Website Redesign",
  description: "Complete overhaul of the company website with modern design and improved UX",
  department: "Engineering",
}

// Mock calendar data
const calendarData = {
  currentMonth: "February 2024",
  tasks: [
    {
      id: "task-1",
      title: "Design homepage layout",
      date: "2024-02-15",
      type: "deadline",
      priority: "high",
      assignee: "Jane Smith",
      status: "completed",
      description: "Create wireframes and mockups for the new homepage design",
    },
    {
      id: "task-2",
      title: "Implement authentication system",
      date: "2024-02-20",
      type: "deadline",
      priority: "high",
      assignee: "Mike Johnson",
      status: "in-progress",
      description: "Build user authentication and authorization system",
    },
    {
      id: "task-3",
      title: "Content migration",
      date: "2024-02-25",
      type: "deadline",
      priority: "medium",
      assignee: "John Doe",
      status: "pending",
      description: "Migrate existing content to new structure and format",
    },
    {
      id: "milestone-1",
      title: "Design Phase Complete",
      date: "2024-02-28",
      type: "milestone",
      priority: "medium",
      assignee: "Team",
      status: "completed",
      description: "All design work completed and approved",
    },
    {
      id: "task-4",
      title: "Frontend development",
      date: "2024-03-01",
      type: "deadline",
      priority: "high",
      assignee: "Mike Johnson",
      status: "pending",
      description: "Implement the new design using React and modern CSS",
    },
    {
      id: "task-5",
      title: "Testing phase",
      date: "2024-03-10",
      type: "deadline",
      priority: "medium",
      assignee: "QA Team",
      status: "pending",
      description: "Comprehensive testing of all features",
    },
  ],
  milestones: [
    {
      id: "milestone-1",
      title: "Project Kickoff",
      date: "2024-01-15",
      type: "milestone",
      status: "completed",
    },
    {
      id: "milestone-2",
      title: "Requirements Finalized",
      date: "2024-01-25",
      type: "milestone",
      status: "completed",
    },
    {
      id: "milestone-3",
      title: "Design Phase Complete",
      date: "2024-02-28",
      type: "milestone",
      status: "in-progress",
    },
    {
      id: "milestone-4",
      title: "Development Complete",
      date: "2024-03-20",
      type: "milestone",
      status: "pending",
    },
    {
      id: "milestone-5",
      title: "Project Launch",
      date: "2024-04-15",
      type: "milestone",
      status: "pending",
    },
  ],
}

export default function ProjectCalendarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [selectedView, setSelectedView] = useState("month")
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterType, setFilterType] = useState("all")

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800"
      case "medium": return "bg-yellow-100 text-yellow-800"
      case "low": return "bg-green-100 text-green-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800"
      case "in-progress": return "bg-blue-100 text-blue-800"
      case "pending": return "bg-yellow-100 text-yellow-800"
      case "overdue": return "bg-red-100 text-red-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "deadline": return "📅"
      case "milestone": return "🎯"
      default: return "📋"
    }
  }

  const filteredTasks = projectData.tasks.filter(task => {
    const matchesStatus = filterStatus === "all" || task.status === filterStatus
    const matchesType = filterType === "all" || task.type === filterType
    return matchesStatus && matchesType
  })

  const sortedTasks = [...filteredTasks].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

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
                <CalendarIcon className="w-4 h-4" />
                <span>Project Calendar</span>
              </div>
            </div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{projectData.name}</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">Task Deadlines & Project Milestones</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Filter className="w-4 h-4 mr-2" />
            Filter
          </Button>
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Add Task
          </Button>
        </div>
      </div>

      {/* Calendar Controls */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">Today</Button>
          <Button variant="outline" size="sm">Previous</Button>
          <Button variant="outline" size="sm">Next</Button>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant={selectedView === "month" ? "default" : "outline"} 
            size="sm"
            onClick={() => setSelectedView("month")}
          >
            Month
          </Button>
          <Button 
            variant={selectedView === "week" ? "default" : "outline"} 
            size="sm"
            onClick={() => setSelectedView("week")}
          >
            Week
          </Button>
          <Button 
            variant={selectedView === "day" ? "default" : "outline"} 
            size="sm"
            onClick={() => setSelectedView("day")}
          >
            Day
          </Button>
        </div>
        <div className="flex-1 text-center">
          <h2 className="text-xl font-semibold">{projectData.calendarData.currentMonth}</h2>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex gap-2">
          <select 
            value={filterStatus} 
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm"
          >
            <option value="all">All Status</option>
            <option value="completed">Completed</option>
            <option value="in-progress">In Progress</option>
            <option value="pending">Pending</option>
            <option value="overdue">Overdue</option>
          </select>
          <select 
            value={filterType} 
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm"
          >
            <option value="all">All Types</option>
            <option value="deadline">Deadlines</option>
            <option value="milestone">Milestones</option>
          </select>
        </div>
      </div>

      {/* Calendar View */}
      <div className="space-y-6">
        {/* Month View */}
        {selectedView === "month" && (
          <div className="grid grid-cols-7 gap-1">
            {/* Calendar Headers */}
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div key={day} className="p-2 text-center text-sm font-medium text-gray-500 bg-gray-50 rounded">
                {day}
              </div>
            ))}
            
            {/* Calendar Days */}
            {Array.from({ length: 35 }, (_, i) => {
              const date = new Date(2024, 1, i - 3) // February 2024
              const dayTasks = sortedTasks.filter(task => 
                new Date(task.date).toDateString() === date.toDateString()
              )
              
              return (
                <div key={i} className="min-h-[120px] p-2 border border-gray-200 rounded">
                  <div className="text-sm font-medium mb-2">
                    {date.getDate()}
                  </div>
                  <div className="space-y-1">
                    {dayTasks.map((task) => (
                      <div 
                        key={task.id}
                        className={`text-xs p-1 rounded cursor-pointer ${
                          task.type === "milestone" 
                            ? "bg-purple-100 text-purple-800" 
                            : "bg-blue-100 text-blue-800"
                        }`}
                        title={`${task.title} - ${task.assignee}`}
                      >
                        <div className="flex items-center gap-1">
                          <span>{getTypeIcon(task.type)}</span>
                          <span className="truncate">{task.title}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Week View */}
        {selectedView === "week" && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Week of February 19-25, 2024</h3>
            <div className="grid grid-cols-1 gap-4">
              {sortedTasks.filter(task => {
                const taskDate = new Date(task.date)
                const weekStart = new Date(2024, 1, 19)
                const weekEnd = new Date(2024, 1, 25)
                return taskDate >= weekStart && taskDate <= weekEnd
              }).map((task) => (
                <Card key={task.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{getTypeIcon(task.type)}</span>
                        <div>
                          <h4 className="font-medium">{task.title}</h4>
                          <p className="text-sm text-gray-600">{task.description}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={getPriorityColor(task.priority)}>
                          {task.priority}
                        </Badge>
                        <Badge className={getStatusColor(task.status)}>
                          {task.status}
                        </Badge>
                        <span className="text-sm text-gray-500">{task.date}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Day View */}
        {selectedView === "day" && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">February 20, 2024</h3>
            <div className="space-y-4">
              {sortedTasks.filter(task => task.date === "2024-02-20").map((task) => (
                <Card key={task.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{getTypeIcon(task.type)}</span>
                        <div>
                          <h4 className="font-medium">{task.title}</h4>
                          <p className="text-sm text-gray-600">{task.description}</p>
                          <p className="text-sm text-gray-500">Assigned to: {task.assignee}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={getPriorityColor(task.priority)}>
                          {task.priority}
                        </Badge>
                        <Badge className={getStatusColor(task.status)}>
                          {task.status}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Upcoming Deadlines */}
      <Card>
        <CardHeader>
          <CardTitle>Upcoming Deadlines</CardTitle>
          <CardDescription>Tasks and milestones due in the next 30 days</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {sortedTasks
              .filter(task => {
                const taskDate = new Date(task.date)
                const today = new Date()
                const thirtyDaysFromNow = new Date(today.getTime() + (30 * 24 * 60 * 60 * 1000))
                return taskDate >= today && taskDate <= thirtyDaysFromNow
              })
              .slice(0, 5)
              .map((task) => (
                <div key={task.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{getTypeIcon(task.type)}</span>
                    <div>
                      <h4 className="font-medium">{task.title}</h4>
                      <p className="text-sm text-gray-600">Due: {task.date}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={getPriorityColor(task.priority)}>
                      {task.priority}
                    </Badge>
                    <Badge className={getStatusColor(task.status)}>
                      {task.status}
                    </Badge>
                  </div>
                </div>
              ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
