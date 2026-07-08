"use client"

import { useMemo, useRef, useState } from "react"
import { TableSkeleton } from "@/components/ui/skeletons"
import { MessageSquare, Search } from "lucide-react"
import {
  KanbanColumn,
  TaskPriorityConfig,
  taskKeys,
  useBulkMoveTasks,
  useCreateTask,
  useDeleteTask,
  useProjectTasks,
  useUpdateTask,
} from "@/lib/hooks/use-tasks"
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
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

interface ApiTask {
  id: string
  title: string
  description?: string
  status: string
  priority: string
  dueDate?: string
  tags?: string[]
  comments?: any[]
  users?: { user: { id: string; firstName: string; lastName: string } }[]
  subtasks?: any[]
  version?: number
}

interface ListViewTabProps {
  projectId: string
  tasks: ApiTask[]
  tasksLoading: boolean
  availableAssignees?: { id: string; name: string }[]
  kanbanColumns?: KanbanColumn[]
  taskPriorities?: TaskPriorityConfig[]
}

// ── Phase 6 pill palette ──────────────────────────────────────────────────────

interface PillStyle {
  fg: string
  bg: string
  bd: string
}

const PILL_BY_COLOR: Record<string, PillStyle> = {
  red:    { fg: "#B91C1C", bg: "#FEF2F2", bd: "#FECACA" },
  orange: { fg: "#C2410C", bg: "#FFF7ED", bd: "#FED7AA" },
  yellow: { fg: "#B45309", bg: "#FFFBEB", bd: "#FDE68A" },
  blue:   { fg: "#1D4ED8", bg: "#EFF6FF", bd: "#BFDBFE" },
  green:  { fg: "#047857", bg: "#ECFDF5", bd: "#A7F3D0" },
  purple: { fg: "#6D28D9", bg: "#F5F3FF", bd: "#DDD6FE" },
  pink:   { fg: "#BE185D", bg: "#FDF2F8", bd: "#FBCFE8" },
  gray:   { fg: "#475569", bg: "#F1F5F9", bd: "#E2E8F0" },
}

function pillForColor(color: string): PillStyle {
  if (PILL_BY_COLOR[color]) return PILL_BY_COLOR[color]
  if (color?.startsWith("#")) return { fg: color, bg: `${color}14`, bd: `${color}40` }
  return PILL_BY_COLOR.gray
}

const DEFAULT_PRIORITY_PILLS: Record<string, PillStyle & { label: string }> = {
  URGENT: { label: "Urgent", ...PILL_BY_COLOR.red },
  HIGH:   { label: "High",   ...PILL_BY_COLOR.yellow },
  MEDIUM: { label: "Medium", ...PILL_BY_COLOR.blue },
  LOW:    { label: "Low",    ...PILL_BY_COLOR.gray },
}

export function priorityPill(priorityId: string, taskPriorities: TaskPriorityConfig[]): PillStyle & { label: string } {
  const id = (priorityId ?? "").toUpperCase()
  if (taskPriorities.length > 0) {
    const match = taskPriorities.find((p) => p.id.toUpperCase() === id)
    if (match) return { label: match.label, ...pillForColor(match.color) }
  }
  return DEFAULT_PRIORITY_PILLS[id] ?? DEFAULT_PRIORITY_PILLS.MEDIUM
}

// ── Avatars ───────────────────────────────────────────────────────────────────

const AVATAR_PALETTE = [
  { bg: "#DBEAFE", fg: "#1D4ED8" },
  { bg: "#ECFDF5", fg: "#047857" },
  { bg: "#FEF3C7", fg: "#B45309" },
  { bg: "#F1F5F9", fg: "#475569" },
  { bg: "#FDF2F8", fg: "#BE185D" },
]

export function avatarColor(seed: string) {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length]
}

export function nameInitials(name: string) {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
}

function formatDue(d?: string | null) {
  if (!d) return ""
  try {
    return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })
  } catch {
    return String(d).slice(0, 10)
  }
}

const DEFAULT_COLUMNS: KanbanColumn[] = [
  { id: "TODO", label: "To do", color: "gray", position: 0 },
  { id: "IN_PROGRESS", label: "In progress", color: "blue", position: 1 },
  { id: "REVIEW", label: "In review", color: "yellow", position: 2 },
  { id: "COMPLETED", label: "Done", color: "green", position: 3 },
]

