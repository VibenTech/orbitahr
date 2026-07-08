"use client"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Loader2, MessageSquare, Plus, Columns3, GripVertical, ChevronLeft, ChevronRight, Trash2 } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ReactNode, useMemo, useState } from "react"
import {
  useCreateTask,
  useDeleteTask,
  useProjectTasks,
  useUpdateTask,
  useUpdateKanbanColumns,
  KanbanColumn,
  TaskPriorityConfig,
} from "@/lib/hooks/use-tasks"
import { TaskDetailModal } from "./TaskDetailModal"
import { CreateTaskModal } from "./CreateTaskModal"
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core"
import {
  SortableContext,
  useSortable,
  horizontalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { cn } from "@/lib/utils"
import { useTranslation } from "react-i18next"
import i18n from "@/lib/i18n"

// ── Types ──────────────────────────────────────────────────────────────────────

interface Props {
  projectId: string
  tasks: any[]
  tasksLoading: boolean
  availableAssignees?: { id: string; name: string }[]
  kanbanColumns: KanbanColumn[]
  taskPriorities?: TaskPriorityConfig[]
  canManageColumns?: boolean
}

// ── Colour helpers ─────────────────────────────────────────────────────────────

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

function getColumnColor(color: string): string {
  return COLOR_MAP[color] ?? COLOR_MAP.gray
}

// ── Priority pills (Phase 6) ───────────────────────────────────────────────────

const PRIORITY_PILL: Record<string, { fg: string; bg: string; bd: string; label: string }> = {
  URGENT: { fg: "#B91C1C", bg: "#FEF2F2", bd: "#FECACA", label: "Urgent" },
  HIGH:   { fg: "#B45309", bg: "#FFFBEB", bd: "#FDE68A", label: "High" },
  MEDIUM: { fg: "#1D4ED8", bg: "#EFF6FF", bd: "#BFDBFE", label: "Medium" },
  NORMAL: { fg: "#1D4ED8", bg: "#EFF6FF", bd: "#BFDBFE", label: "Normal" },
  LOW:    { fg: "#475569", bg: "#F1F5F9", bd: "#E2E8F0", label: "Low" },
}

function getPriorityPill(priority: string, taskPriorities: TaskPriorityConfig[]) {
  const key = (priority ?? "").toUpperCase()
  // custom priority config
  if (taskPriorities.length > 0) {
    const match = taskPriorities.find((p) => p.id.toUpperCase() === key)
    if (match) {
      const hexColor = COLOR_MAP[match.color] ?? (match.color.startsWith("#") ? match.color : "#6B7280")
      return { fg: hexColor, bg: `${hexColor}18`, bd: `${hexColor}40`, label: match.label }
    }
  }
  return PRIORITY_PILL[key] ?? PRIORITY_PILL.NORMAL
}

// ── Avatar helpers ─────────────────────────────────────────────────────────────

const AVATAR_PALETTE = [
  { bg: "#DBEAFE", fg: "#1D4ED8" },
  { bg: "#ECFDF5", fg: "#047857" },
  { bg: "#FEF3C7", fg: "#B45309" },
  { bg: "#F3E8FF", fg: "#7C3AED" },
  { bg: "#FDF2F8", fg: "#BE185D" },
]

function avatarColor(seed: string) {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length]
}

// ── Task normalization ─────────────────────────────────────────────────────────

