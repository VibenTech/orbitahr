"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  Plus, 
  MoreHorizontal, 
  Users, 
  Edit2, 
  Trash2, 
  Settings, 
  Palette,
  GripVertical,
  X,
  Calendar,
  Target,
  MessageSquare,
  Paperclip,
  Star,
  Share2,
  Edit,
  Copy,
  CheckCircle,
  Clock,
  FileText,
  Sparkles,
  Search,
  Bell,
  Filter,
  Heart,
  Smile,
  Send
} from "lucide-react"
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  DragOverlay,
} from "@dnd-kit/core"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable"
import { SortableTaskCard } from "./SortableTaskCard"
import { TaskDetailModal } from "./TaskDetailModal"
import { useDroppable } from "@dnd-kit/core"
import { useSortable } from "@dnd-kit/sortable"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface Task {
  id: string
  title: string
  description?: string
  status: string
  priority: string
  assignee: string
  assignees?: string[]
  dueDate: string
  startDate?: string
  timeEstimate?: string
  trackedTime?: string
  tags?: string[]
  customFields?: { [key: string]: any }
  subtasks?: Task[]
  relationships?: { type: string; taskId: string }[]
  comments?: { id: string; user: string; message: string; timestamp: string; reactions?: { user: string; type: string }[] }[]
  attachments?: { id: string; name: string; url: string; type: string }[]
  watchers?: string[]
  createdAt: string
  updatedAt: string
}

interface KanbanColumn {
  id: string
  title: string
  tasks: string[]
  color?: string
  icon?: string
  isDefault?: boolean
}

interface ProjectData {
  tasks: Task[]
  kanbanColumns: KanbanColumn[]
}

interface KanbanTabProps {
  projectData: ProjectData
  onTaskMove?: (taskId: string, fromColumn: string, toColumn: string) => void
  onColumnsUpdate?: (columns: KanbanColumn[]) => void
  onAddTask?: (
    columnId: string,
    task: { title: string; priority: string; assignee: string; dueDate: string }
  ) => void
}

