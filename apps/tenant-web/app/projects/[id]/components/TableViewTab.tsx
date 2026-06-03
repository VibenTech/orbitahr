"use client"

import { useState, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Plus, Check, Circle, AlertCircle, Clock, Eye, CheckCircle2, MoreHorizontal, User, Calendar as CalendarIcon, Flag } from "lucide-react"
import { useCreateTask, useUpdateTask, KanbanColumn, TaskPriorityConfig } from "@/lib/hooks/use-tasks"
import { format, parseISO, isValid } from "date-fns"
import { toast } from "sonner"

interface ApiTask {
  id: string
  title: string
  description?: string
  status: string
  priority: string
  dueDate?: string
  comments?: any[]
  users?: { user: { id: string; firstName: string; lastName: string } }[]
  subtasks?: any[]
}

interface TableViewTabProps {
  projectId: string
  tasks: ApiTask[]
  availableAssignees?: { id: string; name: string }[]
  kanbanColumns?: KanbanColumn[]
  taskPriorities?: TaskPriorityConfig[]
}

const COLOR_MAP: Record<string, string> = {
  gray: "#6B7280", blue: "#3b82f6", green: "#4CAF50", yellow: "#D4A843",
  orange: "#f97316", red: "#ef4444", purple: "#8B8FC7", pink: "#ec4899",
}

