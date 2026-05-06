"use client"

import { Button } from "@/components/ui/button"
import { Loader2, Plus, MoreHorizontal, MessageSquare, Flag, CheckCircle2, Circle, Clock, Eye, AlertCircle } from "lucide-react"
import { ReactNode, useMemo, useState } from "react"
import { useCreateTask, useDeleteTask, useProjectTasks, useUpdateTask } from "@/lib/hooks/use-tasks"
import { TaskDetailModal } from "./TaskDetailModal"
import { CreateTaskModal } from "./CreateTaskModal"
import { DndContext, DragEndEvent, DragStartEvent, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core"
import { CSS } from "@dnd-kit/utilities"
import { cn } from "@/lib/utils"

interface Props {
  projectId: string
  tasks: any[]
  tasksLoading: boolean
  availableAssignees?: { id: string; name: string }[]
}

type UiStatus = "todo" | "in-progress" | "review" | "done" | "closed"
type UiPriority = "urgent" | "high" | "normal" | "low"

const statusLabel: Record<UiStatus, string> = {
  todo: "To Do",
  "in-progress": "In Progress",
  review: "In Review",
  done: "Done",
  closed: "Closed",
}

const statusColumnColor: Record<UiStatus, { dot: string; bar: string }> = {
  todo: { dot: "bg-status-todo", bar: "bg-status-todo" },
  "in-progress": { dot: "bg-status-in-progress", bar: "bg-status-in-progress" },
  review: { dot: "bg-status-review", bar: "bg-status-review" },
  done: { dot: "bg-status-done", bar: "bg-status-done" },
  closed: { dot: "bg-status-closed", bar: "bg-status-closed" },
}

const statusIcon = {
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

const kanbanColumns: UiStatus[] = ["todo", "in-progress", "review", "done"]

const uiStatusToApi: Record<UiStatus, string> = {
  todo: "TODO",
  "in-progress": "IN_PROGRESS",
  review: "REVIEW",
  done: "COMPLETED",
  closed: "CANCELLED",
}

function parseTaskMeta(description?: string | null) {
  const raw = description ?? ""
  const marker = "---task-meta---"
  const markerIndex = raw.indexOf(marker)
  if (markerIndex === -1) return { tags: [] as string[], subtasks: [] as any[] }
  try {
    const metaRaw = raw.slice(markerIndex + marker.length).trim()
    const parsed = JSON.parse(metaRaw)
    return {
      tags: Array.isArray(parsed.tags) ? parsed.tags.map((t: unknown) => String(t).trim()).filter(Boolean) : [],
      subtasks: Array.isArray(parsed.subtasks) ? parsed.subtasks : [],
    }
  } catch {
    return { tags: [] as string[], subtasks: [] as any[] }
  }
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

function normalizeTask(t: any) {
  const parsed = parseTaskMeta(t.description)
  return {
    ...t,
    statusUi: mapStatus(t.status),
    priorityUi: mapPriority(t.priority),
    tagsUi: t.tags?.length ? t.tags : parsed.tags,
    subtasksUi: parsed.subtasks,
    dueDateUi: formatDueDate(t.dueDate),
    commentsUi: t.comments ?? [],
    assigneesUi: (t.users ?? []).map((u: any) => ({
      id: u.user.id,
      name: `${u.user.firstName} ${u.user.lastName}`.trim(),
    })),
  }
}

function KanbanCard({ task, onSelect, isDragging }: { task: any; onSelect: (t: any) => void; isDragging: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging: cardDragging } = useDraggable({
    id: task.id,
    data: { taskId: task.id, statusUi: task.statusUi as UiStatus },
  })

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: cardDragging ? 0.45 : 1,
  }
  const done = task.subtasksUi.filter((s: any) => s.completed).length
  const total = task.subtasksUi.length

  return (
    <button
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => {
        if (isDragging) return
        onSelect(task)
      }}
      className="group w-full rounded-lg border border-border bg-surface-raised p-3.5 text-left shadow-sm transition-all hover:border-primary/30 hover:shadow-md"
      type="button"
    >
      {task.tagsUi.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {task.tagsUi.slice(0, 3).map((tag: string) => (
            <span key={tag} className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground">
              {tag}
            </span>
          ))}
        </div>
      )}

      <h4 className="text-sm font-medium leading-snug text-foreground">{task.title}</h4>

      <div className="mt-2.5 flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground">{String(task.id).slice(0, 8)}</span>
        <div className="flex items-center gap-2">
          {task.commentsUi.length > 0 && (
            <span className="flex items-center gap-0.5 text-[11px] text-muted-foreground">
              <MessageSquare className="h-3 w-3" /> {task.commentsUi.length}
            </span>
          )}
          {total > 0 && <span className="text-[11px] text-muted-foreground">{done}/{total}</span>}
        </div>
      </div>

      {total > 0 && (
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-status-done transition-all" style={{ width: `${(done / total) * 100}%` }} />
        </div>
      )}

      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Flag className={`h-3 w-3 ${priorityColor[task.priorityUi]}`} />
          <span className="text-[11px] text-muted-foreground">{task.dueDateUi || "No due date"}</span>
        </div>
        <div className="flex -space-x-1.5">
          {task.assigneesUi.slice(0, 2).map((a: any) => (
            <div key={a.id} className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-surface-raised bg-primary text-[8px] font-bold text-primary-foreground">
              {a.name.split(" ").map((n: string) => n[0]).join("")}
            </div>
          ))}
        </div>
      </div>
    </button>
  )
}