export function KanbanTab({ projectData, onTaskMove, onColumnsUpdate, onAddTask }: KanbanTabProps) {
  const [columns, setColumns] = useState(projectData.kanbanColumns)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isDraggingColumn, setIsDraggingColumn] = useState(false)
  
  // Column management state
  const [isAddColumnOpen, setIsAddColumnOpen] = useState(false)
  const [isEditColumnOpen, setIsEditColumnOpen] = useState(false)
  const [editingColumn, setEditingColumn] = useState<KanbanColumn | null>(null)
  const [newColumnTitle, setNewColumnTitle] = useState("")
  const [newColumnColor, setNewColumnColor] = useState("gray")

  // Add Task state
  const [isAddTaskOpen, setIsAddTaskOpen] = useState(false)
  const [addTaskColumnId, setAddTaskColumnId] = useState<string>("")
  const [taskTitle, setTaskTitle] = useState("")
  const [taskPriority, setTaskPriority] = useState("medium")
  const [taskAssignee, setTaskAssignee] = useState("")
  const [taskDueDate, setTaskDueDate] = useState("")
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  
  // Debug selectedTask changes
  useEffect(() => {
    console.log('selectedTask changed:', selectedTask);
  }, [selectedTask]);


  // Handle task save
  const handleTaskSave = (updatedTask: Task) => {
    console.log('Saving task:', updatedTask);
    // Here you would typically save to your backend
    // For now, we'll just update the local state
    setSelectedTask(updatedTask);
  };

  // Handle task delete
  const handleTaskDelete = (taskId: string) => {
    console.log('Deleting task:', taskId);
    // Here you would typically delete from your backend
    // For now, we'll just close the modal
    setSelectedTask(null);
  };
  
  // Available colors for columns (ClickUp style)
  const columnColors = [
    { name: "gray", class: "bg-gray-100", hex: "#f3f4f6", label: "Gray" },
    { name: "red", class: "bg-red-100", hex: "#fecaca", label: "Red" },
    { name: "orange", class: "bg-orange-100", hex: "#fed7aa", label: "Orange" },
    { name: "yellow", class: "bg-yellow-100", hex: "#fef3c7", label: "Yellow" },
    { name: "green", class: "bg-green-100", hex: "#dcfce7", label: "Green" },
    { name: "blue", class: "bg-blue-100", hex: "#dbeafe", label: "Blue" },
    { name: "purple", class: "bg-purple-100", hex: "#e9d5ff", label: "Purple" },
    { name: "pink", class: "bg-pink-100", hex: "#fce7f3", label: "Pink" }
  ]

  // Priority color function
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high": return "bg-red-100 text-red-800"
      case "medium": return "bg-yellow-100 text-yellow-800"
      case "low": return "bg-green-100 text-green-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }
  
  // Update local columns when projectData changes
  useEffect(() => {
    setColumns(projectData.kanbanColumns)
  }, [projectData.kanbanColumns])
  
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const getTaskById = (taskId: string) => {
    const task = projectData.tasks.find(task => task.id === taskId)
    if (!task) return null
    
    // Ensure all required fields are present
    return {
      ...task,
      createdAt: task.createdAt || "2024-01-01T00:00:00Z",
      updatedAt: task.updatedAt || "2024-01-01T00:00:00Z",
      description: task.description || "",
      assignees: task.assignees || [task.assignee],
      startDate: task.startDate || task.dueDate,
      timeEstimate: task.timeEstimate || "0h",
      trackedTime: task.trackedTime || "0h",
      tags: task.tags || [],
      customFields: task.customFields || {},
      subtasks: task.subtasks || [],
      relationships: task.relationships || [],
      comments: task.comments || [],
      attachments: task.attachments || [],
      watchers: task.watchers || []
    }
  }

  const getColumnColor = (column: KanbanColumn) => {
    if (column.color) {
      const colorConfig = columnColors.find(c => c.name === column.color)
      return colorConfig?.class || "bg-gray-100"
    }
    // Fallback for legacy columns
    switch (column.id) {
      case "todo": return "bg-gray-100"
      case "in-progress": return "bg-blue-100"
      case "review": return "bg-yellow-100"
      case "done": return "bg-green-100"
      default: return "bg-gray-100"
    }
  }

  // Column management functions
  const handleAddColumn = () => {
    if (!newColumnTitle.trim()) return
    
    const newColumn: KanbanColumn = {
      id: `column-${Date.now()}`,
      title: newColumnTitle,
      tasks: [],
      color: newColumnColor,
      isDefault: false
    }
    
    const updatedColumns = [...columns, newColumn]
    setColumns(updatedColumns)
    onColumnsUpdate?.(updatedColumns)
    
    // Reset form
    setNewColumnTitle("")
    setNewColumnColor("gray")
    setIsAddColumnOpen(false)
  }
  
  const handleEditColumn = (column: KanbanColumn) => {
    setEditingColumn(column)
    setNewColumnTitle(column.title)
    setNewColumnColor(column.color || "gray")
    setIsEditColumnOpen(true)
  }
  
  const handleUpdateColumn = () => {
    if (!editingColumn || !newColumnTitle.trim()) return
    
    const updatedColumns = columns.map(col => 
      col.id === editingColumn.id 
        ? { ...col, title: newColumnTitle, color: newColumnColor }
        : col
    )
    
    setColumns(updatedColumns)
    onColumnsUpdate?.(updatedColumns)
    
    // Reset form
    setEditingColumn(null)
    setNewColumnTitle("")
    setNewColumnColor("gray")
    setIsEditColumnOpen(false)
  }
  
  const handleDeleteColumn = (columnId: string) => {
    const columnToDelete = columns.find(col => col.id === columnId)
    if (!columnToDelete || columnToDelete.isDefault) return
    
    // Move tasks from deleted column to first available column
    const firstColumn = columns.find(col => col.id !== columnId)
    if (firstColumn && columnToDelete.tasks.length > 0) {
      const updatedColumns = columns.map(col => {
        if (col.id === firstColumn.id) {
          return { ...col, tasks: [...col.tasks, ...columnToDelete.tasks] }
        }
        return col
      }).filter(col => col.id !== columnId)
      
      setColumns(updatedColumns)
      onColumnsUpdate?.(updatedColumns)
    } else {
      const updatedColumns = columns.filter(col => col.id !== columnId)
      setColumns(updatedColumns)
      onColumnsUpdate?.(updatedColumns)
    }
  }

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string)
    setIsDraggingColumn(event.active.data.current?.type === 'column')
  }

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event
    if (!over) return

    const activeId = active.id as string
    const overId = over.id as string

    console.log(`Drag over: ${activeId} over ${overId}`)

    // Skip if we're dragging a column
    if (active.data.current?.type === 'column') {
      return
    }

    // Check if we're dragging over a column (not a task)
    const targetColumn = columns.find(col => col.id === overId)
    if (!targetColumn) {
      console.log('Not dragging over a valid column')
      return
    }

    // Find the source column from the current state
    const sourceColumn = columns.find(col => col.tasks.includes(activeId))
    if (!sourceColumn) {
      console.log('Source column not found for task:', activeId)
      return
    }

    if (sourceColumn.id === targetColumn.id) {
      console.log('Same column, no need to move')
      return
    }

    console.log(`Moving task ${activeId} from ${sourceColumn.id} to ${targetColumn.id}`)

    // Update columns state for visual feedback
    setColumns(prevColumns => {
      const newColumns = prevColumns.map(col => {
        if (col.id === sourceColumn.id) {
          return {
            ...col,
            tasks: col.tasks.filter(id => id !== activeId)
          }
        }
        if (col.id === targetColumn.id) {
          return {
            ...col,
            tasks: [...col.tasks, activeId]
          }
        }
        return col
      })
      return newColumns
    })
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)
    setIsDraggingColumn(false)

    if (!over) return

    const activeId = active.id as string
    const overId = over.id as string

    // Handle column reordering
    if (active.data.current?.type === 'column') {
      if (over.data.current?.type === 'column') {
        const oldIndex = columns.findIndex(col => col.id === activeId)
        const newIndex = columns.findIndex(col => col.id === overId)

        if (oldIndex !== newIndex) {
          const reorderedColumns = arrayMove(columns, oldIndex, newIndex)
          setColumns(reorderedColumns)
          onColumnsUpdate?.(reorderedColumns)
        }
      }
      return
    }

    // Handle task movement
    const taskId = activeId
    let targetColumnId = overId

    console.log(`Drag end: task ${taskId} over ${targetColumnId}`)

    // If we're dropping on a task, get the column that contains that task
    if (!columns.find(col => col.id === targetColumnId)) {
      // Find which column contains the target task
      const targetColumn = columns.find(col => col.tasks.includes(targetColumnId))
      if (targetColumn) {
        targetColumnId = targetColumn.id
      } else {
        console.log('Could not find target column for:', targetColumnId)
        return
      }
    }

    // Verify this is a valid column
    const targetColumn = columns.find(col => col.id === targetColumnId)
    if (!targetColumn) {
      console.log('Invalid target column:', targetColumnId)
      return
    }

    // Find the source column from the current columns state
    const sourceColumn = columns.find(col => col.tasks.includes(taskId))
    if (!sourceColumn) {
      console.log('Source column not found for task:', taskId)
      return
    }

    if (sourceColumn.id === targetColumnId) {
      console.log('Same column, no move needed')
      return
    }

    console.log(`Task ${taskId} moved from ${sourceColumn.id} to ${targetColumnId}`)

    // Call parent callback to update task status
    if (onTaskMove) {
      onTaskMove(taskId, sourceColumn.id, targetColumnId)
    }
  }

  // Get task counts for each column
  const getColumnTaskCount = (columnId: string) => {
    return columns.find(col => col.id === columnId)?.tasks.length || 0
  }

  // Get tasks for a specific column
  const getColumnTasks = (columnId: string) => {
    const column = columns.find(col => col.id === columnId)
    if (!column) return []
    
    return column.tasks.map(taskId => getTaskById(taskId)).filter(Boolean) as Task[]
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-semibold text-gray-900">Board</h1>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" className="text-gray-600 hover:text-gray-900">
              <Settings className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <div className="flex gap-2">
          <Dialog open={isAddColumnOpen} onOpenChange={setIsAddColumnOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="sm" className="text-gray-600 hover:text-gray-900 border border-dashed border-gray-300 hover:border-gray-400">
                <Plus className="w-4 h-4 mr-1" />
                Add status
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Add Status</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="column-title" className="text-sm font-medium">Status name</Label>
                  <Input
                    id="column-title"
                    value={newColumnTitle}
                    onChange={(e) => setNewColumnTitle(e.target.value)}
                    placeholder="Enter status name..."
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-sm font-medium">Color</Label>
                  <div className="grid grid-cols-8 gap-2 mt-2">
                    {columnColors.map((color) => (
                      <button
                        key={color.name}
                        className={`w-8 h-8 rounded-full border-2 hover:scale-110 transition-transform ${
                          newColumnColor === color.name ? 'ring-2 ring-gray-900 ring-offset-2' : 'border-gray-200'
                        }`}
                        style={{ backgroundColor: color.hex }}
                        onClick={() => setNewColumnColor(color.name)}
                        title={color.label}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsAddColumnOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleAddColumn} className="bg-purple-600 hover:bg-purple-700">
                  Create Status
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={columns.map(col => col.id)} strategy={horizontalListSortingStrategy}>
          {/* Desktop Kanban View */}
          <div className="hidden md:flex gap-4 overflow-x-auto pb-6">
            {columns.map((column) => (
              <SortableColumn
                key={column.id}
                column={column}
                getColumnColor={getColumnColor}
                getColumnTaskCount={getColumnTaskCount}
                getColumnTasks={getColumnTasks}
                onEditColumn={handleEditColumn}
                onDeleteColumn={handleDeleteColumn}
                isDragging={isDraggingColumn}
                onOpenAddTask={(id: string) => { setAddTaskColumnId(id); setIsAddTaskOpen(true) }}
                onTaskClick={(task) => {
                  console.log('Task clicked in SortableColumn:', task);
                  setSelectedTask(task);
                }}
              />
            ))}
          </div>
          
          {/* Mobile List View */}
          <div className="md:hidden space-y-6">
            {columns.map((column) => (
              <div key={column.id} className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className={`w-3 h-3 rounded-full ${getColumnColor(column)}`} />
                  <h3 className="font-semibold text-gray-900 dark:text-white">{column.title}</h3>
                  <Badge variant="secondary" className="ml-auto">
                    {getColumnTaskCount(column.id)}
                  </Badge>
                </div>
                
                <div className="space-y-3">
                  {getColumnTasks(column.id).map((task) => (
                    <Card key={task.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => {
                      console.log('Task clicked:', task);
                      setSelectedTask(task);
                    }}>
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
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              Status: {task.status}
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
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  
                  <Button
                    variant="outline"
                    className="w-full h-16 border-dashed border-2 border-gray-300 hover:border-gray-400"
                    onClick={() => { setAddTaskColumnId(column.id); setIsAddTaskOpen(true) }}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Task to {column.title}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </SortableContext>
        
        <DragOverlay>
          {activeId ? (
            <div className="opacity-80">
              {isDraggingColumn ? (
                <div className="w-80">
                  <Card className="border-2 border-gray-300 shadow-lg">
                    <CardHeader>
                      <CardTitle>Column</CardTitle>
                    </CardHeader>
                  </Card>
                </div>
              ) : (
                <SortableTaskCard
                  task={getTaskById(activeId)!}
                  columnId=""
                  onTaskClick={(task) => {
                    console.log('Task clicked in drag overlay:', task);
                    setSelectedTask(task);
                  }}
                />
              )}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Edit Column Dialog */}
      <Dialog open={isEditColumnOpen} onOpenChange={setIsEditColumnOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Status</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="edit-column-title" className="text-sm font-medium">Status name</Label>
              <Input
                id="edit-column-title"
                value={newColumnTitle}
                onChange={(e) => setNewColumnTitle(e.target.value)}
                placeholder="Enter status name..."
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-sm font-medium">Color</Label>
              <div className="grid grid-cols-8 gap-2 mt-2">
                {columnColors.map((color) => (
                  <button
                    key={color.name}
                    className={`w-8 h-8 rounded-full border-2 hover:scale-110 transition-transform ${
                      newColumnColor === color.name ? 'ring-2 ring-gray-900 ring-offset-2' : 'border-gray-200'
                    }`}
                    style={{ backgroundColor: color.hex }}
                    onClick={() => setNewColumnColor(color.name)}
                    title={color.label}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditColumnOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateColumn} className="bg-purple-600 hover:bg-purple-700">
              Update Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Task Dialog */}
      <Dialog open={isAddTaskOpen} onOpenChange={setIsAddTaskOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Task</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="task-title" className="text-sm font-medium">Title</Label>
              <Input id="task-title" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Task title" className="mt-1" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium">Priority</Label>
                <Select value={taskPriority} onValueChange={setTaskPriority}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Priority" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="due" className="text-sm font-medium">Due date</Label>
                <Input id="due" type="date" value={taskDueDate} onChange={(e) => setTaskDueDate(e.target.value)} className="mt-1" />
              </div>
            </div>
            <div>
              <Label htmlFor="assignee" className="text-sm font-medium">Assignee</Label>
              <Input id="assignee" value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)} placeholder="Assignee name" className="mt-1" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddTaskOpen(false)}>Cancel</Button>
            <Button onClick={() => {
              if (!taskTitle.trim() || !addTaskColumnId) return
              onAddTask?.(addTaskColumnId, { title: taskTitle.trim(), priority: taskPriority, assignee: taskAssignee || "Unassigned", dueDate: taskDueDate || new Date().toISOString().slice(0,10) })
              setTaskTitle("")
              setTaskAssignee("")
              setTaskDueDate("")
              setTaskPriority("medium")
              setIsAddTaskOpen(false)
            }} className="bg-purple-600 hover:bg-purple-700">Create Task</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Task Detail Modal */}
      <TaskDetailModal
        task={selectedTask}
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        onSave={handleTaskSave}
        onDelete={handleTaskDelete}
      />
    </div>
  )
}

// Sortable Column Component with Edit/Delete functionality
function SortableColumn({ 
  column, 
  getColumnColor, 
  getColumnTaskCount,
  getColumnTasks,
  onEditColumn,
  onDeleteColumn,
  isDragging,
  onOpenAddTask,
  onTaskClick
}: { 
  column: KanbanColumn
  getColumnColor: (column: KanbanColumn) => string
  getColumnTaskCount: (columnId: string) => number
  getColumnTasks: (columnId: string) => Task[]
  onEditColumn: (column: KanbanColumn) => void
  onDeleteColumn: (columnId: string) => void
  isDragging: boolean
  onOpenAddTask: (columnId: string) => void
  onTaskClick: (task: Task) => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef: setSortableNodeRef,
    transform,
    transition,
    isDragging: isColumnDragging,
  } = useSortable({ 
    id: column.id,
    data: {
      type: 'column',
      column
    }
  })

  const style = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
    opacity: isColumnDragging ? 0.5 : 1,
  }

  return (
    <div 
      ref={setSortableNodeRef}
      style={style}
      className="w-72 flex-shrink-0"
    >
      <div className={`bg-white rounded-md border border-gray-200 ${isColumnDragging ? 'rotate-3' : ''}`}>
        <div className="px-3 py-2 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div 
                {...attributes}
                {...listeners}
                className="cursor-grab active:cursor-grabbing p-1 hover:bg-gray-200/50 rounded"
              >
                <GripVertical className="w-3 h-3 text-gray-400" />
              </div>
              <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
                {column.title}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 bg-white px-2 py-1 rounded-full font-medium border border-gray-200">
                {getColumnTaskCount(column.id)}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 hover:bg-gray-200/50">
                    <MoreHorizontal className="w-3 h-3 text-gray-400" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => onEditColumn(column)}>
                    <Edit2 className="w-4 h-4 mr-2" />
                    Edit status
                  </DropdownMenuItem>
                  {!column.isDefault && (
                    <DropdownMenuItem 
                      onClick={() => onDeleteColumn(column.id)}
                      className="text-red-600"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete status
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
        <div className="p-3">
          <DroppableTaskArea 
            column={column}
            getColumnTasks={getColumnTasks}
            getColumnTaskCount={getColumnTaskCount}
            onOpenAddTask={onOpenAddTask}
            onTaskClick={onTaskClick}
          />
        </div>
      </div>
    </div>
  )
}

// Separate droppable area for tasks
function DroppableTaskArea({
  column,
  getColumnTasks,
  getColumnTaskCount,
  onOpenAddTask,
  onTaskClick
}: {
  column: KanbanColumn
  getColumnTasks: (columnId: string) => Task[]
  getColumnTaskCount: (columnId: string) => number
  onOpenAddTask: (columnId: string) => void
  onTaskClick: (task: Task) => void
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: {
      type: 'column',
      column
    }
  })

  return (
    <div 
      ref={setNodeRef}
      className="space-y-2 transition-colors"
      style={{
        backgroundColor: isOver ? 'rgba(59, 130, 246, 0.06)' : 'transparent'
      }}
    >
      <SortableContext
        items={column.tasks}
        strategy={verticalListSortingStrategy}
      >
        {getColumnTasks(column.id).map((task) => (
          <SortableTaskCard
            key={task.id}
            task={task}
            columnId={column.id}
            onTaskClick={(task) => {
              console.log('Task clicked in DroppableTaskArea:', task);
              onTaskClick(task);
            }}
          />
        ))}
      </SortableContext>
      
      {getColumnTaskCount(column.id) === 0 && (
        <div className="flex flex-col items-center justify-center py-6 text-gray-400">
          <p className="text-sm text-gray-500">Drop here</p>
        </div>
      )}
      
      <Button 
        variant="ghost" 
        size="sm"
        className="w-full justify-start text-gray-600 hover:text-gray-900 px-2 py-2"
        onClick={() => onOpenAddTask(column.id)}
      >
        <Plus className="w-4 h-4 mr-1" />
        Add Task
      </Button>
    </div>
  )
}
