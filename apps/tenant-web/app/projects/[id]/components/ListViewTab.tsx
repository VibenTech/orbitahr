"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  AlertCircle,
  Flag,
  MessageSquare,
  Plus,
} from "lucide-react"
import { useCreateTask, useDeleteTask, useProjectTasks } from "@/lib/hooks/use-tasks"
import { TaskDetailModal } from "./TaskDetailModal"
import { CreateTaskModal } from "./CreateTaskModal"

interface ApiTask {
  id: string
  title: string
  description?: string
  status: string
  priority: string
  dueDate?: string
  comments?: any[]
  users?: { user: { id: string; firstName: string; lastName: string } }[]
}

interface ListViewTabProps {
  projectId: string
  tasks: ApiTask[]
  tasksLoading: boolean
  availableAssignees?: { id: string; name: string }[]
}

type UiStatus = "todo" | "in-progress" | "review" | "done" | "closed"
type UiPriority = "urgent" | "high" | "normal" | "low"

const statusIcon: Record<UiStatus, JSX.Element> = {
  todo: <Circle className="h-4 w-4 text-status-todo" />,
  "in-progress": <Clock className="h-4 w-4 text-status-in-progress" />,
  review: <Eye className="h-4 w-4 text-status-review" />,
  done: <CheckCircle2 className="h-4 w-4 text-status-done" />,
  closed: <AlertCircle className="h-4 w-4 text-status-closed" />,
}

const priorityColor: Record<UiPriority, string> = {
  urgent: "text-priority-urgent",
  high: "text-priority-high",
  normal: "text-priority-normal",
  low: "text-priority-low",
}

const statusBadgeClass: Record<UiStatus, string> = {
  todo: "bg-status-todo/15 text-status-todo",
  "in-progress": "bg-status-in-progress/15 text-status-in-progress",
  review: "bg-status-review/15 text-status-review",
  done: "bg-status-done/15 text-status-done",
  closed: "bg-status-closed/15 text-status-closed",
}

const statusLabel: Record<UiStatus, string> = {
  todo: "To Do",
  "in-progress": "In Progress",
  review: "In Review",
  done: "Done",
  closed: "Closed",
}

function mapStatus(status: string): UiStatus {
  const v = (status ?? "").toUpperCase()
  if (v === "IN_PROGRESS") return "in-progress"
  if (v === "REVIEW") return "review"
  if (v === "COMPLETED") return "done"
  if (v === "CANCELLED") return "closed"
  return "todo"
}

function mapPriority(priority: string): UiPriority {
  const v = (priority ?? "").toUpperCase()
  if (v === "URGENT") return "urgent"
  if (v === "HIGH") return "high"
  if (v === "LOW") return "low"
  return "normal"
}

function parseTaskMeta(description?: string | null) {
  const raw = description ?? ""
  const marker = "---task-meta---"
  const markerIndex = raw.indexOf(marker)
  if (markerIndex === -1) return { subtasks: [] as any[] }
  try {
    const metaRaw = raw.slice(markerIndex + marker.length).trim()
    const parsed = JSON.parse(metaRaw)
    return { subtasks: Array.isArray(parsed.subtasks) ? parsed.subtasks : [] }
  } catch {
    return { subtasks: [] as any[] }
  }
}

function formatDueDate(d?: string | null) {
  if (!d) return ""
  try {
    return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })
  } catch {
    return d.slice(0, 10)
  }
}

