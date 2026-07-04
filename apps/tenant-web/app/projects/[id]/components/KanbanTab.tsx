"use client"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Loader2, Plus, MoreHorizontal, MessageSquare, Flag,
  CheckCircle2, Circle, Clock, Eye, AlertCircle, Trash2, Columns3, GripVertical,
} from "lucide-react"
import { ReactNode, useMemo, useState } from "react"
import {
  useCreateTask, useDeleteTask, useProjectTasks, useUpdateTask,
  useUpdateKanbanColumns, KanbanColumn, TaskPriorityConfig,
} from "@/lib/hooks/use-tasks"
import { TaskDetailModal } from "./TaskDetailModal"
import { CreateTaskModal } from "./CreateTaskModal"
import {
  DndContext, DragEndEvent, DragStartEvent, PointerSensor,
  useDraggable, useDroppable, useSensor, useSensors, closestCenter,
} from "@dnd-kit/core"
import {
  SortableContext, useSortable, horizontalListSortingStrategy, arrayMove,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { cn } from "@/lib/utils"
import { useTranslation } from "react-i18next"
import i18n from "@/lib/i18n"

interface Props {
  projectId: string
  tasks: any[]
  tasksLoading: boolean
  availableAssignees?: { id: string; name: string }[]
  kanbanColumns: KanbanColumn[]
  taskPriorities?: TaskPriorityConfig[]
  canManageColumns?: boolean
}

// ── Color palette ─────────────────────────────────────────────────────────────

const COLOR_MAP: Record<string, string> = {
  gray:   "#6B7280",
  blue:   "#3b82f6",
  green:  "#4CAF50",
  yellow: "#D4A843",
  orange: "#f97316",
  red:    "#ef4444",
  purple: "#8B8FC7",
  pink:   "#ec4899",
}

const COLOR_OPTIONS = [
  { name: "gray",   hex: "#6B7280" },
  { name: "blue",   hex: "#3b82f6" },
  { name: "green",  hex: "#4CAF50" },
  { name: "yellow", hex: "#D4A843" },
  { name: "orange", hex: "#f97316" },
  { name: "red",    hex: "#ef4444" },
  { name: "purple", hex: "#8B8FC7" },
  { name: "pink",   hex: "#ec4899" },
]

const DEFAULT_COLUMNS: KanbanColumn[] = [
  { id: "TODO",        label: "To Do",       color: "gray",   position: 0 },
  { id: "IN_PROGRESS", label: "In Progress", color: "blue",   position: 1 },
  { id: "REVIEW",      label: "Review",      color: "yellow", position: 2 },
  { id: "COMPLETED",   label: "Done",        color: "green",  position: 3 },
]

function getColumnColor(color: string): string {
  return COLOR_MAP[color] ?? COLOR_MAP.gray
}

function getColumnIcon(columnId: string) {
  const map: Record<string, any> = {
    TODO:        Circle,
    IN_PROGRESS: Clock,
    REVIEW:      Eye,
    COMPLETED:   CheckCircle2,
    CANCELLED:   AlertCircle,
  }
  return map[columnId] ?? Circle
}

// ── Helpers ───────────────────────────────────────────────────────────────────

type UiPriority = "urgent" | "high" | "normal" | "low"

const STATIC_PRIORITY_COLOR: Record<UiPriority, string> = {
  urgent: "#ef4444",
  high:   "#f97316",
  normal: "#3b82f6",
  low:    "#6b7280",
}

function mapPriority(priority: string): UiPriority {
  const v = (priority ?? "").toUpperCase()
  if (v === "URGENT") return "urgent"
  if (v === "HIGH")   return "high"
  if (v === "LOW")    return "low"
  return "normal"
}

function resolvePriorityColor(priorityId: string, taskPriorities: TaskPriorityConfig[]): string {
  if (taskPriorities.length > 0) {
    const match = taskPriorities.find((p) => p.id.toUpperCase() === (priorityId ?? "").toUpperCase())
    if (match) return COLOR_MAP[match.color] ?? (match.color.startsWith("#") ? match.color : STATIC_PRIORITY_COLOR.low)
  }
  return STATIC_PRIORITY_COLOR[mapPriority(priorityId)]
}

function formatDueDate(d?: string | null) {
  if (!d) return ""
  try {
    return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })
  } catch {
    return d.slice(0, 10)
  }
}

