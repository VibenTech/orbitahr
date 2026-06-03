"use client"

import { type ReactElement, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { TableSkeleton } from "@/components/ui/skeletons"
import {
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  AlertCircle,
  Flag,
  MessageSquare,
  Plus,
  Trash2,
  FolderInput,
} from "lucide-react"
import { KanbanColumn, TaskPriorityConfig, useCreateTask, useDeleteTask, useProjectTasks, taskKeys, useBulkMoveTasks } from "@/lib/hooks/use-tasks"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
import { TaskDetailModal } from "./TaskDetailModal"
import { CreateTaskModal } from "./CreateTaskModal"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"
import i18n from "@/lib/i18n"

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

interface ListViewTabProps {
  projectId: string
  tasks: ApiTask[]
  tasksLoading: boolean
  availableAssignees?: { id: string; name: string }[]
  kanbanColumns?: KanbanColumn[]
  taskPriorities?: TaskPriorityConfig[]
}

type UiStatus = "todo" | "in-progress" | "review" | "done" | "closed"
type UiPriority = "urgent" | "high" | "normal" | "low"

const COLOR_MAP: Record<string, string> = {
  gray: "#6B7280", blue: "#3b82f6", green: "#4CAF50", yellow: "#D4A843",
  orange: "#f97316", red: "#ef4444", purple: "#8B8FC7", pink: "#ec4899",
}

const statusIcon: Record<UiStatus, ReactElement> = {
  todo:          <Circle      className="h-4 w-4" style={{ color: "#8B8FC7" }} />,
  "in-progress": <Clock       className="h-4 w-4" style={{ color: "#4EADD5" }} />,
  review:        <Eye         className="h-4 w-4" style={{ color: "#D4A843" }} />,
  done:          <CheckCircle2 className="h-4 w-4" style={{ color: "#4CAF50" }} />,
  closed:        <AlertCircle  className="h-4 w-4" style={{ color: "#6B7280" }} />,
}

const DEFAULT_PRIORITY_COLORS: Record<UiPriority, string> = {
  urgent: "#ef4444",
  high:   "#f97316",
  normal: "#3b82f6",
  low:    "#6b7280",
}

const STATUS_BG: Record<UiStatus, string> = {
  todo:          "rgba(139,143,199,0.15)",
  "in-progress": "rgba(78,173,213,0.15)",
  review:        "rgba(212,168,67,0.15)",
  done:          "rgba(76,175,80,0.15)",
  closed:        "rgba(107,114,128,0.15)",
}
const STATUS_FG: Record<UiStatus, string> = {
  todo: "#8B8FC7", "in-progress": "#4EADD5", review: "#D4A843", done: "#4CAF50", closed: "#6B7280",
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

function formatDueDate(d?: string | null) {
  if (!d) return ""
  try {
    return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })
  } catch {
    return d.slice(0, 10)
  }
}

function resolvePriorityColor(priorityId: string, taskPriorities: TaskPriorityConfig[]): string {
  if (taskPriorities.length > 0) {
    const match = taskPriorities.find((p) => p.id.toUpperCase() === priorityId.toUpperCase())
    if (match) return COLOR_MAP[match.color] ?? (match.color.startsWith("#") ? match.color : DEFAULT_PRIORITY_COLORS.low)
  }
  return DEFAULT_PRIORITY_COLORS[mapPriority(priorityId)]
}

