"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
  ChevronDown,
  MoreHorizontal,
  Paperclip,
  Link2,
  MessageSquare,
  ListTodo,
  Calendar,
  Tag,
  User,
  Flag,
  Eye,
  Share2,
  Plus,
  Send,
  AtSign,
  Smile,
  Bold,
  Italic,
  List,
  ChevronRight,
  Activity,
  Check,
  X,
  Trash2,
} from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { TaskPriorityConfig, useAddComment, useUpdateTask } from "@/lib/hooks/use-tasks"
import { cn } from "@/lib/utils"
import { LIMITS } from "@/lib/validation/limits"

interface RawTask {
  id: string
  title: string
  description?: string | null
  status: string
  priority: string
  dueDate?: string | null
  assignees?: string[]
  users?: { user: { firstName: string; lastName: string; id: string } }[]
  comments?: {
    id: string
    user?: string | { id?: string; firstName?: string; lastName?: string }
    message?: string
    content?: string
    timestamp?: string
    createdAt?: string
    parentCommentId?: string
  }[]
  timeEstimate?: string | null
  trackedTime?: string | null
  estimatedHours?: number | null
  actualHours?: number | null
  tags?: string[]
  relationships?: any[]
  createdAt?: string
}

interface TaskDetailModalProps {
  task: RawTask | null
  isOpen: boolean
  onClose: () => void
  onDelete: (taskId: string) => void
  availableStatuses?: { id: string; label: string }[]
  availableAssignees?: { id: string; name: string }[]
  projectId: string
  taskPriorities?: TaskPriorityConfig[]
}

interface Subtask {
  id: string
  title: string
  completed: boolean
  assignee?: string
}

interface TaskMeta {
  tags: string[]
  estimatedHours: number | null
  actualHours: number | null
  subtasks: Subtask[]
}

type TaskStatusUi = "todo" | "in-progress" | "review" | "done" | "closed"
type TaskPriorityUi = "urgent" | "high" | "normal" | "low"

const TASK_META_MARKER = "\n\n---task-meta---\n"

const statusConfig: Record<TaskStatusUi, { label: string; icon: typeof Circle; color: string; textColor: string }> = {
  todo:          { label: "TO DO",       icon: Circle,       color: "#8B8FC7", textColor: "#fff" },
  "in-progress": { label: "IN PROGRESS", icon: Clock,        color: "#4EADD5", textColor: "#fff" },
  review:        { label: "IN REVIEW",   icon: Eye,          color: "#D4A843", textColor: "#000" },
  done:          { label: "DONE",        icon: CheckCircle2, color: "#4CAF50", textColor: "#fff" },
  closed:        { label: "CLOSED",      icon: AlertCircle,  color: "#6B7280", textColor: "#fff" },
}

const priorityConfig: Record<TaskPriorityUi, { label: string; color: string; textColor: string }> = {
  urgent: { label: "Urgent", color: "#ef4444", textColor: "#fff" },
  high:   { label: "High",   color: "#f97316", textColor: "#fff" },
  normal: { label: "Normal", color: "#3b82f6", textColor: "#fff" },
  low:    { label: "Low",    color: "#6b7280", textColor: "#fff" },
}

function parseTaskMeta(description?: string | null): { description: string; meta: TaskMeta } {
  const raw = description ?? ""
  const marker = "---task-meta---"
  const markerIndex = raw.indexOf(marker)
  if (markerIndex === -1) {
    return {
      description: raw,
      meta: { tags: [], estimatedHours: null, actualHours: null, subtasks: [] },
    }
  }

  const visibleDescription = raw.slice(0, markerIndex).trimEnd()
  const metaRaw = raw.slice(markerIndex + marker.length).trim()
  try {
    const parsed = JSON.parse(metaRaw)
    return {
      description: visibleDescription,
      meta: {
        tags: Array.isArray(parsed.tags) ? parsed.tags.map((t: unknown) => String(t).trim()).filter(Boolean) : [],
        estimatedHours: typeof parsed.estimatedHours === "number" ? parsed.estimatedHours : null,
        actualHours: typeof parsed.actualHours === "number" ? parsed.actualHours : null,
        subtasks: Array.isArray(parsed.subtasks)
          ? parsed.subtasks
              .map((s: any) => ({
                id: String(s?.id ?? crypto.randomUUID()),
                title: String(s?.title ?? "").trim(),
                completed: Boolean(s?.completed),
                assignee: s?.assignee ? String(s.assignee) : undefined,
              }))
              .filter((s: Subtask) => s.title.length > 0)
          : [],
      },
    }
  } catch {
    return {
      description: raw,
      meta: { tags: [], estimatedHours: null, actualHours: null, subtasks: [] },
    }
  }
}