export function TableViewTab({
  projectId,
  tasks,
  availableAssignees = [],
  kanbanColumns = [],
  taskPriorities = []
}: TableViewTabProps) {
  const createTask = useCreateTask(projectId)
  const updateTask = useUpdateTask(projectId)
  const [newTitle, setNewTitle] = useState("")

  const handleAddTask = () => {
    if (!newTitle.trim()) return
    createTask.mutate({
      title: newTitle.trim(),
      status: kanbanColumns[0]?.id || "TODO",
      priority: taskPriorities[2]?.id || "MEDIUM",
    }, {
      onSuccess: () => {
        setNewTitle("")
      }
    })
  }

  const handleUpdateStatus = (taskId: string, statusId: string) => {
    updateTask.mutate({ taskId, data: { status: statusId } })
  }

  const handleUpdatePriority = (taskId: string, priorityId: string) => {
    updateTask.mutate({ taskId, data: { priority: priorityId } })
  }

  const handleUpdateDate = (taskId: string, dateStr: string) => {
    updateTask.mutate({ taskId, data: { dueDate: dateStr || null } })
  }

  const handleUpdateAssignee = (taskId: string, userId: string, isAssigned: boolean) => {
    const task = tasks.find(t => t.id === taskId)
    if (!task) return
    const currentIds = (task.users || []).map((u: any) => u.user.id)
    const newIds = isAssigned 
      ? currentIds.filter(id => id !== userId)
      : [...currentIds, userId]
    updateTask.mutate({ taskId, data: { assignedUserIds: newIds } })
  }

  return (
    <div className="border border-border rounded-xl bg-card overflow-hidden shadow-sm">
      <div className="overflow-x-auto min-w-full scrollbar-thin">
        <table className="min-w-full divide-y divide-border text-xs">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-4 py-3 text-left font-bold text-muted-foreground uppercase tracking-wider w-1/3">Task Title</th>
              <th className="px-4 py-3 text-left font-bold text-muted-foreground uppercase tracking-wider w-1/6">Assignees</th>
              <th className="px-4 py-3 text-left font-bold text-muted-foreground uppercase tracking-wider w-1/6">Status</th>
              <th className="px-4 py-3 text-left font-bold text-muted-foreground uppercase tracking-wider w-1/6">Priority</th>
              <th className="px-4 py-3 text-left font-bold text-muted-foreground uppercase tracking-wider w-1/6">Due Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {tasks.map((task) => {
              const taskAssignees = task.users?.map((u: any) => u.user) || []
              const activeStatus = kanbanColumns.find(c => c.id === task.status)
              const activePriority = taskPriorities.find(p => p.id === task.priority)

              return (
                <tr key={task.id} className="hover:bg-muted/20 transition-colors group">
                  {/* Title Cell */}
                  <td className="px-4 py-2.5 font-medium text-foreground">
                    <div className="flex items-center gap-2">
                       <input 
                         type="text" 
                         defaultValue={task.title}
                         onBlur={(e) => {
                           if (e.target.value.trim() && e.target.value !== task.title) {
                             updateTask.mutate({ taskId: task.id, data: { title: e.target.value.trim() } })
                           }
                         }}
                         className="bg-transparent border-none outline-none focus:bg-muted/40 px-1 py-0.5 rounded w-full font-medium"
                       />
                    </div>
                  </td>

                  {/* Assignees Cell */}
                  <td className="px-4 py-2.5">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <div className="flex -space-x-1 cursor-pointer min-h-6 items-center">
                          {taskAssignees.length === 0 ? (
                            <span className="w-5 h-5 rounded-full border border-dashed border-muted-foreground/30 flex items-center justify-center text-muted-foreground/50 hover:bg-muted">
                              <User className="w-3 h-3" />
                            </span>
                          ) : (
                            taskAssignees.map((assignee: any) => (
                              <div 
                                key={assignee.id} 
                                className="w-5 h-5 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 border border-card flex items-center justify-center text-[8px] font-bold text-white uppercase shadow-sm"
                                title={`${assignee.firstName} ${assignee.lastName}`}
                              >
                                {assignee.firstName[0]}{assignee.lastName[0]}
                              </div>
                            ))
                          )}
                        </div>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="text-xs">
                        {availableAssignees.map((a) => {
                          const isAssigned = taskAssignees.some((ta: any) => ta.id === a.id)
                          return (
                            <DropdownMenuItem 
                              key={a.id} 
                              onClick={() => handleUpdateAssignee(task.id, a.id, isAssigned)}
                              className="flex items-center justify-between gap-4"
                            >
                              <span>{a.name}</span>
                              {isAssigned && <Check className="w-3.5 h-3.5 text-green-600" />}
                            </DropdownMenuItem>
                          )
                        })}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>

                  {/* Status Cell */}
                  <td className="px-4 py-2.5">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <span 
                          className="px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer border hover:opacity-80 transition-opacity flex items-center gap-1.5 w-fit"
                          style={{ 
                            color: activeStatus?.color ? (COLOR_MAP[activeStatus.color] || activeStatus.color) : "#6b7280",
                            backgroundColor: `${activeStatus?.color ? (COLOR_MAP[activeStatus.color] || activeStatus.color) : "#6b7280"}10`,
                            borderColor: `${activeStatus?.color ? (COLOR_MAP[activeStatus.color] || activeStatus.color) : "#6b7280"}30`
                          }}
                        >
                          <Circle className="w-2.5 h-2.5 fill-current" />
                          {activeStatus?.label || task.status}
                        </span>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="text-xs">
                        {kanbanColumns.map((c) => (
                          <DropdownMenuItem key={c.id} onClick={() => handleUpdateStatus(task.id, c.id)}>
                            <div className="flex items-center gap-2">
                              <Circle className="w-2.5 h-2.5 fill-current" style={{ color: COLOR_MAP[c.color] || c.color }} />
                              <span>{c.label}</span>
                            </div>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>

                  {/* Priority Cell */}
                  <td className="px-4 py-2.5">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <span 
                          className="px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer border hover:opacity-80 transition-opacity flex items-center gap-1 w-fit"
                          style={{ 
                            color: activePriority?.color || "#6b7280",
                            backgroundColor: `${activePriority?.color || "#6b7280"}10`,
                            borderColor: `${activePriority?.color || "#6b7280"}30`
                          }}
                        >
                          <Flag className="w-3 h-3" fill={activePriority?.color || "#6b7280"} />
                          {activePriority?.label || task.priority}
                        </span>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="text-xs">
                        {taskPriorities.map((p) => (
                          <DropdownMenuItem key={p.id} onClick={() => handleUpdatePriority(task.id, p.id)}>
                            <div className="flex items-center gap-2">
                              <Flag className="w-3.5 h-3.5" fill={p.color} style={{ color: p.color }} />
                              <span>{p.label}</span>
                            </div>
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>

                  {/* Due Date Cell */}
                  <td className="px-4 py-2.5 text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <CalendarIcon className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
                      <input 
                        type="date"
                        defaultValue={task.dueDate ? task.dueDate.slice(0, 10) : ""}
                        onChange={(e) => handleUpdateDate(task.id, e.target.value)}
                        className="bg-transparent border-none outline-none text-xs text-muted-foreground w-28 cursor-pointer focus:bg-muted/40 rounded px-1"
                      />
                    </div>
                  </td>
                </tr>
              )
            })}

            {/* Quick Add Row */}
            <tr className="bg-muted/30">
              <td colSpan={5} className="px-4 py-2">
                <div className="flex items-center gap-2">
                  <Plus className="w-4 h-4 text-muted-foreground" />
                  <Input 
                    type="text"
                    placeholder="+ Click to quick add task... (Press Enter)"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddTask()}
                    className="h-8 text-xs border-none bg-transparent hover:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-0 w-full"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
