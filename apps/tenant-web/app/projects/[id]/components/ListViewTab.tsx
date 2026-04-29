"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useDeleteTask, useUpdateTask } from "@/lib/hooks/use-tasks"
import { Calendar, Flag, Loader2, Search, Trash2, User } from "lucide-react"
import { useState } from "react"

interface ApiTask {
  id: string
  title: string
  description?: string
  status: string
  priority: string
  dueDate?: string
  users?: { user: { id: string; firstName: string; lastName: string } }[]
}

interface ListViewTabProps {
  projectId: string
  tasks: ApiTask[]
  tasksLoading: boolean
}

const STATUS_COLOR: Record<string, string> = {
  TODO: "bg-gray-100 text-gray-800 border-gray-200",
  IN_PROGRESS: "bg-blue-100 text-blue-800 border-blue-200",
  REVIEW: "bg-yellow-100 text-yellow-800 border-yellow-200",
  COMPLETED: "bg-green-100 text-green-800 border-green-200",
  CANCELLED: "bg-red-100 text-red-800 border-red-200",
}

const STATUS_LABEL: Record<string, string> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  REVIEW: "Review",
  COMPLETED: "Done",
  CANCELLED: "Cancelled",
}

const PRIORITY_COLOR: Record<string, string> = {
  LOW: "bg-green-100 text-green-800 border-green-200",
  MEDIUM: "bg-yellow-100 text-yellow-800 border-yellow-200",
  HIGH: "bg-red-100 text-red-800 border-red-200",
  URGENT: "bg-purple-100 text-purple-800 border-purple-200",
}

const PRIORITY_ICON: Record<string, string> = {
  LOW: "🟢", MEDIUM: "🟡", HIGH: "🔴", URGENT: "🚨",
}

export function ListViewTab({ projectId, tasks, tasksLoading }: ListViewTabProps) {
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [priorityFilter, setPriorityFilter] = useState("")

  const updateTask = useUpdateTask(projectId)
  const deleteTask = useDeleteTask(projectId)

  const filtered = tasks
    .filter((t) => {
      if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false
      if (statusFilter && t.status !== statusFilter) return false
      if (priorityFilter && t.priority !== priorityFilter) return false
      return true
    })
    .sort((a, b) => {
      const po: Record<string, number> = { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }
      return (po[b.priority] ?? 0) - (po[a.priority] ?? 0)
    })

  const assigneeName = (task: ApiTask) => {
    if (!task.users?.length) return "Unassigned"
    const u = task.users[0].user
    return `${u.firstName} ${u.lastName}`
  }

  const isOverdue = (task: ApiTask) =>
    task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "COMPLETED"

  if (tasksLoading) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground gap-2">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading tasks…
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card className="border-0 shadow-sm bg-gray-50">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search tasks…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">All Status</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="REVIEW">Review</option>
              <option value="COMPLETED">Done</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">All Priority</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="border-0 shadow-lg overflow-hidden">
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-gray-400 text-sm">
              No tasks found
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      <div className="flex items-center gap-2"><Flag className="w-4 h-4" /> Task</div>
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Priority</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      <div className="flex items-center gap-2"><User className="w-4 h-4" /> Assignee</div>
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      <div className="flex items-center gap-2"><Calendar className="w-4 h-4" /> Due Date</div>
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {filtered.map((task, idx) => (
                    <tr key={task.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 bg-gradient-to-br from-blue-400 to-purple-500 rounded-lg flex items-center justify-center text-white text-xs font-semibold shrink-0">
                            {idx + 1}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">{task.title}</p>
                            {task.description && (
                              <p className="text-xs text-gray-500 truncate max-w-xs">{task.description}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge className={`${STATUS_COLOR[task.status]} border text-xs`}>
                          {STATUS_LABEL[task.status] ?? task.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5">
                          <span>{PRIORITY_ICON[task.priority]}</span>
                          <Badge className={`${PRIORITY_COLOR[task.priority]} border text-xs`}>
                            {task.priority.charAt(0) + task.priority.slice(1).toLowerCase()}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center shrink-0">
                            <User className="w-3 h-3 text-white" />
                          </div>
                          <span className="text-sm text-gray-900">{assigneeName(task)}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {task.dueDate ? (
                          <div className={`flex items-center gap-1.5 ${isOverdue(task) ? "text-red-600 font-medium" : "text-gray-600"}`}>
                            <Calendar className="w-3.5 h-3.5" />
                            <span className="text-sm">{task.dueDate.slice(0, 10)}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1">
                          <select
                            value={task.status}
                            onChange={(e) =>
                              updateTask.mutate({ taskId: task.id, data: { status: e.target.value as any } })
                            }
                            className="text-xs border border-gray-200 rounded px-1.5 py-1 bg-white focus:ring-1 focus:ring-blue-500"
                          >
                            <option value="TODO">To Do</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="REVIEW">Review</option>
                            <option value="COMPLETED">Done</option>
                            <option value="CANCELLED">Cancelled</option>
                          </select>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 hover:bg-red-50 hover:text-red-600"
                            onClick={() => deleteTask.mutate(task.id)}
                            disabled={deleteTask.isPending}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