function buildDescriptionWithMeta(description: string, meta: TaskMeta) {
  return `${description.trimEnd()}${TASK_META_MARKER}${JSON.stringify(meta)}`
}

function toDateInputValue(d?: string | null) {
  return d ? d.slice(0, 10) : ""
}

function toApiDueDate(dateOnly: string) {
  if (!dateOnly) return null
  return `${dateOnly}T12:00:00.000Z`
}

function fmtDate(d?: string | null) {
  if (!d) return null
  try {
    const dateOnly = d.slice(0, 10)
    const [year, month, day] = dateOnly.split("-").map(Number)
    if (year && month && day) {
      return new Date(year, month - 1, day).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    }
    return new Date(d).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  } catch {
    return d
  }
}

function fmtTime(ts?: string | null) {
  if (!ts) return "just now"
  try {
    return new Date(ts).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
  } catch {
    return ts
  }
}

function getCommentAuthorName(user?: string | { firstName?: string; lastName?: string }) {
  if (!user) return "Unknown User"
  if (typeof user === "string") return user
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim()
  return name || "Unknown User"
}

function getCommentMessage(comment: { message?: string; content?: string }) {
  return comment.message ?? comment.content ?? ""
}

function mapStatusToUi(value: string): TaskStatusUi {
  const v = value.toLowerCase()
  if (v.includes("progress")) return "in-progress"
  if (v.includes("review")) return "review"
  if (v.includes("done") || v.includes("complete")) return "done"
  if (v.includes("close")) return "closed"
  return "todo"
}

function mapPriorityToUi(value: string): TaskPriorityUi {
  const v = value.toLowerCase()
  if (v === "urgent") return "urgent"
  if (v === "high") return "high"
  if (v === "low") return "low"
  return "normal"
}

