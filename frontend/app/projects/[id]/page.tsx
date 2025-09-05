"use client"

import { useState } from "react"
import { use } from "react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import {
  ArrowLeft,
  Edit,
  Plus,
  FolderOpen,
  Calendar,
  Users,
  Target,
  MoreHorizontal,
  Share2,
  Download,
  Star,
} from "lucide-react"
import Link from "next/link"
import { OverviewTab } from "./components/OverviewTab"
import { KanbanTab } from "./components/KanbanTab"
import { ListViewTab } from "./components/ListViewTab"
import { CalendarTab } from "./components/CalendarTab"

// Mock data for project
const projectData = {
  id: 1,
  name: "Website Redesign",
  description: "Complete overhaul of the company website with modern design and improved UX",
  space: "Engineering",
  status: "In Progress",
  progress: 65,
  startDate: "2024-01-15",
  endDate: "2024-04-15",
  priority: "High",
  budget: 25000,
  actualCost: 15000,
  totalTasks: 24,
  completedTasks: 16,
  pendingTasks: 5,
  overdueTasks: 3,
  team: [
    { id: "1", name: "John Doe", role: "Project Manager", avatar: "JD" },
    { id: "2", name: "Jane Smith", role: "UI/UX Designer", avatar: "JS" },
    { id: "3", name: "Mike Johnson", role: "Frontend Developer", avatar: "MJ" },
  ],
  recentActivity: [
    { id: "1", type: "task_completed", message: "Homepage design completed", user: "Jane Smith", time: "2 hours ago" },
    { id: "2", type: "comment_added", message: "Added feedback on authentication flow", user: "John Doe", time: "4 hours ago" },
    { id: "3", type: "task_assigned", message: "Frontend development assigned to Mike", user: "John Doe", time: "1 day ago" },
  ],
  tasks: [
    { id: "1", title: "Design homepage layout", status: "completed", priority: "high", assignee: "Jane Smith", dueDate: "2024-02-15" },
    { id: "2", title: "Implement authentication system", status: "in-progress", priority: "high", assignee: "Mike Johnson", dueDate: "2024-02-20" },
    { id: "3", title: "Content migration", status: "pending", priority: "medium", assignee: "John Doe", dueDate: "2024-02-25" },
    { id: "4", title: "Frontend development", status: "pending", priority: "high", assignee: "Mike Johnson", dueDate: "2024-03-01" },
    { id: "5", title: "Testing phase", status: "pending", priority: "medium", assignee: "QA Team", dueDate: "2024-03-10" },
  ],
  kanbanColumns: [
    { 
      id: "todo", 
      title: "To Do", 
      tasks: ["3", "4", "5"], 
      color: "gray", 
      isDefault: true 
    },
    { 
      id: "in-progress", 
      title: "In Progress", 
      tasks: ["2"], 
      color: "blue", 
      isDefault: true 
    },
    { 
      id: "review", 
      title: "Review", 
      tasks: [], 
      color: "yellow", 
      isDefault: true 
    },
    { 
      id: "done", 
      title: "Done", 
      tasks: ["1"], 
      color: "green", 
      isDefault: true 
    },
  ],
}

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [selectedView, setSelectedView] = useState("overview")
  const [project, setProject] = useState(projectData)

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800 border-green-200"
      case "in-progress": return "bg-blue-100 text-blue-800 border-blue-200"
      case "pending": return "bg-yellow-100 text-yellow-800 border-yellow-200"
      case "overdue": return "bg-red-100 text-red-800 border-red-200"
      default: return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800 border-red-200"
      case "medium": return "bg-yellow-100 text-yellow-800 border-yellow-200"
      case "low": return "bg-green-100 text-green-800 border-green-200"
      default: return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const handleTaskMove = (taskId: string, fromColumn: string, toColumn: string) => {
    console.log(`Task ${taskId} moved from ${fromColumn} to ${toColumn}`)
    
    // Update the project state with new task status
    const newProject = { ...project }
    
    // Find the task and update its status based on the column
    const taskIndex = newProject.tasks.findIndex(task => task.id === taskId)
    if (taskIndex !== -1) {
      let newStatus = "pending"
      switch (toColumn) {
        case "todo":
          newStatus = "pending"
          break
        case "in-progress":
          newStatus = "in-progress"
          break
        case "review":
          newStatus = "review"
          break
        case "done":
          newStatus = "completed"
          break
        default:
          newStatus = "pending"
      }
      
      console.log(`Updating task ${taskId} status from ${newProject.tasks[taskIndex].status} to ${newStatus}`)
      newProject.tasks[taskIndex].status = newStatus
      
      // Update kanban columns
      newProject.kanbanColumns = newProject.kanbanColumns.map(col => {
        if (col.id === fromColumn) {
          return { ...col, tasks: col.tasks.filter(id => id !== taskId) }
        }
        if (col.id === toColumn) {
          return { ...col, tasks: [...col.tasks, taskId] }
        }
        return col
      })
      
      console.log('Updated project state:', newProject)
      setProject(newProject)
    }
  }

  const handleColumnsUpdate = (columns: any[]) => {
    console.log('Updating columns:', columns)
    const newProject = { ...project, kanbanColumns: columns }
    setProject(newProject)
  }

  const handleAddTask = (columnId: string, task: { title: string; priority: string; assignee: string; dueDate: string }) => {
    const newId = (Math.max(...project.tasks.map(t => Number(t.id))) + 1).toString()
    const newTask = {
      id: newId,
      title: task.title,
      status: columnId === 'done' ? 'completed' : columnId === 'in-progress' ? 'in-progress' : columnId === 'review' ? 'review' : 'pending',
      priority: task.priority,
      assignee: task.assignee,
      dueDate: task.dueDate,
    }
    const newProject = { ...project }
    newProject.tasks = [...newProject.tasks, newTask]
    newProject.kanbanColumns = newProject.kanbanColumns.map(col => col.id === columnId ? { ...col, tasks: [...col.tasks, newId] } : col)
    setProject(newProject)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Enhanced Header Section */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="container mx-auto px-6 py-6">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center gap-2 text-sm text-gray-600 mb-4">
            <Button asChild variant="ghost" size="sm" className="h-8 px-2 hover:bg-gray-100">
              <Link href="/projects">
                <ArrowLeft className="w-4 h-4 mr-1" />
                Projects
              </Link>
            </Button>
            <span className="text-gray-400">/</span>
            <div className="flex items-center gap-2 text-blue-600">
              <FolderOpen className="w-4 h-4" />
              <span className="font-medium">{project.space}</span>
            </div>
            <span className="text-gray-400">/</span>
            <span className="font-medium text-gray-900">{project.name}</span>
          </div>

          {/* Project Header */}
          <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-3">
                <h1 className="text-4xl font-bold text-gray-900">{project.name}</h1>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100">
                  <Star className="w-4 h-4 text-gray-400 hover:text-yellow-500" />
                </Button>
              </div>
              <p className="text-lg text-gray-600 mb-4 max-w-3xl">{project.description}</p>
              
              {/* Project Meta Information */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <Badge className={`${getStatusColor(project.status)} border`}>
                    {project.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={`${getPriorityColor(project.priority)} border`}>
                    {project.priority} Priority
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Calendar className="w-4 h-4" />
                  <span>{project.startDate} - {project.endDate}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Users className="w-4 h-4" />
                  <span>{project.team.length} team members</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Target className="w-4 h-4" />
                  <span>{project.progress}% complete</span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Button variant="outline" className="border-gray-300 hover:bg-gray-50">
                <Share2 className="w-4 h-4 mr-2" />
                Share
              </Button>
              <Button variant="outline" className="border-gray-300 hover:bg-gray-50">
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
              <Button variant="outline" className="border-gray-300 hover:bg-gray-50">
                <Edit className="w-4 h-4 mr-2" />
                Edit Project
              </Button>
              <Button className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 border-0 shadow-lg">
                <Plus className="w-4 h-4 mr-2" />
                Add Task
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-6 py-8">
        <Tabs value={selectedView} onValueChange={setSelectedView} className="space-y-8">
          <TabsList className="grid w-full grid-cols-4 bg-white shadow-sm border border-gray-200 p-1 rounded-xl">
            <TabsTrigger value="overview" className="rounded-lg data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:shadow-sm">
              Overview
            </TabsTrigger>
            <TabsTrigger value="kanban" className="rounded-lg data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:shadow-sm">
              Kanban Board
            </TabsTrigger>
            <TabsTrigger value="list" className="rounded-lg data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:shadow-sm">
              List View
            </TabsTrigger>
            <TabsTrigger value="calendar" className="rounded-lg data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:shadow-sm">
              Calendar
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab Content */}
          <TabsContent value="overview">
            <OverviewTab projectData={project} />
          </TabsContent>

          {/* Kanban Board Tab Content */}
          <TabsContent value="kanban">
            <KanbanTab 
              projectData={project} 
              onTaskMove={handleTaskMove}
              onColumnsUpdate={handleColumnsUpdate}
              onAddTask={handleAddTask}
            />
          </TabsContent>

          {/* List View Tab Content */}
          <TabsContent value="list">
            <ListViewTab projectData={project} />
          </TabsContent>

          {/* Calendar Tab Content */}
          <TabsContent value="calendar">
            <CalendarTab projectData={project} />
          </TabsContent>
         
        </Tabs>
      </div>
    </div>
  )
}
