"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  closestCenter,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { Check, Loader2, Pencil, Plus, Settings2, Trash2, X } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { useQueryClient } from "@tanstack/react-query"
import {
  KanbanColumn,
  useCreateTask,
  useDeleteTask,
  useUpdateKanbanColumns,
  useUpdateTask,
} from "@/lib/hooks/use-tasks"
import { SortableTaskCard } from "./SortableTaskCard"
import { TaskDetailModal } from "./TaskDetailModal"

// ── Constants ────────────────────────────────────────────────────────────────

const COLOR_OPTIONS = ["gray", "blue", "yellow", "green", "red", "purple", "orange", "pink"] as const

const HEADER_CLS: Record<string, string> = {
  gray:   "bg-gray-100 text-gray-700",
  blue:   "bg-blue-100 text-blue-700",
  yellow: "bg-yellow-100 text-yellow-700",
  green:  "bg-green-100 text-green-700",
  red:    "bg-red-100 text-red-700",
  purple: "bg-purple-100 text-purple-700",
  orange: "bg-orange-100 text-orange-700",
  pink:   "bg-pink-100 text-pink-700",
}

const DOT_CLS: Record<string, string> = {
  gray:   "bg-gray-400",
  blue:   "bg-blue-500",
  yellow: "bg-yellow-400",
  green:  "bg-green-500",
  red:    "bg-red-500",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
  pink:   "bg-pink-500",
}

// ── Task normalizer ──────────────────────────────────────────────────────────

function normalizeTask(t: any) {
  const firstUser = t.users?.[0]?.user
  return {
    ...t,
    assignee: firstUser ? `${firstUser.firstName} ${firstUser.lastName}` : "Unassigned",
    priority: (t.priority as string)?.toLowerCase() ?? "medium",
    dueDate: t.dueDate ? t.dueDate.slice(0, 10) : "",
    assignees: (t.users ?? []).map((u: any) => `${u.user.firstName} ${u.user.lastName}`),
    comments: t.comments ?? [],
    tags: t.tags ?? [],
    estimatedHours: t.estimatedHours ?? null,
    actualHours: t.actualHours ?? null,
    createdAt: t.createdAt ?? "",
    updatedAt: t.updatedAt ?? "",
  }
}

// ── Droppable column body ────────────────────────────────────────────────────

function ColumnBody({ column, tasks, onTaskClick }: { column: KanbanColumn; tasks: any[]; onTaskClick: (task: any) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id })
  return (
    <div
      ref={setNodeRef}
      className={`flex-1 rounded-lg p-1 transition-colors min-h-20 ${
        isOver ? "ring-2 ring-blue-400 bg-blue-50/40" : ""
      }`}
    >
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {tasks.map((task) => (
            <SortableTaskCard key={task.id} task={normalizeTask(task)} columnId={column.id} onTaskClick={() => onTaskClick(task)} />
          ))}
          {tasks.length === 0 && (
            <div className="border-2 border-dashed border-gray-200 rounded-lg h-14 flex items-center justify-center text-xs text-gray-400 select-none">
              No tasks
            </div>
          )}
        </div>
      </SortableContext>
    </div>
  )
}

// ── Color swatch picker ──────────────────────────────────────────────────────

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex gap-1">
      {COLOR_OPTIONS.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          className={`w-4 h-4 rounded-full ${DOT_CLS[c]} transition-transform ${
            value === c ? "ring-2 ring-offset-1 ring-gray-900 scale-110" : "hover:scale-110"
          }`}
        />
      ))}
    </div>
  )
}

// ── Main component ───────────────────────────────────────────────────────────

interface Props {
  projectId: string
  tasks: any[]
  tasksLoading: boolean
}