function formatDueDate(d?: string | null) {
  if (!d) return ""
  try { return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" }) }
  catch { return d.slice(0, 10) }
}

function normalizeTask(t: any, columns: KanbanColumn[], availableAssignees: { id: string; name: string }[] = []) {
  const matchedColumn = columns.find((c) => c.id === t.status)
  const columnId = matchedColumn?.id ?? columns[0]?.id ?? "TODO"
  const assigneesUi = t.users?.length
    ? t.users.map((u: any) => ({ id: u.user.id, name: `${u.user.firstName} ${u.user.lastName}`.trim() }))
    : (t.assignedUserIds ?? []).map((id: string) => {
        const found = availableAssignees.find((a) => a.id === id)
        return { id, name: found ? found.name : i18n.t("projects.components.kanban.unknown_user") }
      })
  return {
    ...t,
    columnId,
    tagsUi: t.tags || [],
    subtasksUi: Array.isArray(t.subtasks) ? t.subtasks : [],
    dueDateUi: formatDueDate(t.dueDate),
    commentsUi: t.comments ?? [],
    assigneesUi,
  }
}

function generateColumnId(name: string, existing: string[]): string {
  const base = name.toUpperCase().replace(/\s+/g, "_").replace(/[^A-Z0-9_]/g, "").slice(0, 20) || "COL"
  let id = base; let suffix = 1
  while (existing.includes(id)) { id = `${base}_${suffix}`; suffix++ }
  return id
}

// ── Phase 6 Kanban Card ────────────────────────────────────────────────────────

function KanbanCard({
  task,
  onSelect,
  isDraggingGlobal,
  isMoving,
  taskPriorities,
}: {
  task: any
  onSelect: (t: any) => void
  isDraggingGlobal: boolean
  isMoving: boolean
  taskPriorities: TaskPriorityConfig[]
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { type: "task", taskId: task.id, columnId: task.columnId },
  })

  const pill = getPriorityPill(task.priority ?? "", taskPriorities)
  const subtaskDone  = task.subtasksUi.filter((s: any) => s.completed).length
  const subtaskTotal = task.subtasksUi.length
  const pct = subtaskTotal > 0 ? Math.round((subtaskDone / subtaskTotal) * 100) : 0

  // First assignee
  const firstAssignee = task.assigneesUi[0] ?? null
  const av = firstAssignee ? avatarColor(firstAssignee.id) : null
  const ini = firstAssignee
    ? firstAssignee.name.split(" ").map((n: string) => n[0] || "").join("").slice(0, 2).toUpperCase()
    : ""

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), opacity: isDragging ? 0.45 : 1 }}
      {...listeners}
      {...attributes}
      onClick={() => { if (!isDraggingGlobal) onSelect(task) }}
      className={cn(
        "bg-white dark:bg-card border border-[#E2E8F0] dark:border-border rounded-[10px] p-[12px_13px] flex flex-col gap-[9px] cursor-grab shadow-[0_1px_2px_rgba(15,23,42,.04)] hover:border-[#CBD5E1] hover:shadow-[0_2px_4px_rgba(15,23,42,.06),0_8px_24px_rgba(15,23,42,.08)] transition-all select-none",
        isMoving && "opacity-60 pointer-events-none",
      )}
    >
      {isMoving && (
        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" /> Moving…
        </div>
      )}

      {/* Priority pill + tags */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span
          className="text-[10.5px] font-semibold px-[7px] py-[1px] rounded-full border"
          style={{ color: pill.fg, background: pill.bg, borderColor: pill.bd }}
        >
          {pill.label}
        </span>
        {task.tagsUi.slice(0, 2).map((tag: string) => (
          <span key={tag} className="text-[10.5px] font-medium text-slate-600 dark:text-muted-foreground bg-[#F1F5F9] dark:bg-muted px-[7px] py-[1px] rounded-full">
            {tag}
          </span>
        ))}
      </div>

      {/* Title */}
      <div className="text-[13.5px] font-semibold text-[#0F172A] dark:text-foreground leading-[1.35]">
        {task.title}
      </div>

      {/* Subtask progress bar */}
      {subtaskTotal > 0 && (
        <div className="flex items-center gap-[7px]">
          <div className="flex-1 h-[4px] rounded-full bg-[#F1F5F9] dark:bg-muted">
            <div className="h-full rounded-full bg-[#2563EB] transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-[11px] text-[#94A3B8] tabular-nums">{subtaskDone}/{subtaskTotal}</span>
        </div>
      )}

      {/* Footer: avatar + due date + comments */}
      <div className="flex items-center gap-2">
        {av && firstAssignee ? (
          <div
            className="w-[22px] h-[22px] rounded-full flex items-center justify-center text-[9.5px] font-bold flex-none"
            style={{ background: av.bg, color: av.fg }}
            title={firstAssignee.name}
          >
            {ini}
          </div>
        ) : (
          <div className="w-[22px] h-[22px] rounded-full bg-[#F1F5F9] dark:bg-muted flex-none" />
        )}
        <span className="text-[11.5px] text-[#64748B] dark:text-muted-foreground">
          {task.dueDateUi || ""}
        </span>
        <span className="flex-1" />
        {task.commentsUi.length > 0 && (
          <span className="flex items-center gap-[3px] text-[11px] text-[#94A3B8]">
            <MessageSquare className="w-[11px] h-[11px]" />
            {task.commentsUi.length}
          </span>
        )}
      </div>
    </div>
  )
}