export function ListViewTab({ projectId, tasks, tasksLoading, availableAssignees = [], kanbanColumns = [], taskPriorities = [] }: ListViewTabProps) {
  const { t } = useTranslation()
  const statusLabel: Record<UiStatus, string> = useMemo(
    () => ({
      todo: t("projects.components.list.status_todo"),
      "in-progress": t("projects.components.list.status_in_progress"),
      review: t("projects.components.list.status_review"),
      done: t("projects.components.list.status_done"),
      closed: t("projects.components.list.status_closed"),
    }),
    [t],
  )
  const { data: liveTasks = [] } = useProjectTasks(projectId)
  const sourceTasks = liveTasks.length > 0 ? liveTasks : tasks
  const deleteTask = useDeleteTask(projectId)
  const createTask = useCreateTask(projectId)
  const bulkMove = useBulkMoveTasks(projectId)
  const queryClient = useQueryClient()
  
  const [selectedTask, setSelectedTask] = useState<any | null>(null)
  const [createTaskOpen, setCreateTaskOpen] = useState(false)
  const [selectedTasks, setSelectedTasks] = useState<string[]>([])

  const { data: allProjectsRes } = useQuery({
    queryKey: ["projects-for-move"],
    queryFn: () => apiClient.getProjects({ limit: 100 }),
  })
  const otherProjects = (allProjectsRes?.data as any[] ?? []).filter(p => p.id !== projectId)

  const handleBulkDelete = async () => {
    if (!confirm(t("projects.components.list.delete_confirm", { count: selectedTasks.length }))) return
    await Promise.all(selectedTasks.map(id => apiClient.deleteTask(id)))
    queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
    setSelectedTasks([])
    toast.success(t("projects.components.list.toast_deleted"))
  }

  const handleBulkMove = (targetProjectId: string) => {
    bulkMove.mutate({ ids: selectedTasks, targetProjectId }, {
      onSuccess: () => setSelectedTasks([])
    })
  }

  const toggleTaskSelection = (taskId: string) => {
    setSelectedTasks((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId],
    )
  }

  const normalizedTasks = useMemo(
    () =>
      sourceTasks.map((task: any) => {
        const assigneesUi = (task.users?.length)
          ? task.users.map((u: any) => ({
              id: u.user.id,
              name: `${u.user.firstName} ${u.user.lastName}`.trim(),
            }))
          : (task.assignedUserIds ?? []).map((id: string) => {
              const found = availableAssignees.find(a => a.id === id)
              return { id, name: found ? found.name : t("projects.components.list.unknown_user") }
            })

        return {
          ...task,
          statusUi: mapStatus(task.status),
          priorityUi: mapPriority(task.priority),
          commentsUi: task.comments ?? [],
          subtasksUi: Array.isArray(task.subtasks) ? task.subtasks : [],
          dueDateUi: formatDueDate(task.dueDate),
          assigneesUi,
        }
      }),
    [sourceTasks, availableAssignees, t],
  )

  const statusOptions = kanbanColumns.length > 0
    ? kanbanColumns
        .slice().sort((a, b) => a.position - b.position)
        .map((c) => ({ id: c.id, label: c.label, color: COLOR_MAP[c.color] ?? c.color }))
    : [
        { id: "TODO",        label: t("projects.components.list.status_todo"),       color: "#8B8FC7" },
        { id: "IN_PROGRESS", label: t("projects.components.list.status_in_progress"), color: "#4EADD5" },
        { id: "REVIEW",      label: t("projects.components.list.status_review"),    color: "#D4A843" },
        { id: "COMPLETED",   label: t("projects.components.list.status_done"),         color: "#4CAF50" },
      ]

  const priorityOptions = taskPriorities.length > 0
    ? taskPriorities
        .slice().sort((a, b) => a.position - b.position)
        .map((p) => ({ id: p.id, label: p.label, color: COLOR_MAP[p.color] ?? p.color }))
    : undefined

  if (tasksLoading) {
    return (
      <div className="rounded-xl border border-border bg-card shadow-sm">
        <TableSkeleton rows={6} cols={5} />
      </div>
    )
  }

  const currentSelectedTask = useMemo(() => {
    if (!selectedTask) return null
    return sourceTasks.find((t) => t.id === selectedTask.id) ?? selectedTask
  }, [selectedTask, sourceTasks])

  return (
    <div className="space-y-4">
      {selectedTasks.length > 0 && (
        <div className="flex items-center gap-2 p-2 bg-muted rounded-md sticky top-0 z-10 shadow-sm border border-border">
          <span className="text-xs font-bold px-2">{t("projects.components.list.selected", { count: selectedTasks.length })}</span>
          <Separator orientation="vertical" className="h-6" />
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="ghost" className="h-8 gap-1.5">
                <FolderInput className="h-3.5 w-3.5" /> {t("projects.components.list.move_to_project")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {otherProjects.length === 0 ? (
                <p className="p-2 text-xs text-muted-foreground">{t("projects.components.list.no_other_projects")}</p>
              ) : (
                otherProjects.map(p => (
                  <DropdownMenuItem key={p.id} onClick={() => handleBulkMove(p.id)}>
                    {p.name}
                  </DropdownMenuItem>
                ))
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button size="sm" variant="ghost" className="h-8 gap-1.5 text-destructive hover:text-destructive" onClick={handleBulkDelete}>
            <Trash2 className="h-3.5 w-3.5" /> {t("projects.components.list.delete")}
          </Button>
          
          <div className="ml-auto">
            <Button size="sm" variant="outline" className="h-8" onClick={() => setSelectedTasks([])}>{t("projects.components.list.clear")}</Button>
          </div>
        </div>
      )}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="grid grid-cols-[24px_1fr_100px_100px_120px_80px] gap-4 border-b border-border bg-muted/40 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span />
          <span>{t("projects.components.list.col_task")}</span>
          <span>{t("projects.components.list.col_status")}</span>
          <span>{t("projects.components.list.col_priority")}</span>
          <span>{t("projects.components.list.col_assignee")}</span>
          <span>{t("projects.components.list.col_due")}</span>
        </div>

        {normalizedTasks.map((task: any) => {
          const done = task.subtasksUi.filter((s: any) => s.completed).length
          const total = task.subtasksUi.length
          const isChecked = selectedTasks.includes(task.id)
          return (
            <div
              key={task.id}
              className="grid w-full grid-cols-[24px_1fr_100px_100px_120px_80px] gap-4 border-b border-border px-5 py-3.5 text-left transition-colors last:border-b-0 hover:bg-muted/50 items-center"
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleTaskSelection(task.id)}
                onClick={(e) => e.stopPropagation()}
                className="h-4 w-4 cursor-pointer"
              />
              <div className="flex min-w-0 items-center gap-3 cursor-pointer" onClick={() => setSelectedTask(task)}>
                {statusIcon[task.statusUi as UiStatus]}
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
                <span
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium"
                  style={{ backgroundColor: STATUS_BG[task.statusUi as UiStatus], color: STATUS_FG[task.statusUi as UiStatus] }}
                >
                  {statusLabel[task.statusUi as UiStatus]}
                </span>
              </div>

              <div className="flex items-center">
                <Flag className="h-3.5 w-3.5" style={{ color: resolvePriorityColor(task.priority ?? "", taskPriorities) }} />
                <span className="ml-1.5 text-xs capitalize text-foreground">{task.priorityUi}</span>
              </div>

              <div className="flex items-center -space-x-1.5">
                {task.assigneesUi.slice(0, 3).map((a: any) => (
                  <div key={a.id} className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-border bg-primary text-[9px] font-bold text-primary-foreground">
                    {a.name.split(" ").map((n: string) => n[0]).join("")}
                  </div>
                ))}
              </div>

              <div className="flex items-center text-xs text-muted-foreground">{task.dueDateUi || t("projects.components.list.no_due")}</div>
            </div>
          )
        })}

        <div
          className="flex cursor-pointer items-center gap-2 px-5 py-3 text-muted-foreground transition-colors hover:bg-muted/50"
          onClick={() => setCreateTaskOpen(true)}
        >
          <Plus className="h-4 w-4" />
          <span className="text-sm">{t("projects.components.list.add_task")}</span>
        </div>
      </div>

      <TaskDetailModal
        task={currentSelectedTask}
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        projectId={projectId}
        availableAssignees={availableAssignees}
        availableStatuses={statusOptions.map((s) => ({ id: s.id, label: s.label }))}
        taskPriorities={taskPriorities}
        onDelete={(taskId) => {
          deleteTask.mutate(taskId)
          setSelectedTask(null)
        }}
      />

      <CreateTaskModal
        open={createTaskOpen}
        onOpenChange={setCreateTaskOpen}
        statuses={statusOptions}
        priorityOptions={priorityOptions}
        availableAssignees={availableAssignees}
        isSubmitting={createTask.isPending}
        onCreate={async (payload) => {
          await createTask.mutateAsync({
            title: payload.title,
            description: payload.description,
            status: payload.status,
            priority: payload.priority,
            dueDate: payload.dueDate,
            tags: payload.tags,
            assignedUserIds: payload.assignedUserIds,
          })
        }}
      />
    </div>
  )
}
