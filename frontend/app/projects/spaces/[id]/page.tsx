"use client"

import { useState } from "react"
import { use } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Plus,
  Search,
  Filter,
  Grid3X3,
  List,
  Kanban,
  Calendar,
  BarChart3,
  Settings,
  Users,
  Clock,
  CheckCircle,
  MoreHorizontal,
  Star,
  Edit,
  Trash2,
  Copy,
  Archive,
  ArrowLeft,
  FolderOpen,
  FileText,
  Target,
  TrendingUp,
  Eye,
} from "lucide-react"
import Link from "next/link"

// Mock data for the space
const spaceData = {
  id: 1,
  name: "Product Development",
  description: "Main workspace for product development projects",
  color: "bg-blue-500",
  memberCount: 12,
  projectCount: 8,
  lastActive: "2 hours ago",
  isStarred: true,
}

// Mock data for projects in this space
const projects = [
  {
    id: 1,
    name: "Website Redesign",
    description: "Complete overhaul of the company website with modern design and improved UX",
    status: "In Progress",
    progress: 65,
    dueDate: "2024-03-15",
    assignees: ["John Doe", "Jane Smith"],
    priority: "high",
    viewType: "kanban",
    taskCount: 24,
    completedTasks: 16,
    tags: ["Design", "Frontend", "UX"],
  },
  {
    id: 2,
    name: "Mobile App Development",
    description: "Native mobile app for iOS and Android platforms",
    status: "Planning",
    progress: 25,
    dueDate: "2024-04-30",
    assignees: ["Mike Johnson", "Alex Chen"],
    priority: "medium",
    viewType: "list",
    taskCount: 18,
    completedTasks: 4,
    tags: ["Mobile", "iOS", "Android"],
  },
  {
    id: 3,
    name: "API Integration",
    description: "Integration with third-party APIs for payment and authentication",
    status: "Testing",
    progress: 85,
    dueDate: "2024-02-20",
    assignees: ["Alex Chen", "Sarah Wilson"],
    priority: "high",
    viewType: "kanban",
    taskCount: 12,
    completedTasks: 10,
    tags: ["Backend", "API", "Integration"],
  },
  {
    id: 4,
    name: "User Research",
    description: "Conduct user interviews and surveys to improve product features",
    status: "Completed",
    progress: 100,
    dueDate: "2024-01-30",
    assignees: ["Jane Smith", "David Brown"],
    priority: "low",
    viewType: "list",
    taskCount: 8,
    completedTasks: 8,
    tags: ["Research", "UX", "User Testing"],
  },
  {
    id: 5,
    name: "Performance Optimization",
    description: "Optimize website and app performance for better user experience",
    status: "In Progress",
    progress: 45,
    dueDate: "2024-03-01",
    assignees: ["John Doe", "Mike Johnson"],
    priority: "medium",
    viewType: "kanban",
    taskCount: 15,
    completedTasks: 7,
    tags: ["Performance", "Optimization", "Frontend"],
  },
]

// Mock data for space statistics
const spaceStats = {
  totalTasks: 77,
  completedTasks: 45,
  overdueTasks: 3,
  upcomingDeadlines: 5,
  teamProductivity: 78,
  averageTaskCompletion: 2.3,
}