// ── Droppable column body ──────────────────────────────────────────────────────

function DroppableColumnBody({ columnId, children }: { columnId: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${columnId}`,
    data: { columnId },
  })
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex-1 overflow-y-auto flex flex-col gap-2 pb-2 transition-colors rounded-b-[10px] min-h-[80px]",
        isOver && "bg-blue-50/40 dark:bg-blue-950/10 ring-2 ring-inset ring-blue-200 dark:ring-blue-800",
      )}
    >
      {children}
    </div>
  )
}

// ── Phase 6 Column ─────────────────────────────────────────────────────────────

interface ColumnProps {
  col: KanbanColumn
  colColor: string
  colTasks: any[]
  canManageColumns?: boolean
  totalColumns: number
  taskPriorities: TaskPriorityConfig[]
  onCreateTask: (colId: string) => void
  onDeleteColumn: (col: KanbanColumn) => void
  onSelectTask: (task: any) => void
  isDraggingTask: boolean
  movingTaskId: string | null
  collapsed: boolean
  onToggleCollapse: () => void
}

function SortableColumn({
  col, colColor, colTasks, canManageColumns, totalColumns,
  taskPriorities, onCreateTask, onDeleteColumn, onSelectTask,
  isDraggingTask, movingTaskId, collapsed, onToggleCollapse,
}: ColumnProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: col.id,
    data: { type: "column", columnId: col.id },
  })

  // ── Collapsed state ──
  if (collapsed) {
    return (
      <div
        ref={setNodeRef}
        style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
        className="w-[44px] flex-none bg-[#F1F5F9] dark:bg-muted rounded-xl flex flex-col items-center py-3 cursor-pointer gap-2.5 hover:bg-slate-200 dark:hover:bg-muted/70 transition-colors"
        onClick={onToggleCollapse}
        title={`Expand ${col.label}`}
      >
        <ChevronRight className="w-[13px] h-[13px] text-slate-500" />
        <span className="[writing-mode:vertical-rl] text-[12.5px] font-semibold text-slate-700 dark:text-foreground select-none">
          {col.label}
        </span>
        <span className="text-[11px] font-bold text-[#94A3B8]">{colTasks.length}</span>
      </div>
    )
  }

  // ── Expanded state ──
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      className="w-[280px] flex-none flex flex-col gap-0"
    >
      {/* Column header */}
      <div className="flex items-center gap-2 pb-1 mb-1">
        {canManageColumns && (
          <button
            type="button"
            className="text-muted-foreground/30 hover:text-muted-foreground cursor-grab active:cursor-grabbing"
            {...listeners}
            {...attributes}
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        )}
        <span className="text-[13px] font-bold text-[#334155] dark:text-foreground">{col.label}</span>
        <span
          className="text-[12px] font-semibold"
          style={{ color: colTasks.length === 0 ? "#94A3B8" : colColor }}
        >
          {colTasks.length}
        </span>
        <span className="flex-1" />
        {/* Collapse button */}
        <button
          type="button"
          title="Collapse"
          onClick={onToggleCollapse}
          className="w-[22px] h-[22px] rounded-md flex items-center justify-center text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-muted transition-colors"
        >
          <ChevronLeft className="w-3 h-3" />
        </button>
        {/* Add task */}
        <button
          type="button"
          title="Add task"
          onClick={() => onCreateTask(col.id)}
          className="w-[22px] h-[22px] rounded-md flex items-center justify-center text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-muted transition-colors"
        >
          <Plus className="w-[13px] h-[13px]" />
        </button>
        {/* More (delete col) */}
        {canManageColumns && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="w-[22px] h-[22px] rounded-md flex items-center justify-center text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-muted transition-colors"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" />
                </svg>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 text-xs">
              <DropdownMenuItem
                className="gap-2 text-destructive focus:text-destructive"
                disabled={totalColumns <= 1}
                onClick={() => onDeleteColumn(col)}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete column
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Column body */}
      <DroppableColumnBody columnId={col.id}>
        {colTasks.map((task: any) => (
          <KanbanCard
            key={task.id}
            task={task}
            onSelect={onSelectTask}
            isDraggingGlobal={isDraggingTask}
            isMoving={movingTaskId === task.id}
            taskPriorities={taskPriorities}
          />
        ))}
      </DroppableColumnBody>
    </div>
  )
}

// ── Add Column Dialog ─────────────────────────────────────────────────────────

function AddColumnDialog({
  open, onClose, existingColumns, onAdd, isSaving,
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
    onAdd({ id, label: trimmed, color, position: existingColumns.length })
    setName(""); setColor("blue")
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
                  className={cn("h-7 w-7 rounded-full border-2 transition-transform hover:scale-110", color === c.name ? "border-foreground scale-110" : "border-transparent")}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <div className="flex items-center gap-2">
              <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: getColumnColor(color) }} />
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                {name.trim() || t("projects.components.kanban.column_name_preview")}
              </span>
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={isSaving}>Cancel</Button>
            <Button className="flex-1" onClick={handleAdd} disabled={!name.trim() || isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("projects.components.kanban.add_column_btn")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Main KanbanTab ─────────────────────────────────────────────────────────────

export function KanbanTab({
  projectId, tasks, tasksLoading, availableAssignees = [],
  kanbanColumns, taskPriorities = [], canManageColumns,
}: Props) {
  const { t } = useTranslation()
  const { data: liveTasks = [] } = useProjectTasks(projectId)
  const sourceTasks = liveTasks.length > 0 ? liveTasks : tasks

  const columns: KanbanColumn[] = useMemo(() => {
    if (kanbanColumns.length > 0) return [...kanbanColumns].sort((a, b) => a.position - b.position)
    return [
      { id: "TODO",        label: t("projects.components.kanban.default_todo"),        color: "gray",   position: 0 },
      { id: "IN_PROGRESS", label: t("projects.components.kanban.default_in_progress"), color: "blue",   position: 1 },
      { id: "REVIEW",      label: t("projects.components.kanban.default_review"),      color: "yellow", position: 2 },
      { id: "COMPLETED",   label: t("projects.components.kanban.default_done"),        color: "green",  position: 3 },
    ]
  }, [kanbanColumns, t])

  const normalizedTasks = useMemo(
    () => sourceTasks.map((t) => normalizeTask(t, columns, availableAssignees)),
    [sourceTasks, columns, availableAssignees],
  )

  // ── State ──────────────────────────────────────────────────────────────────
  const [selectedTask,       setSelectedTask]       = useState<any | null>(null)
  const [activeDragId,       setActiveDragId]       = useState<string | null>(null)
  const [movingTaskId,       setMovingTaskId]       = useState<string | null>(null)
  const [createTaskOpen,     setCreateTaskOpen]     = useState(false)
  const [createTaskColumnId, setCreateTaskColumnId] = useState<string>(columns[0]?.id ?? "TODO")
  const [addColumnOpen,      setAddColumnOpen]      = useState(false)
  const [deleteTarget,       setDeleteTarget]       = useState<KanbanColumn | null>(null)
  const [assigneeFilter,     setAssigneeFilter]     = useState("all")
  // collapsed columns state — keyed by column id
  const [collapsedCols, setCollapsedCols] = useState<Record<string, boolean>>({})

  const deleteTask    = useDeleteTask(projectId)
  const createTask    = useCreateTask(projectId)
  const updateTask    = useUpdateTask(projectId)
  const updateColumns = useUpdateKanbanColumns(projectId)
  const sensors       = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  // ── Drag handlers ──────────────────────────────────────────────────────────
  const handleDragStart = (e: DragStartEvent) => setActiveDragId(String(e.active.id))
  const handleDragEnd   = (e: DragEndEvent) => {
    setActiveDragId(null)
    const { active, over } = e
    if (!over) return
    if (active.data.current?.type === "column") {
      if (active.id === over.id) return
      const oi = columns.findIndex((c) => c.id === active.id)
      const ni = columns.findIndex((c) => c.id === over.id)
      if (oi === -1 || ni === -1) return
      updateColumns.mutate(arrayMove(columns, oi, ni).map((c, i) => ({ ...c, position: i })))
    } else {
      const overColumnId = over.data.current?.columnId as string | undefined
      if (!overColumnId) return
      const taskId = String(active.id)
      const draggedTask = normalizedTasks.find((t: any) => t.id === taskId)
      if (!draggedTask || draggedTask.columnId === overColumnId) return
      setMovingTaskId(taskId)
      updateTask.mutate({ taskId, data: { status: overColumnId } }, { onSettled: () => setMovingTaskId(null) })
    }
  }

  const handleAddColumn = (newColumn: KanbanColumn) => {
    const updated = [...columns, newColumn].map((c, i) => ({ ...c, position: i }))
    updateColumns.mutate(updated, { onSuccess: () => setAddColumnOpen(false) })
  }

  const handleDeleteColumn = (column: KanbanColumn) => {
    const cnt = normalizedTasks.filter((t: any) => t.columnId === column.id).length
    if (cnt > 0) { setDeleteTarget(column); return }
    updateColumns.mutate(columns.filter((c) => c.id !== column.id).map((c, i) => ({ ...c, position: i })))
  }

  const toggleCollapse = (colId: string) =>
    setCollapsedCols((prev) => ({ ...prev, [colId]: !prev[colId] }))

  // ── Derived ────────────────────────────────────────────────────────────────
  const statusOptions = useMemo(
    () => columns.map((c) => ({ id: c.id, label: c.label, color: getColumnColor(c.color) })),
    [columns],
  )
  const availableStatuses = useMemo(
    () => columns.map((c) => ({ id: c.id, label: c.label.toUpperCase() })),
    [columns],
  )
  const priorityOptions = useMemo(
    () => taskPriorities.length > 0
      ? taskPriorities.slice().sort((a, b) => a.position - b.position).map((p) => ({ id: p.id, label: p.label, color: COLOR_MAP[p.color] ?? p.color }))
      : undefined,
    [taskPriorities],
  )

  const assigneeOptions = useMemo(() => {
    const all = [{ id: "all", name: "All members" }]
    return [...all, ...availableAssignees]
  }, [availableAssignees])

  // filter tasks by assignee
  const filteredTasks = useMemo(() => {
    if (assigneeFilter === "all") return normalizedTasks
    return normalizedTasks.filter((t: any) => t.assigneesUi.some((a: any) => a.id === assigneeFilter))
  }, [normalizedTasks, assigneeFilter])

  const currentSelectedTask = useMemo(() => {
    if (!selectedTask) return null
    return sourceTasks.find((t) => t.id === selectedTask.id) ?? selectedTask
  }, [selectedTask, sourceTasks])

  // ── Loading skeleton ───────────────────────────────────────────────────────
  if (tasksLoading) {
    return (
      <div className="flex gap-3.5 overflow-hidden">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="w-[280px] flex-none space-y-2.5">
            <Skeleton className="h-5 w-24" />
            {Array.from({ length: 3 }).map((_, j) => (
              <Skeleton key={j} className="h-[100px] w-full rounded-[10px]" />
            ))}
          </div>
        ))}
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-4 h-full">

      {/* ── Board toolbar ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-[22px] font-bold tracking-tight text-foreground leading-tight">Board</h2>
          <p className="text-[13px] text-muted-foreground mt-0.5">Drag cards between columns · click a card to open details</p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Assignee filter */}
          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-9 px-2.5 rounded-[9px] border border-[#CBD5E1] dark:border-border bg-white dark:bg-card text-[12.5px] font-medium text-[#334155] dark:text-foreground font-sans cursor-pointer focus:outline-none"
          >
            {assigneeOptions.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
          {/* New task button */}
          <button
            type="button"
            onClick={() => { setCreateTaskColumnId(columns[0]?.id ?? "TODO"); setCreateTaskOpen(true) }}
            className="h-9 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13.5px] font-semibold transition-colors shadow-sm"
          >
            + New task
          </button>
        </div>
      </div>

      {/* ── Board columns ─────────────────────────────────────────────────── */}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <SortableContext items={columns.map((c) => c.id)} strategy={horizontalListSortingStrategy}>
          <div className="flex gap-3.5 overflow-x-auto pb-4 flex-1 min-h-0 items-start scrollbar-thin">
            {columns.map((col) => (
              <SortableColumn
                key={col.id}
                col={col}
                colColor={getColumnColor(col.color)}
                colTasks={filteredTasks.filter((t: any) => t.columnId === col.id)}
                canManageColumns={canManageColumns}
                totalColumns={columns.length}
                taskPriorities={taskPriorities}
                onCreateTask={(colId) => { setCreateTaskColumnId(colId); setCreateTaskOpen(true) }}
                onDeleteColumn={handleDeleteColumn}
                onSelectTask={setSelectedTask}
                isDraggingTask={!!activeDragId}
                movingTaskId={movingTaskId}
                collapsed={!!collapsedCols[col.id]}
                onToggleCollapse={() => toggleCollapse(col.id)}
              />
            ))}

            {/* Add Column */}
            {canManageColumns && (
              <div className="w-[280px] flex-none flex flex-col">
                <div className="h-[22px] mb-1" /> {/* spacer to align with header */}
                <button
                  type="button"
                  onClick={() => setAddColumnOpen(true)}
                  className="flex-1 min-h-[120px] flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-muted-foreground/20 bg-[#F8FAFC] dark:bg-muted/30 text-muted-foreground hover:border-[#2563EB]/40 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors"
                >
                  <Columns3 className="h-5 w-5" />
                  <span className="text-[12.5px] font-medium">{t("projects.components.kanban.add_column")}</span>
                </button>
              </div>
            )}
          </div>
        </SortableContext>
      </DndContext>

      {/* ── Modals ─────────────────────────────────────────────────────────── */}
      <TaskDetailModal
        task={currentSelectedTask}
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        projectId={projectId}
        availableAssignees={availableAssignees}
        availableStatuses={availableStatuses}
        taskPriorities={taskPriorities}
        onDelete={(taskId) => { deleteTask.mutate(taskId); setSelectedTask(null) }}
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

      {/* Delete blocked dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null) }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Cannot Delete Column</DialogTitle>
            <DialogDescription>
              <strong>{deleteTarget?.label}</strong> still has{" "}
              {normalizedTasks.filter((t: any) => t.columnId === deleteTarget?.id).length} task(s).
              Move or delete all tasks before removing this column.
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