export function KanbanTab({ projectId, tasks, tasksLoading }: Props) {
  const queryClient = useQueryClient()
  const project = queryClient.getQueryData<any>(["project", projectId])
  const columns: KanbanColumn[] = project?.kanbanColumns ?? []
  const availableAssignees = (project?.users ?? []).map((member: any) => ({
    id: member.user.id,
    name: `${member.user.firstName} ${member.user.lastName}`.trim(),
  }))

  const updateColumns = useUpdateKanbanColumns(projectId)
  const updateTask = useUpdateTask(projectId)
  const createTask = useCreateTask(projectId)
  const deleteTask = useDeleteTask(projectId)

  // DnD
  const [activeTask, setActiveTask] = useState<any | null>(null)

  // Task detail modal
  const [selectedTask, setSelectedTask] = useState<any | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  // Column management state
  const [showAddColumn, setShowAddColumn] = useState(false)
  const [newLabel, setNewLabel] = useState("")
  const [newColor, setNewColor] = useState("gray")

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editLabel, setEditLabel] = useState("")
  const [editColor, setEditColor] = useState("gray")

  // Inline task-add state
  const [addingInColumn, setAddingInColumn] = useState<string | null>(null)
  const [newTaskTitle, setNewTaskTitle] = useState("")

  // ── Column helpers ───────────────────────────────────────────────────────

  const saveColumns = (next: KanbanColumn[]) =>
    updateColumns.mutate(next.map((c, i) => ({ ...c, position: i })))

  const handleAddColumn = () => {
    const label = newLabel.trim()
    if (!label) return
    const id = label.toUpperCase().replace(/\s+/g, "_").replace(/[^A-Z0-9_]/g, "")
    if (!id || columns.some((c) => c.id === id)) {
      toast.error("A column with that name already exists")
      return
    }
    saveColumns([...columns, { id, label, color: newColor, position: columns.length }])
    setNewLabel("")
    setNewColor("gray")
    setShowAddColumn(false)
  }

  const handleDeleteColumn = (id: string) => {
    if (tasks.some((t) => t.status === id)) {
      toast.error("Move or delete all tasks in this column first")
      return
    }
    saveColumns(columns.filter((c) => c.id !== id))
  }

  const startEdit = (col: KanbanColumn) => {
    setEditingId(col.id)
    setEditLabel(col.label)
    setEditColor(col.color)
  }

  const commitEdit = () => {
    const label = editLabel.trim()
    if (!label || !editingId) return
    saveColumns(columns.map((c) => (c.id === editingId ? { ...c, label, color: editColor } : c)))
    setEditingId(null)
  }

  // ── DnD handlers ─────────────────────────────────────────────────────────

  const handleDragStart = ({ active }: DragStartEvent) =>
    setActiveTask(tasks.find((t) => t.id === active.id) ?? null)

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveTask(null)
    if (!over) return

    // `over.id` is a column droppable id or another task id
    const targetColumnId =
      columns.find((c) => c.id === over.id)?.id ??
      tasks.find((t) => t.id === over.id)?.status

    if (!targetColumnId || targetColumnId === activeTask?.status) return
    updateTask.mutate({ taskId: active.id as string, data: { status: targetColumnId } })
  }

  // ── Inline task creation ──────────────────────────────────────────────────

  const handleCreateTask = (columnId: string) => {
    const title = newTaskTitle.trim()
    if (!title) return
    createTask.mutate({ title, status: columnId })
    setNewTaskTitle("")
    setAddingInColumn(null)
  }

  // ── Render ───────────────────────────────────────────────────────────────

  if (tasksLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground gap-2">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading tasks…
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {tasks.length} task{tasks.length !== 1 ? "s" : ""} · {columns.length} column{columns.length !== 1 ? "s" : ""}
        </p>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => {
            setShowAddColumn((v) => !v)
            setNewLabel("")
            setNewColor("gray")
          }}
        >
          <Settings2 className="h-3.5 w-3.5" />
          Manage Columns
        </Button>
      </div>

      {/* Add column form */}
      {showAddColumn && (
        <div className="flex flex-wrap items-center gap-2 p-3 bg-gray-50 border border-gray-200 rounded-lg">
          <Input
            placeholder="Column name"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAddColumn()
              if (e.key === "Escape") setShowAddColumn(false)
            }}
            className="h-8 text-sm w-44"
            autoFocus
          />
          <ColorPicker value={newColor} onChange={setNewColor} />
          <Button
            size="sm"
            className="h-8"
            onClick={handleAddColumn}
            disabled={!newLabel.trim() || updateColumns.isPending}
          >
            <Plus className="h-3.5 w-3.5 mr-1" /> Add
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2"
            onClick={() => setShowAddColumn(false)}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Board */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4 items-start">
          {columns.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id)
            const isEditing = editingId === col.id
            const headerCls = HEADER_CLS[col.color] ?? HEADER_CLS["gray"]
            const dotCls = DOT_CLS[col.color] ?? DOT_CLS["gray"]

            return (
              <div key={col.id} className="group/col shrink-0 w-72 flex flex-col gap-2">
                {/* Column header */}
                <div className={`rounded-lg px-3 py-2 ${headerCls}`}>
                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <Input
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitEdit()
                          if (e.key === "Escape") setEditingId(null)
                        }}
                        className="h-6 text-xs font-semibold bg-white/80 px-1.5 py-0 flex-1"
                        autoFocus
                      />
                      <ColorPicker value={editColor} onChange={setEditColor} />
                      <button
                        type="button"
                        onClick={commitEdit}
                        className="opacity-70 hover:opacity-100"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="opacity-70 hover:opacity-100"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${dotCls}`} />
                        <span className="text-sm font-semibold">{col.label}</span>
                        <span className="text-xs opacity-60">{colTasks.length}</span>
                      </div>
                      <div className="flex gap-0.5 opacity-0 group-hover/col:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => startEdit(col)}
                          className="p-0.5 hover:bg-black/10 rounded"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteColumn(col.id)}
                          className="p-0.5 hover:bg-red-200 rounded text-red-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Tasks */}
                <ColumnBody column={col} tasks={colTasks} onTaskClick={setSelectedTask} />

                {/* Add task inline */}
                {addingInColumn === col.id ? (
                  <div className="flex gap-1">
                    <Input
                      placeholder="Task title…"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleCreateTask(col.id)
                        if (e.key === "Escape") {
                          setAddingInColumn(null)
                          setNewTaskTitle("")
                        }
                      }}
                      className="h-7 text-xs"
                      autoFocus
                    />
                    <Button
                      size="sm"
                      className="h-7 px-2"
                      onClick={() => handleCreateTask(col.id)}
                      disabled={!newTaskTitle.trim() || createTask.isPending}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2"
                      onClick={() => {
                        setAddingInColumn(null)
                        setNewTaskTitle("")
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 justify-start text-xs text-muted-foreground hover:text-foreground gap-1"
                    onClick={() => {
                      setAddingInColumn(col.id)
                      setNewTaskTitle("")
                    }}
                  >
                    <Plus className="h-3 w-3" />
                    Add task
                  </Button>
                )}
              </div>
            )
          })}

          {columns.length === 0 && !showAddColumn && (
            <div className="flex-1 flex items-center justify-center h-48 text-muted-foreground text-sm border-2 border-dashed border-gray-200 rounded-xl">
              No columns yet — click Manage Columns to add one
            </div>
          )}
        </div>

        <DragOverlay>
          {activeTask && (
            <SortableTaskCard task={normalizeTask(activeTask)} columnId={activeTask.status} />
          )}
        </DragOverlay>
      </DndContext>

      <TaskDetailModal
        task={selectedTask ? normalizeTask(selectedTask) : null}
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        availableStatuses={columns.map((c) => ({ id: c.id, label: c.label }))}
        availableAssignees={availableAssignees}
        projectId={projectId}
        onDelete={(taskId) => {
          deleteTask.mutate(taskId)
          setSelectedTask(null)
        }}
      />
    </div>
  )
}
