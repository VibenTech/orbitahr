"use client"

import { useMemo } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Calendar, User, UserCheck } from "lucide-react"
import { useUser } from "@/lib/stores/auth-store"
import { cn } from "@/lib/utils"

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
  subtasks?: any[]
  relationships?: { type: string; taskId: string }[]
  comments?: any[]
  attachments?: any[]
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
  const user = useUser()
  const isMyTask = useMemo(() => {
    if (!user) return false
    if (task.assignees?.includes(user.id)) return true
    const myName = `${user.firstName} ${user.lastName}`.trim().toLowerCase()
    return task.assignee.toLowerCase() === myName
  }, [user, task.assignees, task.assignee])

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
      case "urgent": return "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800/30"
      case "high": return "bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-400 border-orange-200/50 dark:border-orange-800/30"
      case "medium": return "bg-yellow-50 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-400 border-yellow-200/50 dark:border-yellow-800/30"
      case "low": return "bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-400 border-green-200/50 dark:border-green-800/30"
      default: return "bg-muted text-muted-foreground border-border"
    }
  }

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        "cursor-grab active:cursor-grabbing transition-all border bg-card hover:bg-muted/50 shadow-sm",
        isMyTask ? "border-l-4 border-l-primary border-border" : "border-border"
      )}
      onClick={(e) => {
        e.stopPropagation();
        if (onTaskClick) {
          onTaskClick(task);
        }
      }}
    >
      <CardContent className="p-3">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-medium text-foreground text-[13px] leading-snug flex-1 truncate">{task.title}</h4>
            {isMyTask && (
              <Badge variant="outline" className="h-4 px-1 text-[9px] font-bold border-primary/30 bg-primary/5 text-primary shrink-0">
                YOU
              </Badge>
            )}
          </div>
          
          <div className="flex items-center justify-between">
            <Badge className={cn(getPriorityColor(task.priority), "border text-[10px] font-medium px-2 py-0.5 capitalize")}>
              {task.priority}
            </Badge>
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Calendar className="w-3 h-3" />
              {task.dueDate}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <div className={cn(
              "w-5 h-5 rounded-full flex items-center justify-center",
              isMyTask ? "bg-primary/20" : "bg-muted"
            )}>
              {isMyTask ? <UserCheck className="w-3 h-3 text-primary" /> : <User className="w-3 h-3 text-muted-foreground" />}
            </div>
            <span className={cn(
              "text-[11px] font-medium",
              isMyTask ? "text-primary" : "text-muted-foreground"
            )}>{isMyTask ? "Assigned to You" : task.assignee}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