export default function SpaceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  console.log("SpaceDetailPage rendered with id:", id)
  
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedView, setSelectedView] = useState("projects")
  const [showCreateProject, setShowCreateProject] = useState(false)
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterPriority, setFilterPriority] = useState("all")

  const filteredProjects = projects.filter(project => {
    const matchesSearch = project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         project.description.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = filterStatus === "all" || project.status.toLowerCase() === filterStatus
    const matchesPriority = filterPriority === "all" || project.priority === filterPriority
    
    return matchesSearch && matchesStatus && matchesPriority
  })

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "completed": return "bg-green-100 text-green-800"
      case "in progress": return "bg-blue-100 text-blue-800"
      case "planning": return "bg-yellow-100 text-yellow-800"
      case "testing": return "bg-purple-100 text-purple-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800"
      case "medium": return "bg-yellow-100 text-yellow-800"
      case "low": return "bg-green-100 text-green-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <div className="mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/projects">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Projects
            </Link>
          </Button>
        </div>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-6 h-6 rounded-full ${spaceData.color}`} />
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">{spaceData.name} - ID: {id}</h1>
              <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">{spaceData.description}</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <Button variant="outline" className="w-full sm:w-auto">
              <Settings className="w-4 h-4 mr-2" />
              Space Settings
            </Button>
            <Button onClick={() => setShowCreateProject(true)} className="w-full sm:w-auto">
              <Plus className="w-4 h-4 mr-2" />
              New Project
            </Button>
          </div>
        </div>
      </div>

      {/* Space Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Target className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Total Tasks</p>
                <p className="text-2xl font-bold">{spaceStats.totalTasks}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Completed</p>
                <p className="text-2xl font-bold">{spaceStats.completedTasks}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                <Clock className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Overdue</p>
                <p className="text-2xl font-bold">{spaceStats.overdueTasks}</p>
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
                <p className="text-sm text-gray-600 dark:text-gray-400">Productivity</p>
                <p className="text-2xl font-bold">{spaceStats.teamProductivity}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder="Search projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 w-full"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-full sm:w-32">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="planning">Planning</SelectItem>
              <SelectItem value="in progress">In Progress</SelectItem>
              <SelectItem value="testing">Testing</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterPriority} onValueChange={setFilterPriority}>
            <SelectTrigger className="w-full sm:w-32">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priority</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Content */}
      <Tabs value={selectedView} onValueChange={setSelectedView} className="space-y-6">
        <TabsList>
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>

        <TabsContent value="projects" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects.map((project) => (
              <Card key={project.id} className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <Badge className={getPriorityColor(project.priority)}>
                      {project.priority}
                    </Badge>
                    <Button variant="ghost" size="sm">
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </div>
                  <CardTitle className="text-lg">{project.name}</CardTitle>
                  <CardDescription className="text-sm line-clamp-2">
                    {project.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span>Progress</span>
                      <span className="font-medium">{project.progress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        Due {project.dueDate}
                      </span>
                      <Badge className={getStatusColor(project.status)}>
                        {project.status}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
                      <span className="flex items-center gap-1">
                        <Users className="w-4 h-4" />
                        {project.assignees.length} assignees
                      </span>
                      <span className="flex items-center gap-1">
                        <CheckCircle className="w-4 h-4" />
                        {project.completedTasks}/{project.taskCount}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {project.tags.map((tag) => (
                        <Badge key={tag} variant="outline" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button asChild variant="outline" className="flex-1">
                      <Link href={`/projects/${project.id}`}>
                        <Eye className="w-4 h-4 mr-2" />
                        View Project
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm">
                      <Edit className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

      </Tabs>

      {/* Create Project Dialog */}
      <Dialog open={showCreateProject} onOpenChange={setShowCreateProject}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Project</DialogTitle>
            <DialogDescription>
              Create a new project within the {spaceData.name} space.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="project-name" className="text-sm font-medium text-gray-700">
                Project Name
              </Label>
              <Input 
                id="project-name" 
                placeholder="Enter project name"
                className="w-full"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-space" className="text-sm font-medium text-gray-700">
                Space
              </Label>
              <Select>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose a space" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="current">{spaceData.name}</SelectItem>
                  <SelectItem value="marketing">Marketing</SelectItem>
                  <SelectItem value="development">Development</SelectItem>
                  <SelectItem value="design">Design</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-description" className="text-sm font-medium text-gray-700">
                Description
              </Label>
              <Textarea
                id="project-description"
                placeholder="Describe your project"
                rows={3}
                className="w-full resize-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="project-due-date" className="text-sm font-medium text-gray-700">
                Due Date
              </Label>
              <Input 
                id="project-due-date" 
                type="date" 
                className="w-full"
              />
            </div>
            <div className="flex gap-3 pt-4">
              <Button 
                variant="outline" 
                onClick={() => setShowCreateProject(false)} 
                className="flex-1 h-10"
              >
                Cancel
              </Button>
              <Button className="flex-1 h-10 bg-green-600 hover:bg-green-700">
                Create Project
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