function StatusBadge({
  currentValue,
  availableStatuses,
  onChange,
}: {
  currentValue: string
  availableStatuses: { id: string; label: string }[]
  onChange: (status: string) => void
}) {
  const statusUi = mapStatusToUi(currentValue)
  const cfg = statusConfig[statusUi]

  return (
    <Select value={currentValue} onValueChange={onChange}>
      <SelectTrigger
        className="h-7 w-auto border border-transparent px-2.5 py-1 text-[11px] font-bold tracking-wide shadow-none"
        style={{ backgroundColor: cfg.color, color: cfg.textColor }}
      >
        <span className="inline-flex items-center gap-1.5">
          <cfg.icon className="h-3.5 w-3.5" style={{ color: cfg.textColor }} />
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent>
        {availableStatuses.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: statusConfig[mapStatusToUi(s.id)].color }} />
              {s.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const COLOR_MAP: Record<string, string> = {
  gray: "#6B7280", blue: "#3b82f6", green: "#4CAF50", yellow: "#D4A843",
  orange: "#f97316", red: "#ef4444", purple: "#8B8FC7", pink: "#ec4899",
}

function resolvePriorityFromDynamic(value: string, taskPriorities: TaskPriorityConfig[]): { label: string; color: string; textColor: string } | null {
  const match = taskPriorities.find((p) => p.id.toUpperCase() === value.toUpperCase())
  if (!match) return null
  const color = COLOR_MAP[match.color] ?? (match.color.startsWith("#") ? match.color : "#6B7280")
  return { label: match.label, color, textColor: "#fff" }
}

function PriorityFlag({
  value,
  onChange,
  taskPriorities,
}: {
  value: string
  onChange: (priority: string) => void
  taskPriorities: TaskPriorityConfig[]
}) {
  const dynamic = taskPriorities.length > 0
  const ui = mapPriorityToUi(value)
  const cfg = dynamic
    ? (resolvePriorityFromDynamic(value, taskPriorities) ?? priorityConfig[ui])
    : priorityConfig[ui]
  // For static options the SelectItem values are ui keys ("urgent"/"high"/"normal"/"low");
  // for dynamic options the SelectItem values are the raw priority ids.
  const selectValue = dynamic ? value : ui

  return (
    <Select value={selectValue} onValueChange={onChange}>
      <SelectTrigger
        className="h-8 w-auto rounded-md border border-transparent px-2.5 py-1 text-xs font-semibold shadow-none"
        style={{ backgroundColor: cfg.color, color: cfg.textColor }}
      >
        <span className="inline-flex items-center gap-1.5">
          <Flag className="h-3.5 w-3.5" style={{ color: cfg.textColor }} />
          {cfg.label}
        </span>
      </SelectTrigger>
      <SelectContent>
        {dynamic ? (
          taskPriorities.slice().sort((a, b) => a.position - b.position).map((p) => {
            const pColor = COLOR_MAP[p.color] ?? (p.color.startsWith("#") ? p.color : "#6B7280")
            return (
              <SelectItem key={p.id} value={p.id}>
                <span className="inline-flex items-center gap-2">
                  <Flag className="h-3.5 w-3.5" style={{ color: pColor }} />{p.label}
                </span>
              </SelectItem>
            )
          })
        ) : (
          <>
            <SelectItem value="urgent"><span className="inline-flex items-center gap-2"><Flag className="h-3.5 w-3.5" style={{ color: priorityConfig.urgent.color }} />Urgent</span></SelectItem>
            <SelectItem value="high"><span className="inline-flex items-center gap-2"><Flag className="h-3.5 w-3.5" style={{ color: priorityConfig.high.color }} />High</span></SelectItem>
            <SelectItem value="normal"><span className="inline-flex items-center gap-2"><Flag className="h-3.5 w-3.5" style={{ color: priorityConfig.normal.color }} />Normal</span></SelectItem>
            <SelectItem value="low"><span className="inline-flex items-center gap-2"><Flag className="h-3.5 w-3.5" style={{ color: priorityConfig.low.color }} />Low</span></SelectItem>
          </>
        )}
      </SelectContent>
    </Select>
  )
}

function AssigneePicker({
  assignees,
  availableAssignees,
  onToggle,
}: {
  assignees: { id: string; name: string }[]
  availableAssignees: { id: string; name: string }[]
  onToggle: (userId: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const assigneeIds = new Set(assignees.map((a) => a.id))
  const filtered = availableAssignees.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="flex flex-col gap-1.5">
      {assignees.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {assignees.map((a) => {
            const initials = a.name.split(" ").map((n) => n[0]).join("").toUpperCase()
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => onToggle(a.id)}
                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-destructive/10 hover:text-destructive transition-colors"
                title={`Remove ${a.name}`}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[8px] font-bold text-primary-foreground">
                  {initials}
                </span>
                {a.name.split(" ")[0]}
                <X className="h-2.5 w-2.5" />
              </button>
            )
          })}
        </div>
      )}

      <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSearch("") }}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-dashed border-muted-foreground/30 px-2 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            <Plus className="h-3 w-3" /> Assign user
          </button>
        </PopoverTrigger>
        <PopoverContent className="p-0 w-52" align="start" sideOffset={4}>
          <div className="border-b border-border p-2">
            <Input
              placeholder="Search members…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-7 text-xs"
              autoFocus
            />
          </div>
          <div className="max-h-48 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">No members found</p>
            ) : (
              filtered.map((a) => {
                const isSelected = assigneeIds.has(a.id)
                const initials = a.name.split(" ").map((n) => n[0]).join("").toUpperCase()
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => { onToggle(a.id); setSearch("") }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-xs hover:bg-secondary"
                  >
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                      {initials}
                    </div>
                    <span className="flex-1 text-left">{a.name}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                  </button>
                )
              })
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