function DroppableColumn({
  status,
  children,
}: {
  status: UiStatus
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${status}`,
    data: { statusUi: status },
  })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-1 flex-col gap-2.5 rounded-b-xl bg-surface-sunken p-2.5 transition-colors",
        isOver && "ring-2 ring-primary/30 bg-accent/30",
      )}
    >
      {children}
    </div>
  )
}

export function KanbanTab({ projectId, tasks, tasksLoading, availableAssignees = [] }: Props) {
  const { data: liveTasks = [] } = useProjectTasks(projectId)
  const sourceTasks = liveTasks.length > 0 ? liveTasks : tasks
  const normalizedTasks = useMemo(() => sourceTasks.map(normalizeTask), [sourceTasks])
  const [selectedTask, setSelectedTask] = useState<any | null>(null)
  const [activeDragId, setActiveDragId] = useState<string | null>(null)
  const [createTaskOpen, setCreateTaskOpen] = useState(false)
  const [createTaskStatus, setCreateTaskStatus] = useState<UiStatus>("todo")
  const deleteTask = useDeleteTask(projectId)
  const createTask = useCreateTask(projectId)
  const updateTask = useUpdateTask(projectId)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id))
  }

  const statusOptions = [
    { id: "todo", label: "To Do", color: "#8B8FC7" },
    { id: "in-progress", label: "In Progress", color: "#4EADD5" },
    { id: "review", label: "In Review", color: "#D4A843" },
    { id: "done", label: "Done", color: "#4CAF50" },
  ]

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null)
    if (!event.over) return

    const overStatus = event.over.data.current?.statusUi as UiStatus | undefined
    const taskId = String(event.active.id)
    if (!overStatus) return

    const draggedTask = normalizedTasks.find((t: any) => t.id === taskId)
    if (!draggedTask) return
    if (draggedTask.statusUi === overStatus) return

    updateTask.mutate({
      taskId,
      data: { status: uiStatusToApi[overStatus] },
    })
  }

  if (tasksLoading) {
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading tasks...
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="flex gap-4 overflow-x-auto pb-4">
          {kanbanColumns.map((status) => {
            const col = statusColumnColor[status]
            const columnTasks = normalizedTasks.filter((t: any) => t.statusUi === status)
            return (
              <div key={status} className="flex w-[300px] flex-shrink-0 flex-col">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`h-2.5 w-2.5 rounded-full ${col.dot}`} />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">{statusLabel[status]}</h3>
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-[10px] font-semibold text-muted-foreground">
                      {columnTasks.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground"
                      type="button"
                      onClick={() => {
                        setCreateTaskStatus(status)
                        setCreateTaskOpen(true)
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground" type="button">
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className={`h-[3px] w-full rounded-t-xl ${col.bar}`} />

                <DroppableColumn status={status}>
                  {columnTasks.map((task: any) => (
                    <KanbanCard key={task.id} task={task} onSelect={setSelectedTask} isDragging={!!activeDragId} />
                  ))}
                  <button
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-muted-foreground/20 py-2.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
                    type="button"
                    onClick={() => {
                      setCreateTaskStatus(status)
                      setCreateTaskOpen(true)
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add task
                  </button>
                </DroppableColumn>
              </div>
            )
          })}
        </div>
      </DndContext>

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
        initialStatus={createTaskStatus}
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
