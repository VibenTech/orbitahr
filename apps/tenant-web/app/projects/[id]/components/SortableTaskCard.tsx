"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Calendar, User } from "lucide-react"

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

interface SortableTaskCardProps {
  task: Task
  columnId: string
  onTaskClick?: (task: Task) => void
}

export function SortableTaskCard({ task, columnId, onTaskClick }: SortableTaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: task.id,
    data: {
      type: 'task',
      task,
      columnId
    }
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 1000 : 1,
  }

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case "urgent": return "bg-red-200 text-red-800 border-red-300"
      case "high": return "bg-red-100 text-red-700 border-red-200"
      case "medium": return "bg-yellow-100 text-yellow-700 border-yellow-200"
      case "low": return "bg-green-100 text-green-700 border-green-200"
      default: return "bg-gray-100 text-gray-700 border-gray-200"
    }
  }

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="cursor-grab active:cursor-grabbing transition-colors border border-gray-200 bg-white hover:bg-gray-50 shadow-none"
      onClick={(e) => {
        e.stopPropagation();
        if (onTaskClick) {
          console.log('SortableTaskCard clicked:', task);
          onTaskClick(task);
        }
      }}
    >
      <CardContent className="p-3">
        <div className="space-y-2">
          <div className="flex items-start justify-between">
            <h4 className="font-medium text-gray-900 text-[13px] leading-snug flex-1 pr-2">{task.title}</h4>
          </div>
          
          <div className="flex items-center justify-between">
            <Badge className={`${getPriorityColor(task.priority)} border text-[10px] font-medium px-2 py-0.5 capitalize`}>
              {task.priority}
            </Badge>
            <div className="flex items-center gap-1 text-[11px] text-gray-500">
              <Calendar className="w-3 h-3" />
              {task.dueDate}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-gray-200 flex items-center justify-center">
              <User className="w-3 h-3 text-gray-600" />
            </div>
            <span className="text-[11px] text-gray-600 font-medium">{task.assignee}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