function normalizeTask(t: any, columns: KanbanColumn[], availableAssignees: { id: string; name: string }[] = []) {
  const matchedColumn = columns.find((c) => c.id === t.status)
  const columnId = matchedColumn?.id ?? columns[0]?.id ?? "TODO"

  // Handle assignees: use the 'users' relation if present, otherwise fallback to 'assignedUserIds' (for optimistic updates)
  const assigneesUi = (t.users?.length)
    ? t.users.map((u: any) => ({
        id: u.user.id,
        name: `${u.user.firstName} ${u.user.lastName}`.trim(),
      }))
    : (t.assignedUserIds ?? []).map((id: string) => {
        const found = availableAssignees.find(a => a.id === id)
        return { id, name: found ? found.name : i18n.t("projects.components.kanban.unknown_user") }
      })

  return {
    ...t,
    columnId,
    priorityUi: mapPriority(t.priority),
    tagsUi: t.tags || [],
    subtasksUi: Array.isArray(t.subtasks) ? t.subtasks : [],
    dueDateUi: formatDueDate(t.dueDate),
    commentsUi: t.comments ?? [],
    assigneesUi,
  }
}

function generateColumnId(name: string, existing: string[]): string {
  const base = name.toUpperCase().replace(/\s+/g, "_").replace(/[^A-Z0-9_]/g, "").slice(0, 20) || "COL"
  let id = base
  let suffix = 1
  while (existing.includes(id)) {
    id = `${base}_${suffix}`
    suffix++
  }
  return id
}

// ── Sub-components ────────────────────────────────────────────────────────────

function KanbanCard({ task, onSelect, isDragging, isMoving, taskPriorities }: { key?: React.Key; task: any; onSelect: (t: any) => void; isDragging: boolean; isMoving: boolean; taskPriorities: TaskPriorityConfig[] }) {
  const { t } = useTranslation()
  const { attributes, listeners, setNodeRef, transform, isDragging: cardDragging } = useDraggable({
    id: task.id,
    data: { type: "task", taskId: task.id, columnId: task.columnId },
  })

  const done  = task.subtasksUi.filter((s: any) => s.completed).length
  const total = task.subtasksUi.length

  return (
    <button
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), opacity: cardDragging ? 0.45 : 1 }}
      {...listeners}
      {...attributes}
      onClick={() => { if (!isDragging) onSelect(task) }}
      aria-busy={isMoving}
      className={cn("group w-full rounded-lg border border-border bg-card p-3.5 text-left shadow-sm transition-all hover:border-primary/30 hover:shadow-md", isMoving && "opacity-60 pointer-events-none")}
      type="button"
    >
      {isMoving && (
        <div className="flex items-center gap-1 mb-2 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" /> {t("projects.components.kanban.moving")}
        </div>
      )}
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
          <Flag className="h-3 w-3" style={{ color: resolvePriorityColor(task.priority ?? "", taskPriorities) }} />
          <span className="text-[11px] text-muted-foreground">{task.dueDateUi || t("projects.components.kanban.no_due_date")}</span>
        </div>
        <div className="flex -space-x-1.5">
          {task.assigneesUi.slice(0, 2).map((a: any) => (
            <div key={a.id} className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-border bg-primary text-[8px] font-bold text-primary-foreground">
              {a.name.split(" ").map((n: string) => n[0]).join("")}
            </div>
          ))}
        </div>
      </div>
    </button>
  )
}