// ── Component ─────────────────────────────────────────────────────────────────

export function ListViewTab({
  projectId,
  tasks,
  tasksLoading,
  availableAssignees = [],
  kanbanColumns = [],
  taskPriorities = [],
}: ListViewTabProps) {
  const { t } = useTranslation()
  const { data: liveTasks = [] } = useProjectTasks(projectId)
  const sourceTasks: ApiTask[] = liveTasks.length > 0 ? liveTasks : tasks
  const deleteTask = useDeleteTask(projectId)
  const createTask = useCreateTask(projectId)
  const updateTask = useUpdateTask(projectId)
  const bulkMove = useBulkMoveTasks(projectId)
  const queryClient = useQueryClient()

  const [taskSearch, setTaskSearch] = useState("")
  const [priorityFilter, setPriorityFilter] = useState("all")
  const [assigneeFilter, setAssigneeFilter] = useState("all")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc")
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [expandedIds, setExpandedIds] = useState<string[]>([])
  const [selectedTask, setSelectedTask] = useState<any | null>(null)
  const [createTaskOpen, setCreateTaskOpen] = useState(false)
  const [createStatus, setCreateStatus] = useState<string | undefined>(undefined)
  const dragTaskId = useRef<string | null>(null)

  const columns = useMemo(
    () => (kanbanColumns.length > 0 ? kanbanColumns.slice().sort((a, b) => a.position - b.position) : DEFAULT_COLUMNS),
    [kanbanColumns],
  )

  const priorities = useMemo(
    () =>
      taskPriorities.length > 0
        ? taskPriorities.slice().sort((a, b) => a.position - b.position).map((p) => ({ id: p.id, ...priorityPill(p.id, taskPriorities) }))
        : ["URGENT", "HIGH", "MEDIUM", "LOW"].map((id) => ({ id, ...DEFAULT_PRIORITY_PILLS[id] })),
    [taskPriorities],
  )

  const { data: allProjectsRes } = useQuery({
    queryKey: ["projects-for-move"],
    queryFn: () => apiClient.getProjects({ limit: 100 }),
  })
  const otherProjects = ((allProjectsRes?.data as any[]) ?? []).filter((p) => p.id !== projectId)

  // ── Filtering / grouping ────────────────────────────────────────────────────

  const normalized = useMemo(
    () =>
      sourceTasks.map((task: any) => {
        const assignees = (task.users ?? []).map((u: any) => ({
          id: u.user.id,
          name: `${u.user.firstName} ${u.user.lastName}`.trim(),
        }))
        const matchedColumn = columns.find((c) => c.id === task.status)
        return {
          ...task,
          columnId: matchedColumn?.id ?? columns[0]?.id ?? "TODO",
          assigneesUi: assignees,
          subtasksUi: Array.isArray(task.subtasks) ? task.subtasks : [],
          commentCount: Array.isArray(task.comments) ? task.comments.length : 0,
          dueUi: formatDue(task.dueDate),
          dueTs: task.dueDate ? new Date(task.dueDate).getTime() : Number.MAX_SAFE_INTEGER,
        }
      }),
    [sourceTasks, columns],
  )

  const filtered = useMemo(() => {
    const q = taskSearch.trim().toLowerCase()
    return normalized.filter((task: any) => {
      if (priorityFilter !== "all" && (task.priority ?? "").toUpperCase() !== priorityFilter.toUpperCase()) return false
      if (assigneeFilter === "unassigned") {
        if (task.assigneesUi.length > 0) return false
      } else if (assigneeFilter !== "all") {
        if (!task.assigneesUi.some((a: any) => a.id === assigneeFilter)) return false
      }
      if (q && !task.title.toLowerCase().includes(q) && !(task.tags ?? []).some((tag: string) => tag.toLowerCase().includes(q)))
        return false
      return true
    })
  }, [normalized, taskSearch, priorityFilter, assigneeFilter])

  const groups = useMemo(
    () =>
      columns.map((col) => ({
        ...col,
        items: filtered
          .filter((task: any) => task.columnId === col.id)
          .sort((a: any, b: any) => (a.dueTs - b.dueTs) * (sortDir === "asc" ? 1 : -1)),
      })),
    [columns, filtered, sortDir],
  )

  // ── Actions ─────────────────────────────────────────────────────────────────

  const toggleSelect = (taskId: string) =>
    setSelectedIds((prev) => (prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]))

  const toggleExpand = (taskId: string) =>
    setExpandedIds((prev) => (prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]))

  const cyclePriority = (task: any) => {
    const idx = priorities.findIndex((p) => p.id.toUpperCase() === (task.priority ?? "").toUpperCase())
    const next = priorities[(idx + 1) % priorities.length]
    updateTask.mutate({ taskId: task.id, data: { priority: next.id, version: task.version } })
  }

  const toggleSubtask = (task: any, subtaskId: string) => {
    const nextSubtasks = task.subtasksUi.map((s: any) => (s.id === subtaskId ? { ...s, completed: !s.completed } : s))
    updateTask.mutate({ taskId: task.id, data: { subtasks: nextSubtasks, version: task.version } })
  }

  const moveToColumn = (taskId: string, columnId: string) => {
    const task = normalized.find((task: any) => task.id === taskId)
    if (!task || task.columnId === columnId) return
    updateTask.mutate({ taskId, data: { status: columnId, version: task.version } })
  }

  const doneColumnId = useMemo(() => {
    const byId = columns.find((c) => ["COMPLETED", "DONE"].includes(c.id.toUpperCase()))
    if (byId) return byId.id
    const byLabel = columns.find((c) => /done|complete/i.test(c.label))
    return byLabel?.id ?? "COMPLETED"
  }, [columns])

  const bulkMarkDone = async () => {
    const res = await apiClient.request<any>("/api/tasks/bulk/status", {
      method: "PUT",
      body: JSON.stringify({ ids: selectedIds, status: doneColumnId }),
    })
    if (res.success) {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
      setSelectedIds([])
      toast.success(t("projects.components.list.toast_marked_done", { defaultValue: "Tasks marked done" }))
    } else {
      toast.error(res.message || "Failed to update tasks")
    }
  }

  const bulkDelete = async () => {
    if (!confirm(t("projects.components.list.delete_confirm", { count: selectedIds.length }))) return
    await Promise.all(selectedIds.map((id) => apiClient.deleteTask(id)))
    queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
    setSelectedIds([])
    toast.success(t("projects.components.list.toast_deleted"))
  }

  const handleBulkMove = (targetProjectId: string) => {
    bulkMove.mutate({ ids: selectedIds, targetProjectId }, { onSuccess: () => setSelectedIds([]) })
  }

  const openCreateTask = (status?: string) => {
    setCreateStatus(status)
    setCreateTaskOpen(true)
  }

  const statusOptions = columns.map((c) => ({ id: c.id, label: c.label, color: pillForColor(c.color).fg }))
  const priorityOptions = taskPriorities.length > 0
    ? taskPriorities.slice().sort((a, b) => a.position - b.position).map((p) => ({ id: p.id, label: p.label, color: pillForColor(p.color).fg }))
    : undefined

  const currentSelectedTask = useMemo(() => {
    if (!selectedTask) return null
    return sourceTasks.find((task) => task.id === selectedTask.id) ?? selectedTask
  }, [selectedTask, sourceTasks])

  if (tasksLoading) {
    return (
      <div className="rounded-xl border border-border bg-card shadow-sm">
        <TableSkeleton rows={6} cols={5} />
      </div>
    )
  }

  const chipClass = (active: boolean) =>
    `px-[13px] py-[6px] rounded-full text-[12.5px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
      active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
    }`

  return (
    <div className="flex flex-col gap-3.5">
      {/* ── Toolbar ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex h-9 w-60 min-w-[180px] flex-shrink-0 items-center gap-2 rounded-[9px] border border-border bg-card px-3">
          <Search className="h-3.5 w-3.5 flex-none text-muted-foreground" />
          <input
            value={taskSearch}
            onChange={(e) => setTaskSearch(e.target.value)}
            placeholder={t("projects.components.list.search_tasks", { defaultValue: "Search tasks…" })}
            className="min-w-0 flex-1 border-none bg-transparent text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className={chipClass(priorityFilter === "all")} onClick={() => setPriorityFilter("all")}>
            {t("projects.components.list.all_priorities", { defaultValue: "All priorities" })}
          </span>
          {priorities.map((p) => (
            <span key={p.id} className={chipClass(priorityFilter === p.id)} onClick={() => setPriorityFilter(p.id)}>
              {p.label}
            </span>
          ))}
        </div>
        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="h-9 cursor-pointer rounded-[9px] border border-border bg-card px-2.5 text-[12.5px] font-medium text-foreground"
        >
          <option value="all">{t("projects.components.list.all_assignees", { defaultValue: "All assignees" })}</option>
          <option value="unassigned">{t("projects.components.list.unassigned", { defaultValue: "Unassigned" })}</option>
          {availableAssignees.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        <span
          className="flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] border border-border bg-card px-[13px] text-[12.5px] font-medium text-foreground hover:bg-muted/50"
          onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
        >
          {t("projects.components.list.due_date", { defaultValue: "Due date" })} {sortDir === "asc" ? "↑" : "↓"}
        </span>
        <span className="flex-1" />
        <button
          className="h-9 cursor-pointer rounded-lg border-none bg-primary px-4 text-[13.5px] font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
          onClick={() => openCreateTask()}
        >
          + {t("projects.components.list.new_task", { defaultValue: "New task" })}
        </button>
      </div>

      {/* ── Bulk selection bar ──────────────────────────────────────────────── */}
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-3 rounded-[10px] border border-blue-200 bg-blue-50 px-4 py-2.5 dark:border-blue-900 dark:bg-blue-950/40">
          <span className="text-[13px] font-semibold text-blue-700 dark:text-blue-300">
            {t("projects.components.list.selected", { count: selectedIds.length })}
          </span>
          <span className="flex-1" />
          <span className="cursor-pointer text-[13px] font-semibold text-blue-700 hover:underline dark:text-blue-300" onClick={bulkMarkDone}>
            {t("projects.components.list.mark_done", { defaultValue: "Mark done" })}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <span className="cursor-pointer text-[13px] font-semibold text-blue-700 hover:underline dark:text-blue-300">
                {t("projects.components.list.move_to_project")}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {otherProjects.length === 0 ? (
                <p className="p-2 text-xs text-muted-foreground">{t("projects.components.list.no_other_projects")}</p>
              ) : (
                otherProjects.map((p) => (
                  <DropdownMenuItem key={p.id} onClick={() => handleBulkMove(p.id)}>{p.name}</DropdownMenuItem>
                ))
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <span className="cursor-pointer text-[13px] font-semibold text-red-600 hover:underline" onClick={bulkDelete}>
            {t("projects.components.list.delete")}
          </span>
          <span className="cursor-pointer text-[13px] font-medium text-muted-foreground hover:underline" onClick={() => setSelectedIds([])}>
            {t("projects.components.list.clear")}
          </span>
        </div>
      )}

      {/* ── Groups ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-[18px] pb-2">
        {groups.map((group) => (
          <div key={group.id}>
            <div className="flex items-center gap-2 px-0.5 pb-2 pt-1">
              <span className="text-[13px] font-bold text-foreground">{group.label}</span>
              <span className="text-xs font-semibold text-muted-foreground">{group.items.length}</span>
            </div>
            <div
              className="overflow-hidden rounded-xl border border-border bg-card"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                if (dragTaskId.current) moveToColumn(dragTaskId.current, group.id)
                dragTaskId.current = null
              }}
            >
              {group.items.length === 0 && (
                <div className="px-4 py-4 text-[12.5px] text-muted-foreground">
                  {t("projects.components.list.no_tasks_group", { defaultValue: "No tasks" })}
                </div>
              )}
              {group.items.map((task: any) => {
                const prio = priorityPill(task.priority, taskPriorities)
                const subDone = task.subtasksUi.filter((s: any) => s.completed).length
                const subTotal = task.subtasksUi.length
                const isSelected = selectedIds.includes(task.id)
                const isExpanded = expandedIds.includes(task.id)
                const firstAssignee = task.assigneesUi[0]
                const av = firstAssignee ? avatarColor(firstAssignee.id) : null
                return (
                  <div key={task.id} className="border-t border-border/60 first:border-t-0">
                    <div
                      draggable
                      onDragStart={() => { dragTaskId.current = task.id }}
                      className={`flex cursor-grab items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40 ${
                        isSelected ? "bg-blue-50 dark:bg-blue-950/30" : "bg-card"
                      }`}
                    >
                      <span className="flex flex-none cursor-grab text-border" title="Drag to move">
                        <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor">
                          <circle cx="2.5" cy="2.5" r="1.4" /><circle cx="7.5" cy="2.5" r="1.4" />
                          <circle cx="2.5" cy="8" r="1.4" /><circle cx="7.5" cy="8" r="1.4" />
                          <circle cx="2.5" cy="13.5" r="1.4" /><circle cx="7.5" cy="13.5" r="1.4" />
                        </svg>
                      </span>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(task.id)}
                        className="h-4 w-4 flex-none cursor-pointer"
                      />
                      {subTotal > 0 && (
                        <span
                          className="w-3.5 flex-none cursor-pointer text-center text-[11px] text-muted-foreground"
                          onClick={() => toggleExpand(task.id)}
                        >
                          {isExpanded ? "▾" : "▸"}
                        </span>
                      )}
                      <span
                        className="flex-none cursor-pointer rounded-full border px-2 py-0.5 text-[10.5px] font-semibold"
                        style={{ color: prio.fg, backgroundColor: prio.bg, borderColor: prio.bd }}
                        onClick={() => cyclePriority(task)}
                        title="Click to change priority"
                      >
                        {prio.label}
                      </span>
                      <span
                        className="min-w-0 flex-1 cursor-pointer truncate text-[13.5px] font-semibold text-foreground"
                        onClick={() => setSelectedTask(task)}
                      >
                        {task.title}
                      </span>
                      {subTotal > 0 && (
                        <span className="flex-none cursor-pointer text-[11px] text-muted-foreground" onClick={() => toggleExpand(task.id)}>
                          {subDone}/{subTotal} subtasks
                        </span>
                      )}
                      {(task.tags ?? []).slice(0, 2).map((tag: string) => (
                        <span key={tag} className="flex-none rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                          {tag}
                        </span>
                      ))}
                      {firstAssignee ? (
                        <div
                          className="flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full text-[9.5px] font-bold"
                          style={{ backgroundColor: av!.bg, color: av!.fg }}
                          title={task.assigneesUi.map((a: any) => a.name).join(", ")}
                        >
                          {nameInitials(firstAssignee.name)}
                        </div>
                      ) : (
                        <div className="h-[22px] w-[22px] flex-none rounded-full border border-dashed border-border" title="Unassigned" />
                      )}
                      <span className="w-12 flex-none text-right text-[11.5px] text-muted-foreground">{task.dueUi}</span>
                      <span className="flex w-6 flex-none items-center gap-[3px] text-[11px] text-muted-foreground">
                        {task.commentCount > 0 && (
                          <>
                            <MessageSquare className="h-[11px] w-[11px]" />
                            {task.commentCount}
                          </>
                        )}
                      </span>
                    </div>
                    {isExpanded && subTotal > 0 && (
                      <div className={`flex flex-col gap-1.5 px-4 pb-3 pl-[66px] pt-0.5 ${isSelected ? "bg-blue-50 dark:bg-blue-950/30" : "bg-card"}`}>
                        {task.subtasksUi.map((sub: any) => (
                          <label key={sub.id} className="flex cursor-pointer items-center gap-2">
                            <span
                              className="inline-flex h-[15px] w-[15px] flex-none items-center justify-center rounded"
                              style={
                                sub.completed
                                  ? { background: "#2563EB" }
                                  : { border: "1.5px solid #CBD5E1", background: "transparent" }
                              }
                              onClick={() => toggleSubtask(task, sub.id)}
                            >
                              {sub.completed && (
                                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M20 6L9 17l-5-5" />
                                </svg>
                              )}
                            </span>
                            <span className={`text-[12.5px] ${sub.completed ? "text-muted-foreground line-through" : "text-foreground"}`}>
                              {sub.title}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
              <div
                className="cursor-pointer border-t border-border/60 px-4 py-2.5 text-[12.5px] font-medium text-primary transition-colors hover:bg-muted/40"
                onClick={() => openCreateTask(group.id)}
              >
                + {t("projects.components.list.add_task")}
              </div>
            </div>
          </div>
        ))}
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
        key={createStatus ?? "toolbar"}
        open={createTaskOpen}
        onOpenChange={setCreateTaskOpen}
        statuses={statusOptions}
        initialStatus={createStatus}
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
