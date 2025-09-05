"use client"

import { useState } from "react"
import { use } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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
  MoreHorizontal,
  ArrowLeft,
  Users,
  Calendar,
  Clock,
  CheckCircle,
  MessageSquare,
  Paperclip,
  Eye,
  Edit,
  Trash2,
  Copy,
  Archive,
  Star,
  AlertCircle,
  Target,
  TrendingUp,
} from "lucide-react"
import Link from "next/link"

// Mock data for the space
const spaceData = {
  id: 1,
  name: "Product Development",
  description: "Main workspace for product development projects",
  color: "bg-blue-500",
}

// Mock data for kanban columns and tasks
const initialColumns = [
  {
    id: "backlog",
    title: "Backlog",
    color: "bg-gray-500",
    tasks: [
      {
        id: "task-1",
        title: "Research competitor features",
        description: "Analyze what competitors are doing and identify opportunities",
        assignee: "John Doe",
        priority: "medium",
        dueDate: "2024-02-28",
        tags: ["Research", "Analysis"],
        comments: 3,
        attachments: 1,
        storyPoints: 3,
      },
      {
        id: "task-2",
        title: "Create user personas",
        description: "Develop detailed user personas for target audience",
        assignee: "Jane Smith",
        priority: "low",
        dueDate: "2024-03-05",
        tags: ["UX", "Research"],
        comments: 1,
        attachments: 0,
        storyPoints: 2,
      },
    ],
  },
  {
    id: "planning",
    title: "Planning",
    color: "bg-yellow-500",
    tasks: [
      {
        id: "task-3",
        title: "Design system architecture",
        description: "Plan the overall system architecture and data flow",
        assignee: "Mike Johnson",
        priority: "high",
        dueDate: "2024-02-25",
        tags: ["Architecture", "Planning"],
        comments: 5,
        attachments: 2,
        storyPoints: 5,
      },
      {
        id: "task-4",
        title: "Create project timeline",
        description: "Develop detailed project timeline with milestones",
        assignee: "Sarah Wilson",
        priority: "high",
        dueDate: "2024-02-22",
        tags: ["Planning", "Timeline"],
        comments: 2,
        attachments: 1,
        storyPoints: 3,
      },
    ],
  },
  {
    id: "in-progress",
    title: "In Progress",
    color: "bg-blue-500",
    tasks: [
      {
        id: "task-5",
        title: "Build authentication system",
        description: "Implement user authentication and authorization",
        assignee: "Alex Chen",
        priority: "high",
        dueDate: "2024-03-01",
        tags: ["Backend", "Security"],
        comments: 8,
        attachments: 3,
        storyPoints: 8,
      },
      {
        id: "task-6",
        title: "Design user interface",
        description: "Create wireframes and mockups for the main interface",
        assignee: "David Brown",
        priority: "medium",
        dueDate: "2024-02-28",
        tags: ["Design", "UI"],
        comments: 4,
        attachments: 2,
        storyPoints: 4,
      },
    ],
  },
  {
    id: "testing",
    title: "Testing",
    color: "bg-purple-500",
    tasks: [
      {
        id: "task-7",
        title: "Unit test backend APIs",
        description: "Write comprehensive unit tests for all API endpoints",
        assignee: "Alex Chen",
        priority: "medium",
        dueDate: "2024-03-05",
        tags: ["Testing", "Backend"],
        comments: 2,
        attachments: 1,
        storyPoints: 6,
      },
    ],
  },
  {
    id: "completed",
    title: "Completed",
    color: "bg-green-500",
    tasks: [
      {
        id: "task-8",
        title: "Project setup and configuration",
        description: "Initialize project structure and development environment",
        assignee: "Mike Johnson",
        priority: "low",
        dueDate: "2024-02-15",
        tags: ["Setup", "Configuration"],
        comments: 1,
        attachments: 0,
        storyPoints: 2,
      },
    ],
  },
]