function SubtaskList({
  subtasks,
  onToggle,
  onAdd,
}: {
  subtasks: Subtask[]
  onToggle: (subtaskId: string) => void
  onAdd: () => void
}) {
  const done = subtasks.filter((s) => s.completed).length
  const pct = subtasks.length > 0 ? (done / subtasks.length) * 100 : 0

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <ListTodo className="h-4 w-4 text-muted-foreground" />
          Subtasks
          <span className="text-muted-foreground">
            ({done}/{subtasks.length})
          </span>
        </div>
        <Button variant="ghost" size="sm" className="h-6 text-xs text-muted-foreground" onClick={onAdd}>
          <Plus className="h-3 w-3" /> Add
        </Button>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-status-done transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="space-y-0.5">
        {subtasks.map((st) => (
          <div key={st.id} className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-secondary">
            <button className="flex-shrink-0" onClick={() => onToggle(st.id)} type="button">
              {st.completed ? (
                <CheckCircle2 className="h-4 w-4 text-status-done" />
              ) : (
                <Circle className="h-4 w-4 text-muted-foreground/50 group-hover:text-muted-foreground" />
              )}
            </button>
            <span className={cn("flex-1 text-sm", st.completed ? "text-muted-foreground line-through" : "text-foreground")}>
              {st.title}
            </span>
            {st.assignee && (
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-accent-foreground">
                {st.assignee[0]}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function CommentSection({
  comments,
  newComment,
  setNewComment,
  onSubmitComment,
  isSubmitting,
}: {
  comments: { id: string; author: string; text: string; time: string }[]
  newComment: string
  setNewComment: (value: string) => void
  onSubmitComment: () => void
  isSubmitting: boolean
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
        <MessageSquare className="h-4 w-4 text-muted-foreground" />
        Activity
      </div>
      <div className="rounded-lg border border-border bg-surface-raised p-3">
        <Textarea
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Write a comment..."
          className="min-h-[68px] border-0 px-0 py-0 shadow-none focus-visible:ring-0"
        />
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground" type="button"><Bold className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground" type="button"><Italic className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground" type="button"><List className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground" type="button"><AtSign className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground" type="button"><Smile className="h-3.5 w-3.5" /></button>
            <button className="rounded p-1 text-muted-foreground/50 transition-colors hover:bg-secondary hover:text-muted-foreground" type="button"><Paperclip className="h-3.5 w-3.5" /></button>
          </div>
          <Button size="sm" className="h-7 gap-1 rounded-md px-3 text-xs" onClick={onSubmitComment} disabled={!newComment.trim() || isSubmitting}>
            <Send className="h-3 w-3" /> Comment
          </Button>
        </div>
      </div>
      <div className="space-y-4">
        {comments.map((c) => (
          <div key={c.id} className="flex gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
              {c.author.split(" ").map((n) => n[0]).join("")}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">{c.author}</span>
                <span className="text-xs text-muted-foreground">{c.time}</span>
              </div>
              <p className="mt-0.5 text-sm leading-relaxed text-foreground/80">{c.text}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function TaskDetailModal({
  task,
  isOpen,
  onClose,
  onDelete,
  availableStatuses = [],
  availableAssignees = [],
  projectId,
  taskPriorities = [],
}: TaskDetailModalProps) {
  const updateTask = useUpdateTask(projectId)
  const addComment = useAddComment(projectId)
  const [activeTab, setActiveTab] = useState<"subtasks" | "activity">("subtasks")
  const [newComment, setNewComment] = useState("")
  const [saving, setSaving] = useState(false)
  const [showDescriptionEditor, setShowDescriptionEditor] = useState(false)
  const [showTagsEditor, setShowTagsEditor] = useState(false)
  const [descriptionDraft, setDescriptionDraft] = useState("")
  const [tagsDraft, setTagsDraft] = useState("")
  const [showSubtaskDialog, setShowSubtaskDialog] = useState(false)
  const [subtaskTitleInput, setSubtaskTitleInput] = useState("")
  const [showTitleDialog, setShowTitleDialog] = useState(false)
  const [titleEditDraft, setTitleEditDraft] = useState("")
  const [showTimeDialog, setShowTimeDialog] = useState(false)
  const [timeSpentDraft, setTimeSpentDraft] = useState("")
  const [timeEstimateDraft, setTimeEstimateDraft] = useState("")

  const hydrateTask = useCallback((incoming: RawTask | null) => {
    if (!incoming) return null
    const parsed = parseTaskMeta(incoming.description)
    return {
      ...incoming,
      description: parsed.description,
      tags: incoming.tags?.length ? incoming.tags : parsed.meta.tags,
      estimatedHours: incoming.estimatedHours ?? parsed.meta.estimatedHours,
      actualHours: incoming.actualHours ?? parsed.meta.actualHours,
      metaSubtasks: parsed.meta.subtasks,
    }
  }, [])

  const [localTask, setLocalTask] = useState<(RawTask & { metaSubtasks: Subtask[] }) | null>(() => hydrateTask(task))
  const [taskMeta, setTaskMeta] = useState<TaskMeta>({ tags: [], estimatedHours: null, actualHours: null, subtasks: [] })

  const copyTaskLink = useCallback(() => {
    if (!localTask?.id) return
    const url = `${window.location.origin}/projects/${projectId}?task=${localTask.id}`
    if (!navigator.clipboard) {
      toast.error("Clipboard not available")
      return
    }
    navigator.clipboard.writeText(url).then(
      () => toast.success("Task link copied to clipboard"),
      () => toast.error("Could not copy link"),
    )
  }, [projectId, localTask?.id])

  useEffect(() => {
    const hydrated = hydrateTask(task)
    setLocalTask(hydrated)
    setTaskMeta({
      tags: hydrated?.tags ?? [],
      estimatedHours: hydrated?.estimatedHours ?? null,
      actualHours: hydrated?.actualHours ?? null,
      subtasks: hydrated?.metaSubtasks ?? [],
    })
  }, [task, hydrateTask])

  const effectiveStatuses = useMemo(
    () =>
      availableStatuses.length > 0
        ? availableStatuses
        : [
            { id: "TODO", label: "TO DO" },
            { id: "IN_PROGRESS", label: "IN PROGRESS" },
            { id: "REVIEW", label: "IN REVIEW" },
            { id: "COMPLETED", label: "DONE" },
            { id: "CANCELLED", label: "CLOSED" },
          ],
    [availableStatuses],
  )

  const save = useCallback(
    (patch: {
      title?: string
      description?: string
      status?: string
      priority?: string
      dueDate?: string | null
      assignedUserIds?: string[]
      taskMeta?: TaskMeta
    }) => {
      if (!localTask) return
      setSaving(true)
      setLocalTask((prev) => (prev ? { ...prev, ...patch } : prev))

      const nextDescriptionBase = patch.description !== undefined ? patch.description : localTask.description ?? ""
      const nextMeta = patch.taskMeta ?? taskMeta
      const apiPatch: Record<string, any> = {}

      if (patch.title !== undefined) apiPatch.title = patch.title
      if (patch.description !== undefined || patch.taskMeta !== undefined) {
        apiPatch.description = buildDescriptionWithMeta(nextDescriptionBase, nextMeta)
      }
      if (patch.status !== undefined) apiPatch.status = patch.status
      if (patch.priority !== undefined) apiPatch.priority = patch.priority.toUpperCase()
      if ("dueDate" in patch) apiPatch.dueDate = patch.dueDate || null
      if (patch.assignedUserIds !== undefined) apiPatch.assignedUserIds = patch.assignedUserIds
      if (patch.taskMeta !== undefined) setTaskMeta(patch.taskMeta)

      updateTask.mutate(
        { taskId: localTask.id, data: apiPatch },
        {
          onSuccess: () => setSaving(false),
          onError: () => {
            setSaving(false)
            setLocalTask(hydrateTask(task))
          },
        },
      )
    },
    [hydrateTask, localTask, task, taskMeta, updateTask],
  )

  if (!localTask) return null

  const currentAssignees = (localTask.users ?? []).map((u) => ({
    id: u.user.id,
    name: `${u.user.firstName} ${u.user.lastName}`.trim(),
  }))
  const currentAssigneeIds = currentAssignees.map((u) => u.id)
  const comments = (localTask.comments ?? []).map((c) => ({
    id: c.id,
    author: getCommentAuthorName(c.user),
    text: getCommentMessage(c),
    time: fmtTime(c.timestamp ?? c.createdAt),
    parentCommentId: c.parentCommentId,
  }))
  const topLevelComments = comments.filter((c) => !c.parentCommentId)
  const estimateValue = localTask.estimatedHours != null ? `${localTask.estimatedHours}` : ""
  const trackedValue = localTask.actualHours != null ? `${localTask.actualHours}` : ""

  const submitComment = () => {
    const trimmed = newComment.trim()
    if (!trimmed) return
    if (trimmed.length > LIMITS.BODY) {
      toast.error(`Comment must be at most ${LIMITS.BODY} characters`)
      return
    }
    addComment.mutate(
      { taskId: localTask.id, content: trimmed },
      { onSuccess: () => setNewComment("") },
    )
  }

  const updateTags = (value: string) => {
    const nextTags = value
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean)

    for (const tag of nextTags) {
      if (tag.length > LIMITS.TINY) {
        toast.error(`Each tag must be at most ${LIMITS.TINY} characters`)
        return
      }
    }
    if (nextTags.length > 20) {
      toast.error("At most 20 tags are allowed")
      return
    }

    setLocalTask((prev) => (prev ? { ...prev, tags: nextTags } : prev))
    save({ taskMeta: { ...taskMeta, tags: nextTags } })
  }

  const toggleAssignee = (userId: string) => {
    const nextIds = currentAssigneeIds.includes(userId)
      ? currentAssigneeIds.filter((id) => id !== userId)
      : [...currentAssigneeIds, userId]
    const nextUsers = nextIds
      .map((id) => {
        const option = availableAssignees.find((a) => a.id === id)
        if (!option) return null
        const [firstName, ...rest] = option.name.split(" ")
        return { user: { id, firstName: firstName || option.name, lastName: rest.join(" ") } }
      })
      .filter(Boolean) as { user: { firstName: string; lastName: string; id: string } }[]

    setLocalTask((prev) =>
      prev
        ? {
            ...prev,
            users: nextUsers,
            assignees: nextUsers.map((u) => `${u.user.firstName} ${u.user.lastName}`.trim()),
          }
        : prev,
    )
    save({ assignedUserIds: nextIds })
  }

  const toggleSubtask = (subtaskId: string) => {
    const nextSubtasks = taskMeta.subtasks.map((s) => (s.id === subtaskId ? { ...s, completed: !s.completed } : s))
    setTaskMeta((prev) => ({ ...prev, subtasks: nextSubtasks }))
    save({ taskMeta: { ...taskMeta, subtasks: nextSubtasks } })
  }

  const addSubtask = () => {
    setSubtaskTitleInput("")
    setShowSubtaskDialog(true)
  }

  const confirmAddSubtask = () => {
    if (!subtaskTitleInput.trim()) return
    const nextSubtasks = [
      ...taskMeta.subtasks,
      { id: crypto.randomUUID(), title: subtaskTitleInput.trim(), completed: false },
    ]
    setTaskMeta((prev) => ({ ...prev, subtasks: nextSubtasks }))
    save({ taskMeta: { ...taskMeta, subtasks: nextSubtasks } })
    setShowSubtaskDialog(false)
  }

  const confirmTitleEdit = () => {
    const next = titleEditDraft.trim()
    if (!next || !localTask || next === localTask.title) {
      setShowTitleDialog(false)
      return
    }
    setLocalTask((prev) => (prev ? { ...prev, title: next } : prev))
    save({ title: next })
    setShowTitleDialog(false)
  }

  const confirmTimeTracking = () => {
    const spentNumber =
      timeSpentDraft.trim() === "" ? taskMeta.actualHours : Number(timeSpentDraft)
    const estimateNumber =
      timeEstimateDraft.trim() === "" ? taskMeta.estimatedHours : Number(timeEstimateDraft)
    if (
      (timeSpentDraft.trim() !== "" && Number.isNaN(spentNumber)) ||
      (timeEstimateDraft.trim() !== "" && Number.isNaN(estimateNumber))
    ) {
      return
    }
    save({
      taskMeta: {
        ...taskMeta,
        actualHours: spentNumber == null || timeSpentDraft.trim() === "" ? taskMeta.actualHours : Number(spentNumber),
        estimatedHours:
          estimateNumber == null || timeEstimateDraft.trim() === ""
            ? taskMeta.estimatedHours
            : Number(estimateNumber),
      },
    })
    setShowTimeDialog(false)
  }

  const openDescriptionEditor = () => {
    setDescriptionDraft(localTask.description ?? "")
    setShowDescriptionEditor(true)
  }

  const openTagsEditor = () => {
    setTagsDraft((localTask.tags ?? []).join(", "))
    setShowTagsEditor(true)
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent
        showCloseButton={false}
        data-task-detail-modal="true"
        className="flex h-[82vh] max-h-[90vh] w-full max-w-[900px] flex-col gap-0 overflow-hidden rounded-xl border border-border bg-card p-0 shadow-2xl sm:flex-row"
      >
        <DialogTitle className="sr-only">{localTask.title}</DialogTitle>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="flex items-center gap-2 border-b border-border px-5 py-2.5">
            <StatusBadge currentValue={localTask.status} availableStatuses={effectiveStatuses} onChange={(status) => save({ status })} />
            <div className="ml-auto flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" aria-label="Share task" onClick={copyTaskLink}><Share2 className="h-4 w-4" /></Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" aria-label="More options"><MoreHorizontal className="h-4 w-4" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={copyTaskLink}>
                    <Link2 className="mr-2 h-4 w-4" /> Copy link
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => { if (localTask?.id) onDelete(localTask.id) }}
                  >
                    <Trash2 className="mr-2 h-4 w-4" /> Delete task
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-5 pt-3 text-xs text-muted-foreground">
            <span>Project</span>
            <ChevronRight className="h-3 w-3" />
            <span>Task</span>
            <ChevronRight className="h-3 w-3" />
            <span className="font-medium text-foreground">{localTask.id.slice(0, 8)}</span>
          </div>

          <div className="px-5 pt-3 pb-2">
            <h1
              className="cursor-text text-xl font-bold leading-tight text-foreground"
              onDoubleClick={() => {
                setTitleEditDraft(localTask.title)
                setShowTitleDialog(true)
              }}
            >
              {localTask.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 px-5 pb-4">
            {(localTask.tags ?? []).map((tag) => (
              <Badge key={tag} variant="secondary" className="rounded-md px-2 py-0.5 text-[11px] font-medium">
                <Tag className="mr-1 h-3 w-3" />
                {tag}
              </Badge>
            ))}
            <button
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              onClick={openTagsEditor}
              type="button"
            >
              <Plus className="h-3 w-3" /> Add tag
            </button>
          </div>

          <div className="border-t border-border px-5 py-3.5">
            <p
              className="cursor-text text-sm leading-relaxed text-foreground/80"
              onDoubleClick={openDescriptionEditor}
            >
              {localTask.description || "No description"}
            </p>
          </div>

          <div className="border-t border-border">
            <div className="flex gap-0 px-5">
              <button
                onClick={() => setActiveTab("subtasks")}
                className={cn("relative px-4 py-2.5 text-xs font-semibold transition-colors", activeTab === "subtasks" ? "text-primary" : "text-muted-foreground hover:text-foreground")}
                type="button"
              >
                <span className="flex items-center gap-1.5">
                  <ListTodo className="h-3.5 w-3.5" /> Subtasks
                  <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px]">{taskMeta.subtasks.length}</span>
                </span>
                {activeTab === "subtasks" && <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-primary" />}
              </button>
              <button
                onClick={() => setActiveTab("activity")}
                className={cn("relative px-4 py-2.5 text-xs font-semibold transition-colors", activeTab === "activity" ? "text-primary" : "text-muted-foreground hover:text-foreground")}
                type="button"
              >
                <span className="flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5" /> Activity
                  <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px]">{topLevelComments.length}</span>
                </span>
                {activeTab === "activity" && <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-primary" />}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {activeTab === "subtasks" ? (
              <SubtaskList subtasks={taskMeta.subtasks} onToggle={toggleSubtask} onAdd={addSubtask} />
            ) : (
              <CommentSection
                comments={topLevelComments}
                newComment={newComment}
                setNewComment={setNewComment}
                onSubmitComment={submitComment}
                isSubmitting={addComment.isPending}
              />
            )}
          </div>
        </div>

        <div className="relative w-full border-t border-border bg-surface-sunken sm:w-[260px] sm:border-l sm:border-t-0">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
            aria-label="Close"
          >
            ✕
          </button>
          <div className="space-y-4 p-4 pt-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Details</h3>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <User className="h-3.5 w-3.5" /> Assignees
              </label>
              <AssigneePicker assignees={currentAssignees} availableAssignees={availableAssignees} onToggle={toggleAssignee} />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Flag className="h-3.5 w-3.5" /> Priority
              </label>
              <PriorityFlag value={localTask.priority} onChange={(priority) => save({ priority })} taskPriorities={taskPriorities} />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="task-due-date" className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" /> Due date
              </label>
              <Input
                id="task-due-date"
                type="date"
                value={toDateInputValue(localTask.dueDate)}
                onChange={(e) => save({ dueDate: toApiDueDate(e.target.value) })}
                className="bg-surface-raised border-border text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" /> Time tracking
              </label>
              <button
                type="button"
                className="w-full rounded-md border border-border bg-surface-raised px-2.5 py-2 text-left"
                onClick={() => {
                  setTimeSpentDraft(trackedValue)
                  setTimeEstimateDraft(estimateValue)
                  setShowTimeDialog(true)
                }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Spent</span>
                  <span className="font-mono font-semibold text-foreground">
                    {taskMeta.actualHours != null ? `${taskMeta.actualHours}h` : "0h"}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-status-in-progress"
                    style={{ width:
                        taskMeta.estimatedHours && taskMeta.estimatedHours > 0 && taskMeta.actualHours != null
                          ? `${Math.min(100, (taskMeta.actualHours / taskMeta.estimatedHours) * 100)}%`
                          : "0%",
                    }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Estimate</span>
                  <span className="font-mono text-muted-foreground">
                    {taskMeta.estimatedHours != null ? `${taskMeta.estimatedHours}h` : "0h"}
                  </span>
                </div>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Eye className="h-3.5 w-3.5" /> Watchers
              </label>
              <span className="text-xs font-medium text-foreground">{Math.max(1, currentAssignees.length)} people</span>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Paperclip className="h-3.5 w-3.5" /> Attachments
              </label>
              <button className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-muted-foreground/30 bg-surface-raised px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary" type="button">
                <Plus className="h-3.5 w-3.5" /> Add attachment
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link2 className="h-3.5 w-3.5" /> Dependencies
              </label>
              <button className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-muted-foreground/30 bg-surface-raised px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary" type="button">
                <Plus className="h-3.5 w-3.5" /> Add dependency
              </button>
            </div>

            <div className="border-t border-border pt-3">
              <p className="text-[10px] text-muted-foreground">Created {fmtDate(localTask.createdAt) ?? "N/A"}</p>
            </div>
          </div>
        </div>
      </DialogContent>

      <Dialog open={showDescriptionEditor} onOpenChange={setShowDescriptionEditor}>
        <DialogContent className="max-w-lg bg-card">
          <DialogTitle>Edit Description</DialogTitle>
          <div className="space-y-3">
            <Textarea
              value={descriptionDraft}
              onChange={(e) => setDescriptionDraft(e.target.value)}
              className="min-h-[180px] resize-y"
              placeholder="Write task description..."
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowDescriptionEditor(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (descriptionDraft.length > LIMITS.BODY) {
                    toast.error(`Description must be at most ${LIMITS.BODY} characters`)
                    return
                  }
                  setLocalTask((prev) => (prev ? { ...prev, description: descriptionDraft } : prev))
                  save({ description: descriptionDraft })
                  setShowDescriptionEditor(false)
                }}
              >
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showTagsEditor} onOpenChange={setShowTagsEditor}>
        <DialogContent className="max-w-md bg-card">
          <DialogTitle>Edit Tags</DialogTitle>
          <div className="space-y-3">
            <Input
              value={tagsDraft}
              onChange={(e) => setTagsDraft(e.target.value)}
              placeholder="tag1, tag2, tag3"
            />
            <p className="text-xs text-muted-foreground">Separate tags with commas.</p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowTagsEditor(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  updateTags(tagsDraft)
                  setShowTagsEditor(false)
                }}
              >
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showSubtaskDialog} onOpenChange={setShowSubtaskDialog}>
        <DialogContent className="max-w-md bg-card">
          <DialogTitle>Add subtask</DialogTitle>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="subtask-title">Title</Label>
              <Input
                id="subtask-title"
                value={subtaskTitleInput}
                onChange={(e) => setSubtaskTitleInput(e.target.value)}
                placeholder="Subtask title"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    confirmAddSubtask()
                  }
                }}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowSubtaskDialog(false)}>
                Cancel
              </Button>
              <Button onClick={confirmAddSubtask} disabled={!subtaskTitleInput.trim()}>
                Add
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showTitleDialog} onOpenChange={setShowTitleDialog}>
        <DialogContent className="max-w-md bg-card">
          <DialogTitle>Edit task title</DialogTitle>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="task-title-edit">Title</Label>
              <Input
                id="task-title-edit"
                value={titleEditDraft}
                onChange={(e) => setTitleEditDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    confirmTitleEdit()
                  }
                }}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowTitleDialog(false)}>
                Cancel
              </Button>
              <Button onClick={confirmTitleEdit} disabled={!titleEditDraft.trim()}>
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showTimeDialog} onOpenChange={setShowTimeDialog}>
        <DialogContent className="max-w-md bg-card">
          <DialogTitle>Time tracking</DialogTitle>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="time-spent">Spent hours</Label>
              <Input
                id="time-spent"
                type="number"
                min={0}
                step="0.25"
                value={timeSpentDraft}
                onChange={(e) => setTimeSpentDraft(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="time-estimate">Estimate hours</Label>
              <Input
                id="time-estimate"
                type="number"
                min={0}
                step="0.25"
                value={timeEstimateDraft}
                onChange={(e) => setTimeEstimateDraft(e.target.value)}
              />
            </div>
            <p className="text-xs text-muted-foreground">Leave a field empty to keep the current value.</p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowTimeDialog(false)}>
                Cancel
              </Button>
              <Button onClick={confirmTimeTracking}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}