export function ListViewTab({ projectId, tasks, tasksLoading, availableAssignees = [] }: ListViewTabProps) {
  const { data: liveTasks = [] } = useProjectTasks(projectId)
  const sourceTasks = liveTasks.length > 0 ? liveTasks : tasks
  const deleteTask = useDeleteTask(projectId)
  const createTask = useCreateTask(projectId)
  const [selectedTask, setSelectedTask] = useState<any | null>(null)
  const [createTaskOpen, setCreateTaskOpen] = useState(false)

  const normalizedTasks = useMemo(
    () =>
      sourceTasks.map((task: any) => {
        const subtasks = parseTaskMeta(task.description).subtasks
        return {
          ...task,
          statusUi: mapStatus(task.status),
          priorityUi: mapPriority(task.priority),
          commentsUi: task.comments ?? [],
          subtasksUi: subtasks,
          dueDateUi: formatDueDate(task.dueDate),
          assigneesUi: (task.users ?? []).map((u: any) => ({
            id: u.user.id,
            name: `${u.user.firstName} ${u.user.lastName}`.trim(),
          })),
        }
      }),
    [sourceTasks],
  )

  const statusOptions = [
    { id: "todo", label: "To Do", color: "#8B8FC7" },
    { id: "in-progress", label: "In Progress", color: "#4EADD5" },
    { id: "review", label: "In Review", color: "#D4A843" },
    { id: "done", label: "Done", color: "#4CAF50" },
  ]

  if (tasksLoading) {
    return (
      <div className="flex h-48 items-center justify-center gap-2 text-muted-foreground">
        <Clock className="h-5 w-5 animate-spin" /> Loading tasks...
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-border bg-surface-raised">
        <div className="grid grid-cols-[1fr_100px_100px_120px_80px] gap-4 border-b border-border bg-surface-sunken px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span>Task</span>
          <span>Status</span>
          <span>Priority</span>
          <span>Assignee</span>
          <span>Due</span>
        </div>

        {normalizedTasks.map((task: any) => {
          const done = task.subtasksUi.filter((s: any) => s.completed).length
          const total = task.subtasksUi.length
          return (
            <button
              key={task.id}
              onClick={() => setSelectedTask(task)}
              className="grid w-full grid-cols-[1fr_100px_100px_120px_80px] gap-4 border-b border-border px-5 py-3.5 text-left transition-colors last:border-b-0 hover:bg-accent/50"
              type="button"
            >
              <div className="flex min-w-0 items-center gap-3">
                {statusIcon[task.statusUi]}
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{task.title}</div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">{String(task.id).slice(0, 8)}</span>
                    {task.commentsUi.length > 0 && (
                      <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
                        <MessageSquare className="h-3 w-3" /> {task.commentsUi.length}
                      </span>
                    )}
                    {total > 0 && <span className="text-[11px] text-muted-foreground">{done}/{total}</span>}
                  </div>
                </div>
              </div>

              <div className="flex items-center">
                <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${statusBadgeClass[task.statusUi]}`}>
                  {statusLabel[task.statusUi]}
                </span>
              </div>

              <div className="flex items-center">
                <Flag className={`h-3.5 w-3.5 ${priorityColor[task.priorityUi]}`} />
                <span className="ml-1.5 text-xs capitalize text-foreground">{task.priorityUi}</span>
              </div>

              <div className="flex items-center -space-x-1.5">
                {task.assigneesUi.slice(0, 3).map((a: any) => (
                  <div key={a.id} className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface-raised bg-primary text-[9px] font-bold text-primary-foreground">
                    {a.name.split(" ").map((n: string) => n[0]).join("")}
                  </div>
                ))}
              </div>

              <div className="flex items-center text-xs text-muted-foreground">{task.dueDateUi || "No due"}</div>
            </button>
          )
        })}

        <div
          className="flex cursor-pointer items-center gap-2 px-5 py-3 text-muted-foreground transition-colors hover:bg-accent/30"
          onClick={() => setCreateTaskOpen(true)}
        >
          <Plus className="h-4 w-4" />
          <span className="text-sm">Add task</span>
        </div>
      </div>

      <TaskDetailModal
        task={selectedTask}
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        projectId={projectId}
        availableAssignees={availableAssignees}
        onDelete={(taskId) => {
          deleteTask.mutate(taskId)
          setSelectedTask(null)
        }}
      />

      <CreateTaskModal
        open={createTaskOpen}
        onOpenChange={setCreateTaskOpen}
        statuses={statusOptions}
        isSubmitting={createTask.isPending}
        onCreate={(payload) => {
          createTask.mutate({
            title: payload.title,
            description: payload.description,
            status: payload.status,
            priority: payload.priority,
            dueDate: payload.dueDate,
            tags: payload.tags,
          })
        }}
      />
    </div>
  )
}