export default function KanbanBoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [columns, setColumns] = useState(initialColumns)
  const [searchQuery, setSearchQuery] = useState("")
  const [showCreateTask, setShowCreateTask] = useState(false)
  const [selectedTask, setSelectedTask] = useState<any>(null)
  const [draggedTask, setDraggedTask] = useState<any>(null)
  const [draggedColumn, setDraggedColumn] = useState<string | null>(null)

  const handleDragStart = (e: React.DragEvent, taskId: string, columnId: string) => {
    setDraggedTask(taskId)
    setDraggedColumn(columnId)
    e.dataTransfer.effectAllowed = "move"
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
  }

  const handleDrop = (e: React.DragEvent, targetColumnId: string) => {
    e.preventDefault()
    
    if (draggedTask && draggedColumn && draggedColumn !== targetColumnId) {
      const sourceColumn = columns.find(col => col.id === draggedColumn)
      const targetColumn = columns.find(col => col.id === targetColumnId)
      
      if (sourceColumn && targetColumn) {
        const task = sourceColumn.tasks.find(t => t.id === draggedTask)
        
        if (task) {
          setColumns(prevColumns => prevColumns.map(col => {
            if (col.id === draggedColumn) {
              return { ...col, tasks: col.tasks.filter(t => t.id !== draggedTask) }
            }
            if (col.id === targetColumnId) {
              return { ...col, tasks: [...col.tasks, task] }
            }
            return col
          }))
        }
      }
    }
    
    setDraggedTask(null)
    setDraggedColumn(null)
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800"
      case "medium": return "bg-yellow-100 text-yellow-800"
      case "low": return "bg-green-100 text-green-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const filteredColumns = columns.map(column => ({
    ...column,
    tasks: column.tasks.filter(task =>
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.assignee.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }))

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <Button asChild variant="ghost" size="sm">
            <Link href={`/projects/spaces/${id}`}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Space
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <div className={`w-6 h-6 rounded-full ${spaceData.color}`} />
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Kanban Board</h1>
              <p className="text-gray-600 dark:text-gray-400">{spaceData.name}</p>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Filter className="w-4 h-4 mr-2" />
            Filter
          </Button>
          <Button onClick={() => setShowCreateTask(true)}>
            <Plus className="w-4 h-4 mr-2" />
            New Task
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
        <Input
          placeholder="Search tasks..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Kanban Board */}
      <div className="flex gap-6 overflow-x-auto pb-4">
        {filteredColumns.map((column) => (
          <div
            key={column.id}
            className="flex-shrink-0 w-80"
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, column.id)}
          >
            <div className="flex items-center gap-2 mb-4">
              <div className={`w-3 h-3 rounded-full ${column.color}`} />
              <h3 className="font-semibold text-gray-900 dark:text-white">{column.title}</h3>
              <Badge variant="secondary" className="ml-auto">
                {column.tasks.length}
              </Badge>
            </div>
            
            <div className="space-y-3">
              {column.tasks.map((task) => (
                <Card
                  key={task.id}
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  draggable
                  onDragStart={(e) => handleDragStart(e, task.id, column.id)}
                  onClick={() => setSelectedTask(task)}
                >
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <Badge className={getPriorityColor(task.priority)}>
                          {task.priority}
                        </Badge>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                      </div>
                      
                      <div>
                        <h4 className="font-medium text-gray-900 dark:text-white mb-1">
                          {task.title}
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                          {task.description}
                        </p>
                      </div>
                      
                      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <Users className="w-4 h-4" />
                        <span>{task.assignee}</span>
                      </div>
                      
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
                          <Calendar className="w-4 h-4" />
                          <span>{task.dueDate}</span>
                        </div>
                        <div className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
                          <Target className="w-4 h-4" />
                          <span>{task.storyPoints} SP</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <div className="flex gap-1">
                          {task.tags.map((tag) => (
                            <Badge key={tag} variant="outline" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                          {task.comments > 0 && (
                            <span className="flex items-center gap-1">
                              <MessageSquare className="w-4 h-4" />
                              {task.comments}
                            </span>
                          )}
                          {task.attachments > 0 && (
                            <span className="flex items-center gap-1">
                              <Paperclip className="w-4 h-4" />
                              {task.attachments}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              
              <Button
                variant="outline"
                className="w-full h-20 border-dashed border-2 border-gray-300 hover:border-gray-400"
                onClick={() => setShowCreateTask(true)}
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Task
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Task Detail Dialog */}
      <Dialog open={!!selectedTask} onOpenChange={() => setSelectedTask(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedTask?.title}</DialogTitle>
            <DialogDescription>
              {selectedTask?.description}
            </DialogDescription>
          </DialogHeader>
          {selectedTask && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Assignee</Label>
                  <p className="text-sm text-gray-900 dark:text-white">{selectedTask.assignee}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Priority</Label>
                  <Badge className={getPriorityColor(selectedTask.priority)}>
                    {selectedTask.priority}
                  </Badge>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Due Date</Label>
                  <p className="text-sm text-gray-900 dark:text-white">{selectedTask.dueDate}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Story Points</Label>
                  <p className="text-sm text-gray-900 dark:text-white">{selectedTask.storyPoints} SP</p>
                </div>
              </div>
              
              <div>
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">Tags</Label>
                <div className="flex gap-1 mt-1">
                  {selectedTask.tags.map((tag: string) => (
                    <Badge key={tag} variant="outline" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
              
              <div className="flex gap-2 pt-4">
                <Button variant="outline" className="flex-1">
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Task
                </Button>
                <Button variant="outline" className="flex-1">
                  <Copy className="w-4 h-4 mr-2" />
                  Duplicate
                </Button>
                <Button variant="outline" size="sm">
                  <Archive className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Task Dialog */}
      <Dialog open={showCreateTask} onOpenChange={setShowCreateTask}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Task</DialogTitle>
            <DialogDescription>
              Add a new task to the kanban board.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="task-title">Task Title</Label>
              <Input id="task-title" placeholder="Enter task title" />
            </div>
            <div>
              <Label htmlFor="task-description">Description</Label>
              <Textarea
                id="task-description"
                placeholder="Describe the task"
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="task-assignee">Assignee</Label>
                <Select>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose assignee" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="john-doe">John Doe</SelectItem>
                    <SelectItem value="jane-smith">Jane Smith</SelectItem>
                    <SelectItem value="mike-johnson">Mike Johnson</SelectItem>
                    <SelectItem value="alex-chen">Alex Chen</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="task-priority">Priority</Label>
                <Select>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="task-due-date">Due Date</Label>
                <Input id="task-due-date" type="date" />
              </div>
              <div>
                <Label htmlFor="task-story-points">Story Points</Label>
                <Input id="task-story-points" type="number" placeholder="0" />
              </div>
            </div>
            <div>
              <Label htmlFor="task-column">Column</Label>
              <Select>
                <SelectTrigger>
                  <SelectValue placeholder="Choose column" />
                </SelectTrigger>
                <SelectContent>
                  {columns.map((column) => (
                    <SelectItem key={column.id} value={column.id}>
                      {column.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowCreateTask(false)} className="flex-1">
                Cancel
              </Button>
              <Button className="flex-1">Create Task</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
