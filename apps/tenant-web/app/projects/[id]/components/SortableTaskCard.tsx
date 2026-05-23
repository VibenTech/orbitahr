"use client"

import { Card, CardContent } from \"@/components/ui/card\"
import { Badge } from \"@/components/ui/badge\"
import { useSortable } from \"@dnd-kit/sortable\"
import { CSS } from \"@dnd-kit/utilities\"
import { Calendar, User, UserCheck } from \"lucide-react\"
import { useUser } from \"@/lib/stores/auth-store\"
import { cn } from \"@/lib/utils\"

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
  const { user } = useUser()
  const isMyTask = useMemo(() => {
    if (!user) return false
    // Check if user is in assignees list or matches the primary assignee name (heuristic)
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
      case \"urgent\": return \"bg-red-200 text-red-800 border-red-300\"
      case \"high\": return \"bg-red-100 text-red-700 border-red-200\"
      case \"medium\": return \"bg-yellow-100 text-yellow-700 border-yellow-200\"
      case \"low\": return \"bg-green-100 text-green-700 border-green-200\"
      default: return \"bg-gray-100 text-gray-700 border-gray-200\"
    }
  }

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        \"cursor-grab active:cursor-grabbing transition-all border bg-white hover:bg-gray-50 shadow-none\",
        isMyTask ? \"border-l-4 border-l-primary border-gray-200\" : \"border-gray-200\"
      )}
      onClick={(e) => {
        e.stopPropagation();
        if (onTaskClick) {
          onTaskClick(task);
        }
      }}
    >
      <CardContent className=\"p-3\">
        <div className=\"space-y-2\">
          <div className=\"flex items-start justify-between gap-2\">
            <h4 className=\"font-medium text-gray-900 text-[13px] leading-snug flex-1 truncate\">{task.title}</h4>
            {isMyTask && (
              <Badge variant=\"outline\" className=\"h-4 px-1 text-[9px] font-bold border-primary/30 bg-primary/5 text-primary shrink-0\">
                YOU
              </Badge>
            )}
          </div>
          
          <div className=\"flex items-center justify-between\">
            <Badge className={cn(getPriorityColor(task.priority), \"border text-[10px] font-medium px-2 py-0.5 capitalize\")}>
              {task.priority}
            </Badge>
            <div className=\"flex items-center gap-1 text-[11px] text-gray-500\">
              <Calendar className=\"w-3 h-3\" />
              {task.dueDate}
            </div>
          </div>
          
          <div className=\"flex items-center gap-2\">
            <div className={cn(
              \"w-5 h-5 rounded-full flex items-center justify-center\",
              isMyTask ? \"bg-primary/20\" : \"bg-gray-200\"
            )}>
              {isMyTask ? <UserCheck className=\"w-3 h-3 text-primary\" /> : <User className=\"w-3 h-3 text-gray-600\" />}
            </div>
            <span className={cn(
              \"text-[11px] font-medium\",
              isMyTask ? \"text-primary\" : \"text-gray-600\"
            )}>{isMyTask ? \"Assigned to You\" : task.assignee}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
