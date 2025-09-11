"use client"

import { useState } from "react"
import { use } from "react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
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
  name: "WorkSync Pro Development",
  description: "A comprehensive project management and team collaboration platform with modern design and advanced features",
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
    { id: "2", name: "Jane Smith", role: "Lead Developer", avatar: "JS" },
    { id: "3", name: "Mike Johnson", role: "UI/UX Designer", avatar: "MJ" },
    { id: "4", name: "Sarah Wilson", role: "QA Engineer", avatar: "SW" },
  ],
  recentActivity: [
    { id: "1", type: "task_completed", message: "Homepage design completed", user: "Jane Smith", time: "2 hours ago" },
    { id: "2", type: "comment_added", message: "Added feedback on authentication flow", user: "John Doe", time: "4 hours ago" },
    { id: "3", type: "task_assigned", message: "Frontend development assigned to Mike", user: "John Doe", time: "1 day ago" },
  ],
  tasks: [
    { 
      id: "1", 
      title: "Design homepage layout", 
      description: "Create a modern, responsive homepage layout with improved UX",
      status: "completed", 
      priority: "high", 
      assignee: "Jane Smith", 
      assignees: ["Jane Smith"],
      dueDate: "2024-02-15",
      startDate: "2024-02-01",
      timeEstimate: "8h",
      trackedTime: "7.5h",
      tags: ["design", "frontend", "ui"],
      customFields: { "Designer": "Jane Smith" },
      subtasks: [],
      relationships: [],
      comments: [
        { 
          id: "1", 
          user: "Jane Smith", 
          message: "Initial design completed. The wireframes look good and we can proceed with the implementation.", 
          timestamp: "2024-02-10T10:00:00Z", 
          reactions: [
            { user: "John Doe", type: "👍" },
            { user: "Mike Johnson", type: "❤️" }
          ] 
        },
        { 
          id: "2", 
          user: "John Doe", 
          message: "Looks great! Ready for development. I'll start working on the frontend components.", 
          timestamp: "2024-02-12T14:30:00Z", 
          reactions: [
            { user: "Jane Smith", type: "👍" }
          ] 
        },
        { 
          id: "reply-1", 
          user: "Mike Johnson", 
          message: "Thanks Jane! The design looks really clean. Any specific components you'd like me to focus on first?", 
          timestamp: "2024-02-10T11:15:00Z", 
          parentCommentId: "1",
          reactions: [] 
        },
        { 
          id: "reply-2", 
          user: "Jane Smith", 
          message: "I'd suggest starting with the dashboard layout and navigation components. They're the foundation for everything else.", 
          timestamp: "2024-02-10T11:45:00Z", 
          parentCommentId: "1",
          reactions: [] 
        }
      ],
      attachments: [],
      watchers: ["John Doe", "Mike Johnson"],
      createdAt: "2024-02-01T09:00:00Z",
      updatedAt: "2024-02-15T16:00:00Z"
    },
    { 
      id: "2", 
      title: "Implement authentication system", 
      description: "Build secure user authentication with JWT tokens",
      status: "in-progress", 
      priority: "high", 
      assignee: "Mike Johnson", 
      assignees: ["Mike Johnson"],
      dueDate: "2024-02-20",
      startDate: "2024-02-05",
      timeEstimate: "16h",
      trackedTime: "12h",
      tags: ["backend", "security", "auth"],
      customFields: { "Tech Lead": "Mike Johnson" },
      subtasks: [],
      relationships: [],
      comments: [
        { 
          id: "3", 
          user: "Mike Johnson", 
          message: "Working on JWT implementation. The token generation is working, now implementing refresh token logic.", 
          timestamp: "2024-02-18T11:00:00Z", 
          reactions: [
            { user: "John Doe", type: "👍" }
          ] 
        }
      ],
      attachments: [],
      watchers: ["John Doe", "Jane Smith"],
      createdAt: "2024-02-05T09:00:00Z",
      updatedAt: "2024-02-18T11:00:00Z"
    },
    { 
      id: "3", 
      title: "Content migration", 
      description: "Migrate existing content to new CMS structure",
      status: "pending", 
      priority: "medium", 
      assignee: "John Doe", 
      assignees: ["John Doe"],
      dueDate: "2024-02-25",
      timeEstimate: "12h",
      trackedTime: "0h",
      tags: ["content", "migration", "cms"],
      customFields: {},
      subtasks: [],
      relationships: [],
      comments: [],
      attachments: [],
      watchers: ["Jane Smith"],
      createdAt: "2024-02-10T09:00:00Z",
      updatedAt: "2024-02-10T09:00:00Z"
    },
    { 
      id: "4", 
      title: "Remove lucia from database client", 
      description: "Remove lucia authentication library from the database client and migrate to our custom authentication system. This includes updating all database queries and removing lucia dependencies.",
      status: "pending", 
      priority: "high", 
      assignee: "Jane Smith", 
      assignees: ["Jane Smith"],
      dueDate: "2024-02-28",
      startDate: "2024-02-22",
      timeEstimate: "16h",
      trackedTime: "0h",
      tags: ["backend", "database", "lucia", "migration"],
      customFields: { "Priority": "High", "Impact": "Breaking Change", "Database": "PostgreSQL" },
      subtasks: [
        { 
          id: "sub-1", 
          title: "Audit lucia usage", 
          description: "Review all lucia usage in the codebase",
          status: "pending", 
          priority: "high", 
          assignee: "Jane Smith", 
          assignees: ["Jane Smith"],
          dueDate: "2024-02-24", 
          startDate: "2024-02-22",
          timeEstimate: "4h",
          trackedTime: "0h",
          tags: ["audit", "lucia"],
          customFields: {},
          subtasks: [],
          relationships: [],
          comments: [],
          attachments: [],
          watchers: ["Jane Smith"],
          createdAt: "2024-02-22T09:00:00Z", 
          updatedAt: "2024-02-22T09:00:00Z" 
        },
        { 
          id: "sub-2", 
          title: "Update database queries", 
          description: "Modify queries to work without lucia",
          status: "pending", 
          priority: "high", 
          assignee: "Jane Smith", 
          assignees: ["Jane Smith"],
          dueDate: "2024-02-26", 
          startDate: "2024-02-24",
          timeEstimate: "6h",
          trackedTime: "0h",
          tags: ["database", "queries"],
          customFields: {},
          subtasks: [],
          relationships: [],
          comments: [],
          attachments: [],
          watchers: ["Jane Smith"],
          createdAt: "2024-02-22T09:00:00Z", 
          updatedAt: "2024-02-22T09:00:00Z" 
        },
        { 
          id: "sub-3", 
          title: "Remove lucia dependencies", 
          description: "Remove lucia package and clean up imports",
          status: "pending", 
          priority: "medium", 
          assignee: "Jane Smith", 
          assignees: ["Jane Smith"],
          dueDate: "2024-02-27", 
          startDate: "2024-02-26",
          timeEstimate: "2h",
          trackedTime: "0h",
          tags: ["cleanup", "dependencies"],
          customFields: {},
          subtasks: [],
          relationships: [],
          comments: [],
          attachments: [],
          watchers: ["Jane Smith"],
          createdAt: "2024-02-22T09:00:00Z", 
          updatedAt: "2024-02-22T09:00:00Z" 
        }
      ],
      relationships: [
        { type: "depends-on", taskId: "2" },
        { type: "related", taskId: "3" }
      ],
      comments: [
        { id: "4", user: "John Doe", message: "This is critical for our custom auth system", timestamp: "2024-02-22T10:00:00Z", reactions: [] },
        { id: "5", user: "Jane Smith", message: "I'll start with the audit to understand the scope", timestamp: "2024-02-22T11:30:00Z", reactions: [] }
      ],
      attachments: [
        { id: "1", name: "lucia-migration-plan.md", url: "/files/lucia-migration-plan.md", type: "markdown" }
      ],
      watchers: ["John Doe", "Mike Johnson"],
      createdAt: "2024-02-22T09:00:00Z",
      updatedAt: "2024-02-22T09:00:00Z"
    },
    { 
      id: "5", 
      title: "Testing phase", 
      description: "Comprehensive testing of all features and functionality",
      status: "pending", 
      priority: "medium", 
      assignee: "QA Team", 
      assignees: ["QA Team"],
      dueDate: "2024-03-10",
      timeEstimate: "16h",
      trackedTime: "0h",
      tags: ["testing", "qa", "quality"],
      customFields: {},
      subtasks: [],
      relationships: [],
      comments: [],
      attachments: [],
      watchers: ["John Doe"],
      createdAt: "2024-02-20T09:00:00Z",
      updatedAt: "2024-02-20T09:00:00Z"
    },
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

  const getTabDisplayText = (tabValue: string) => {
    switch (tabValue) {
      case "overview":
        return "Overview"
      case "kanban":
        return "Kanban Board"
      case "list":
        return "List View"
      case "calendar":
        return "Calendar"
      default:
        return "Select view"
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
      description: '',
      status: columnId === 'done' ? 'completed' : columnId === 'in-progress' ? 'in-progress' : columnId === 'review' ? 'review' : 'pending',
      priority: task.priority,
      assignee: task.assignee,
      assignees: [task.assignee],
      dueDate: task.dueDate,
      startDate: '',
      timeEstimate: '',
      trackedTime: '0h',
      tags: [],
      customFields: {} as { [key: string]: any },
      subtasks: [],
      relationships: [],
      comments: [],
      attachments: [],
      watchers: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const newProject = { ...project }
    newProject.tasks = [...newProject.tasks, newTask as any]
    newProject.kanbanColumns = newProject.kanbanColumns.map(col => col.id === columnId ? { ...col, tasks: [...col.tasks, newId] } : col)
    setProject(newProject)
  }

  return (
    <div>
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="container mx-auto px-6 py-6">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center gap-2 text-sm text-gray-600 mb-4 min-w-0 overflow-hidden">
            <Button asChild variant="ghost" size="sm" className="h-8 px-2 hover:bg-gray-100 flex-shrink-0">
              <Link href="/projects">
                <ArrowLeft className="w-4 h-4 mr-1" />
                <span className="hidden sm:inline">Projects</span>
                <span className="sm:hidden">←</span>
              </Link>
            </Button>
            <span className="text-gray-400 flex-shrink-0">/</span>
            <div className="flex items-center gap-2 text-blue-600 min-w-0">
              <FolderOpen className="w-4 h-4 flex-shrink-0" />
              <span className="font-medium truncate">{project.space}</span>
            </div>
            <span className="text-gray-400 flex-shrink-0">/</span>
            <span className="font-medium text-gray-900 truncate">{project.name}</span>
          </div>

          {/* Project Header */}
          <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-center justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-3 min-w-0">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 break-words">{project.name}</h1>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100 flex-shrink-0">
                  <Star className="w-4 h-4 text-gray-400 hover:text-yellow-500" />
                </Button>
              </div>
              <p className="text-sm sm:text-base lg:text-lg text-gray-600 mb-4 break-words">{project.description}</p>
              
              {/* Project Meta Information */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                <div className="flex items-center gap-2">
                  <Badge className={`${getStatusColor(project.status)} border text-xs sm:text-sm`}>
                    {project.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={`${getPriorityColor(project.priority)} border text-xs sm:text-sm`}>
                    {project.priority} Priority
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600">
                  <Calendar className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                  <span className="break-words">{project.startDate} - {project.endDate}</span>
                </div>
                <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600">
                  <Users className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                  <span className="break-words">{project.team.length} team members</span>
                </div>
                <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600">
                  <Target className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
                  <span className="break-words">{project.progress}% complete</span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto">
              <Button variant="outline" className="border-gray-300 hover:bg-gray-50 w-full sm:w-auto" size="sm">
                <Share2 className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Share</span>
                <span className="sm:hidden">Share</span>
              </Button>
              <Button variant="outline" className="border-gray-300 hover:bg-gray-50 w-full sm:w-auto" size="sm">
                <Download className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Export</span>
                <span className="sm:hidden">Export</span>
              </Button>
              <Button variant="outline" className="border-gray-300 hover:bg-gray-50 w-full sm:w-auto" size="sm">
                <Edit className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Edit Project</span>
                <span className="sm:hidden">Edit</span>
              </Button>
              <Button className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 border-0 shadow-lg w-full sm:w-auto" size="sm">
                <Plus className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Add Task</span>
                <span className="sm:hidden">Add Task</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto py-8">
        <Tabs value={selectedView} onValueChange={setSelectedView} className="space-y-8">
          {/* Desktop Tabs */}
          <div className="hidden sm:block overflow-x-auto">
            <TabsList className="grid w-full grid-cols-4 bg-white shadow-sm border border-gray-200 p-1 rounded-xl min-w-[400px]">
              <TabsTrigger value="overview" className="rounded-lg data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:shadow-sm text-sm">
              Overview
            </TabsTrigger>
              <TabsTrigger value="kanban" className="rounded-lg data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:shadow-sm text-sm">
              Kanban Board
            </TabsTrigger>
              <TabsTrigger value="list" className="rounded-lg data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:shadow-sm text-sm">
              List View
            </TabsTrigger>
              <TabsTrigger value="calendar" className="rounded-lg data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700 data-[state=active]:shadow-sm text-sm">
              Calendar
            </TabsTrigger>
          </TabsList>
          </div>

          {/* Mobile Dropdown */}
          <div className="sm:hidden">
            <Select value={selectedView} onValueChange={setSelectedView}>
              <SelectTrigger className="w-full">
                <SelectValue>{getTabDisplayText(selectedView)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="overview">Overview</SelectItem>
                <SelectItem value="kanban">Kanban Board</SelectItem>
                <SelectItem value="list">List View</SelectItem>
                <SelectItem value="calendar">Calendar</SelectItem>
              </SelectContent>
            </Select>
          </div>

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