function DroppableColumn({ columnId, children }: { columnId: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${columnId}`,
    data: { columnId },
  })
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-1 flex-col gap-2.5 rounded-b-xl bg-muted/40 p-2.5 transition-colors",
        isOver && "ring-2 ring-primary/30 bg-accent/30",
      )}
    >
      {children}
    </div>
  )
}

// ── Sortable Column Wrapper ───────────────────────────────────────────────────

interface SortableColumnProps {
  key?: React.Key
  col: KanbanColumn
  colColor: string
  colTasks: any[]
  Icon: any
  canManageColumns?: boolean
  totalColumns: number
  taskPriorities: TaskPriorityConfig[]
  onCreateTask: (colId: string) => void
  onDeleteColumn: (col: KanbanColumn) => void
  onSelectTask: (task: any) => void
  isDraggingTask: boolean
  movingTaskId: string | null
}

function SortableColumnWrapper({
  col, colColor, colTasks, Icon, canManageColumns, totalColumns,
  taskPriorities, onCreateTask, onDeleteColumn, onSelectTask, isDraggingTask, movingTaskId,
}: SortableColumnProps) {
  const { t } = useTranslation()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: col.id,
    data: { type: "column", columnId: col.id },
  })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      className="flex w-[300px] flex-shrink-0 flex-col"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {canManageColumns && (
            <button
              type="button"
              className="cursor-grab text-muted-foreground/30 hover:text-muted-foreground active:cursor-grabbing"
              {...listeners}
              {...attributes}
            >
              <GripVertical className="h-3.5 w-3.5" />
            </button>
          )}
          <Icon className="h-4 w-4" style={{ color: colColor }} />
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">{col.label}</h3>
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-[10px] font-semibold text-muted-foreground">
            {colTasks.length}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground"
            type="button"
            onClick={() => onCreateTask(col.id)}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          {canManageColumns && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground" type="button">
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem
                  className="gap-2 text-destructive focus:text-destructive"
                  disabled={totalColumns <= 1}
                  onClick={() => onDeleteColumn(col)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("projects.components.kanban.delete_column")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <div className="h-[3px] w-full rounded-t-xl" style={{ backgroundColor: colColor }} />

      <DroppableColumn columnId={col.id}>
        {colTasks.map((task: any) => (
          <KanbanCard
            key={task.id}
            task={task}
            onSelect={onSelectTask}
            isDragging={isDraggingTask}
            isMoving={movingTaskId === task.id}
            taskPriorities={taskPriorities}
          />
        ))}
        <button
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-muted-foreground/20 py-2.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
          type="button"
          onClick={() => onCreateTask(col.id)}
        >
          <Plus className="h-3.5 w-3.5" /> {t("projects.components.kanban.add_task")}
        </button>
      </DroppableColumn>
    </div>
  )
}

// ── Add Column Dialog ─────────────────────────────────────────────────────────

function AddColumnDialog({
  open,
  onClose,
  existingColumns,
  onAdd,
  isSaving,
}: {
  open: boolean
  onClose: () => void
  existingColumns: KanbanColumn[]
  onAdd: (column: KanbanColumn) => void
  isSaving: boolean
}) {
  const { t } = useTranslation()
  const [name, setName] = useState("")
  const [color, setColor] = useState("blue")

  const handleAdd = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    const id = generateColumnId(trimmed, existingColumns.map((c) => c.id))
    const position = existingColumns.length
    onAdd({ id, label: trimmed, color, position })
    setName("")
    setColor("blue")
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("projects.components.kanban.add_column")}</DialogTitle>
          <DialogDescription>{t("projects.components.kanban.add_column_desc")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t("projects.components.kanban.column_name")} *</label>
            <Input
              placeholder={t("projects.components.kanban.column_name_placeholder")}
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 30))}
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              autoFocus
              maxLength={30}
            />
            <p className="text-[11px] text-muted-foreground">{name.length}/30</p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t("projects.components.kanban.color_label")}</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setColor(c.name)}
                  className={cn(
                    "h-7 w-7 rounded-full border-2 transition-transform hover:scale-110",
                    color === c.name ? "border-foreground scale-110" : "border-transparent",
                  )}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
            </div>
          </div>

          {/* Preview */}
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getColumnColor(color) }} />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                {name.trim() || t("projects.components.kanban.column_name_preview")}
              </span>
            </div>
            <div className="mt-2 h-[3px] w-full rounded-t-full" style={{ backgroundColor: getColumnColor(color) }} />
          </div>

          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={isSaving}>
              {t("projects.page.cancel")}
            </Button>
            <Button className="flex-1" onClick={handleAdd} disabled={!name.trim() || isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("projects.components.kanban.add_column_btn")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export function KanbanTab({ projectId, tasks, tasksLoading, availableAssignees = [], kanbanColumns, taskPriorities = [], canManageColumns }: Props) {
  const { t } = useTranslation()
  const { data: liveTasks = [] } = useProjectTasks(projectId)
  const sourceTasks = liveTasks.length > 0 ? liveTasks : tasks

  const columns: KanbanColumn[] = useMemo(() => {
    if (kanbanColumns.length > 0) {
      return [...kanbanColumns].sort((a, b) => a.position - b.position)
    }
    return [
      { id: "TODO", label: t("projects.components.kanban.default_todo"), color: "gray", position: 0 },
      { id: "IN_PROGRESS", label: t("projects.components.kanban.default_in_progress"), color: "blue", position: 1 },
      { id: "REVIEW", label: t("projects.components.kanban.default_review"), color: "yellow", position: 2 },
      { id: "COMPLETED", label: t("projects.components.kanban.default_done"), color: "green", position: 3 },
    ]
  }, [kanbanColumns, t])

  const normalizedTasks = useMemo(() => sourceTasks.map((t) => normalizeTask(t, columns)), [sourceTasks, columns])

  const [selectedTask, setSelectedTask] = useState<any | null>(null)
  const [activeDragId, setActiveDragId] = useState<string | null>(null)
  const [movingTaskId, setMovingTaskId] = useState<string | null>(null)
  const [createTaskOpen, setCreateTaskOpen] = useState(false)
  const [createTaskColumnId, setCreateTaskColumnId] = useState<string>(columns[0]?.id ?? "TODO")
  const [addColumnOpen, setAddColumnOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<KanbanColumn | null>(null)

  const deleteTask = useDeleteTask(projectId)
  const createTask = useCreateTask(projectId)
  const updateTask = useUpdateTask(projectId)
  const updateColumns = useUpdateKanbanColumns(projectId)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  const handleDragStart = (event: DragStartEvent) => setActiveDragId(String(event.active.id))

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null)
    const { active, over } = event
    if (!over) return

    if (active.data.current?.type === "column") {
      // Column reorder
      if (active.id === over.id) return
      const oldIdx = columns.findIndex((c) => c.id === active.id)
      const newIdx = columns.findIndex((c) => c.id === over.id)
      if (oldIdx === -1 || newIdx === -1) return
      updateColumns.mutate(arrayMove(columns, oldIdx, newIdx).map((c, i) => ({ ...c, position: i })))
    } else {
      // Task move to different column
      const overColumnId = over.data.current?.columnId as string | undefined
      if (!overColumnId) return
      const taskId = String(active.id)
      const draggedTask = normalizedTasks.find((t: any) => t.id === taskId)
      if (!draggedTask || draggedTask.columnId === overColumnId) return
      setMovingTaskId(taskId)
      updateTask.mutate({ taskId, data: { status: overColumnId } }, {
        onSettled: () => setMovingTaskId(null),
      })
    }
  }

  const handleAddColumn = (newColumn: KanbanColumn) => {
    const updated = [...columns, newColumn].map((c, i) => ({ ...c, position: i }))
    updateColumns.mutate(updated, { onSuccess: () => setAddColumnOpen(false) })
  }

  const handleDeleteColumn = (column: KanbanColumn) => {
    const tasksInColumn = normalizedTasks.filter((t: any) => t.columnId === column.id)
    if (tasksInColumn.length > 0) {
      setDeleteTarget(column)
      return
    }
    const updated = columns.filter((c) => c.id !== column.id).map((c, i) => ({ ...c, position: i }))
    updateColumns.mutate(updated)
  }

  const statusOptions = useMemo(
    () => columns.map((c) => ({ id: c.id, label: c.label, color: getColumnColor(c.color) })),
    [columns],
  )

  const availableStatuses = useMemo(
    () => columns.map((c) => ({ id: c.id, label: c.label.toUpperCase() })),
    [columns],
  )

  const priorityOptions = useMemo(
    () =>
      taskPriorities.length > 0
        ? taskPriorities
            .slice()
            .sort((a, b) => a.position - b.position)
            .map((p) => ({ id: p.id, label: p.label, color: COLOR_MAP[p.color] ?? p.color }))
        : undefined,
    [taskPriorities],
  )

  if (tasksLoading) {
    return (
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 4 }).map((_, col) => (
          <div key={col} className="w-72 shrink-0 space-y-3 rounded-lg border border-border bg-muted/30 p-3">
            <Skeleton className="h-5 w-24" />
            {Array.from({ length: 3 }).map((_, c) => (
              <Skeleton key={c} className="h-20 w-full rounded-md" />
            ))}
          </div>
        ))}
      </div>
    )
  }

  const currentSelectedTask = useMemo(() => {
    if (!selectedTask) return null
    return sourceTasks.find((t) => t.id === selectedTask.id) ?? selectedTask
  }, [selectedTask, sourceTasks])

  return (
    <div className="space-y-4">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <SortableContext items={columns.map((c) => c.id)} strategy={horizontalListSortingStrategy}>
          <div className="flex flex-col gap-6 overflow-x-auto pb-4 md:flex-row md:gap-4 scrollbar-thin">
            {columns.map((col) => (
              <SortableColumnWrapper
                key={col.id}
                col={col}
                colColor={getColumnColor(col.color)}
                colTasks={normalizedTasks.filter((t: any) => t.columnId === col.id)}
                Icon={getColumnIcon(col.id)}
                canManageColumns={canManageColumns}
                totalColumns={columns.length}
                taskPriorities={taskPriorities}
                onCreateTask={(colId) => { setCreateTaskColumnId(colId); setCreateTaskOpen(true) }}
                onDeleteColumn={handleDeleteColumn}
                onSelectTask={setSelectedTask}
                isDraggingTask={!!activeDragId}
                movingTaskId={movingTaskId}
              />
            ))}

            {/* Add Column button */}
            {canManageColumns && (
              <div className="flex w-full flex-col md:w-[240px] md:flex-shrink-0">
                <div className="hidden mb-3 h-5 md:block" />
                <div className="hidden h-[3px] w-full rounded-t-xl bg-transparent md:block" />
                <button
                  type="button"
                  onClick={() => setAddColumnOpen(true)}
                  className="flex flex-1 min-h-[120px] flex-col items-center justify-center gap-2 rounded-b-xl border border-dashed border-muted-foreground/25 bg-surface-sunken text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent/20 hover:text-primary p-6 md:p-0"
                >
                  <Columns3 className="h-5 w-5" />
                  <span className="text-xs font-medium">{t("projects.components.kanban.add_column")}</span>
                </button>
              </div>
            )}
          </div>
        </SortableContext>
      </DndContext>

      <TaskDetailModal
        task={currentSelectedTask}
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        projectId={projectId}
        availableAssignees={availableAssignees}
        availableStatuses={availableStatuses}
        taskPriorities={taskPriorities}
        onDelete={(taskId) => {
          deleteTask.mutate(taskId)
          setSelectedTask(null)
        }}
      />

      <CreateTaskModal
        open={createTaskOpen}
        onOpenChange={setCreateTaskOpen}
        initialStatus={createTaskColumnId}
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

      <AddColumnDialog
        open={addColumnOpen}
        onClose={() => setAddColumnOpen(false)}
        existingColumns={columns}
        onAdd={handleAddColumn}
        isSaving={updateColumns.isPending}
      />

      {/* Delete blocked dialog — column has tasks */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Cannot Delete Column</DialogTitle>
            <DialogDescription>
              <strong>{deleteTarget?.label}</strong> still has{" "}
              {normalizedTasks.filter((t: any) => t.columnId === deleteTarget?.id).length} task(s).
              Move or delete all tasks in this column before removing it.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Got it</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
