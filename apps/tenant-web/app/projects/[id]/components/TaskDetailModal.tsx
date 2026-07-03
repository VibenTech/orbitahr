"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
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
  UserPlus,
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
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { Switch } from "@/components/ui/switch"
import { useTranslation } from "react-i18next"

interface RawTask {
  id: string
  title: string
  description?: string | null
  status: string
  priority: string
  dueDate?: string | null
  assignees?: string[]
  assignedUserIds?: string[]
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
  subtasks?: any[]
  relationships?: any[]
  createdAt?: string
  version: number
  lockedForBilling: boolean
  requiresManagerApproval: boolean
}

interface TaskDetailModalProps {
  task: RawTask | null
  isOpen: boolean
  onClose: () => void
  onDelete: (taskId: string) => void
  availableStatuses?: { id: string; label: string }[]
  availableAssignees?: { id: string; name: string; activeTaskCount?: number }[]
  projectId: string
  taskPriorities?: TaskPriorityConfig[]
}

interface Subtask {
  id: string
  title: string
  completed: boolean
  assignee?: string
}

type TaskStatusUi = "todo" | "in-progress" | "review" | "done" | "closed"
type TaskPriorityUi = "urgent" | "high" | "normal" | "low"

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
  disabled,
}: {
  currentValue: string
  availableStatuses: { id: string; label: string }[]
  onChange: (status: string) => void
  disabled?: boolean
}) {
  const statusUi = mapStatusToUi(currentValue)
  const cfg = statusConfig[statusUi]

  return (
    <Select value={currentValue} onValueChange={onChange} disabled={disabled}>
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
  availableAssignees: { id: string; name: string; activeTaskCount?: number }[]
  onToggle: (userId: string) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const assigneeIds = new Set(assignees.map((a) => a.id))
  const filtered = availableAssignees.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {assignees.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-1.5">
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

      <DropdownMenu open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSearch("") }}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="w-full flex items-center justify-between rounded-md border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground h-8 shadow-none"
          >
            <span className="flex items-center gap-1.5">
              <UserPlus className="h-3.5 w-3.5" />
              Assign user
            </span>
            <ChevronDown className="h-3 w-3 opacity-50" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="p-0 w-[248px] bg-card border border-border rounded-xl shadow-lg" align="start" sideOffset={4}>
          <div className="border-b border-border p-2">
            <Input
              placeholder={t("projects.components.task.search_members")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-7 text-xs border border-border bg-background"
              autoFocus
              onKeyDown={(e) => e.stopPropagation()}
            />
          </div>
          <div className="max-h-48 overflow-y-auto py-1 bg-card">
            {filtered.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">{t("projects.components.task.no_members")}</p>
            ) : (
              filtered.map((a) => {
                const isSelected = assigneeIds.has(a.id)
                const initials = a.name.split(" ").map((n) => n[0]).join("").toUpperCase()
                return (
                  <DropdownMenuItem
                    key={a.id}
                    onSelect={(e) => {
                      e.preventDefault()
                      onToggle(a.id)
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-xs hover:bg-muted cursor-pointer focus:bg-muted focus:text-foreground"
                  >
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                      {initials}
                    </div>
                    <div className="flex flex-1 flex-col items-start min-w-0">
                      <span className="truncate text-left text-foreground font-medium">{a.name}</span>
                      {a.activeTaskCount !== undefined && (
                        <span className={cn(
                          "text-[9px] font-medium",
                          a.activeTaskCount > 5 ? "text-red-500" : "text-blue-500"
                        )}>
                          {a.activeTaskCount} active
                        </span>
                      )}
                    </div>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                  </DropdownMenuItem>
                )
              })
            )}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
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
  const { t } = useTranslation()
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
          placeholder={t("projects.components.task.comment_placeholder")}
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
  const { t } = useTranslation()
  const user = useUser()
  const updateTask = useUpdateTask(projectId)
  const addComment = useAddComment(projectId)

  const hasPermission = useHasPermission()
  const isManagerPlus = hasPermission("projects:edit")

  const [activeTab, setActiveTab] = useState<"subtasks" | "activity">("subtasks")
  const [newComment, setNewComment] = useState("")
  const [saving, setSaving] = useState(false)
  const [isEditingDescription, setIsEditingDescription] = useState(false)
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
    return {
      ...incoming,
      tags: incoming.tags || [],
      subtasks: Array.isArray(incoming.subtasks) ? incoming.subtasks : [],
      version: incoming.version ?? 1,
      lockedForBilling: !!incoming.lockedForBilling,
      requiresManagerApproval: !!incoming.requiresManagerApproval,
      assignedUserIds: incoming.assignedUserIds || (incoming.users ?? []).map(u => u.user.id),
    }
  }, [])

  const [localTask, setLocalTask] = useState<RawTask | null>(() => hydrateTask(task))

  useEffect(() => {
    setLocalTask(hydrateTask(task))
  }, [task, hydrateTask])

  const copyTaskLink = useCallback(() => {
    if (!localTask?.id) return
    const url = `${window.location.origin}/projects/${projectId}?task=${localTask.id}`
    if (!navigator.clipboard) {
      toast.error(t("projects.components.task.clipboard_unavailable"))
      return
    }
    navigator.clipboard.writeText(url).then(
      () => toast.success(t("projects.components.task.link_copied")),
      () => toast.error(t("projects.components.task.link_copy_failed")),
    )
  }, [projectId, localTask?.id, t])

  const save = useCallback(
    (patch: Partial<RawTask>) => {
      if (!localTask) return
      setSaving(true)
      setLocalTask((prev) => (prev ? { ...prev, ...patch } : prev))

      const apiPatch: any = { ...patch, version: localTask.version }
      if (patch.priority) apiPatch.priority = patch.priority.toUpperCase()
      if ("dueDate" in patch) apiPatch.dueDate = patch.dueDate || null

      updateTask.mutate(
        { taskId: localTask.id, data: apiPatch },
        {
          onSuccess: (res: any) => {
            setSaving(false)
            if (res.data) setLocalTask(hydrateTask(res.data))
          },
          onError: (err: any) => {
            setSaving(false)
            setLocalTask(hydrateTask(task))
            toast.error(err.message || t("projects.components.task.save_failed"))
          },
        },
      )
    },
    [hydrateTask, localTask, task, updateTask, t],
  )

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

  const currentAssignees = useMemo(() => {
    if (!localTask) return []
    // If we have assignedUserIds from a recent local patch, use those to find names in availableAssignees.
    // This ensures optimistic updates are immediately visible in the modal.
    if (localTask.assignedUserIds) {
      return localTask.assignedUserIds.map((id) => {
        const found = availableAssignees.find((a) => a.id === id)
        return {
          id,
          name: found ? found.name : "Unknown User",
        }
      })
    }

    // Otherwise fallback to the 'users' relation from the backend
    return (localTask.users ?? []).map((u) => ({
      id: u.user.id,
      name: `${u.user.firstName} ${u.user.lastName}`.trim(),
    }))
  }, [localTask, availableAssignees])

  const currentAssigneeIds = useMemo(() => currentAssignees.map((u) => u.id), [currentAssignees])
  
  const comments = (!localTask ? [] : localTask.comments ?? []).map((c) => ({
    id: c.id,
    author: getCommentAuthorName(c.user),
    text: getCommentMessage(c),
    time: fmtTime(c.timestamp ?? c.createdAt),
    parentCommentId: c.parentCommentId,
  }))
  const topLevelComments = comments.filter((c) => !c.parentCommentId)

  const submitComment = () => {
    if (!localTask) return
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
    save({ tags: nextTags })
  }

  const toggleAssignee = (userId: string) => {
    const nextIds = currentAssigneeIds.includes(userId)
      ? currentAssigneeIds.filter((id) => id !== userId)
      : [...currentAssigneeIds, userId]
    save({ assignedUserIds: nextIds })
  }

  const toggleSubtask = (subtaskId: string) => {
    if (!localTask) return
    const nextSubtasks = localTask.subtasks?.map((s) => (s.id === subtaskId ? { ...s, completed: !s.completed } : s))
    save({ subtasks: nextSubtasks })
  }

  const confirmAddSubtask = () => {
    if (!localTask) return
    if (!subtaskTitleInput.trim()) return
    const nextSubtasks = [
      ...(localTask.subtasks || []),
      { id: crypto.randomUUID(), title: subtaskTitleInput.trim(), completed: false },
    ]
    save({ subtasks: nextSubtasks })
    setShowSubtaskDialog(false)
  }

  const confirmTitleEdit = () => {
    if (!localTask) return
    const next = titleEditDraft.trim()
    if (!next || next === localTask.title) {
      setShowTitleDialog(false)
      return
    }
    save({ title: next })
    setShowTitleDialog(false)
  }

  const confirmTimeTracking = () => {
    if (!localTask) return
    const spentNumber = timeSpentDraft.trim() === "" ? localTask.actualHours : Number(timeSpentDraft)
    const estimateNumber = timeEstimateDraft.trim() === "" ? localTask.estimatedHours : Number(timeEstimateDraft)
    if (Number.isNaN(spentNumber) || Number.isNaN(estimateNumber)) return
    save({ actualHours: spentNumber, estimatedHours: estimateNumber })
    setShowTimeDialog(false)
  }

  if (!localTask) return null
  return (
    <Sheet open={isOpen} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <SheetContent
        className="w-full sm:max-w-[850px] p-0 flex flex-col sm:flex-row gap-0 overflow-hidden bg-card border-l border-border h-full shadow-2xl"
      >
        <SheetTitle className="sr-only">{localTask.title}</SheetTitle>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="flex items-center gap-2 border-b border-border px-5 py-2.5">
            <StatusBadge
              currentValue={localTask.status}
              availableStatuses={effectiveStatuses}
              onChange={(status) => save({ status })}
              disabled={localTask.requiresManagerApproval && !isManagerPlus}
            />
            {saving && <span className="text-[10px] text-muted-foreground animate-pulse">{t("projects.components.task.saving")}</span>}
            <div className="ml-auto flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={copyTaskLink}><Share2 className="h-4 w-4" /></Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground"><MoreHorizontal className="h-4 w-4" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={copyTaskLink}><Link2 className="mr-2 h-4 w-4" /> Copy link</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive" onClick={() => onDelete(localTask.id)}><Trash2 className="mr-2 h-4 w-4" /> Delete task</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="px-5 pt-6 pb-2">
            <h1 className="cursor-pointer text-xl font-bold leading-tight" onDoubleClick={() => { setTitleEditDraft(localTask.title); setShowTitleDialog(true) }}>
              {localTask.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 px-5 pb-4">
            {(localTask.tags ?? []).map((tag) => (
              <Badge key={tag} variant="secondary" className="rounded-md px-2 py-0.5 text-[11px]">
                <Tag className="mr-1 h-3 w-3" />{tag}
              </Badge>
            ))}
            <button className="text-[11px] text-muted-foreground hover:text-foreground" onClick={() => { setTagsDraft((localTask.tags ?? []).join(", ")); setShowTagsEditor(true) }}>
              <Plus className="h-3 w-3 inline mr-1" />Add tag
            </button>
          </div>

          <div className="border-t border-border px-5 py-4 min-h-[100px]">
            {isEditingDescription ? (
              <div className="space-y-2">
                <Textarea
                  value={descriptionDraft}
                  onChange={(e) => setDescriptionDraft(e.target.value)}
                  placeholder="Add a detailed description..."
                  className="min-h-[120px] text-sm leading-relaxed border border-border bg-background focus-visible:ring-1 focus-visible:ring-primary w-full resize-none p-2 rounded-md shadow-none"
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 text-xs px-3 text-muted-foreground hover:text-foreground"
                    onClick={() => setIsEditingDescription(false)}
                  >
                    {t("projects.page.cancel")}
                  </Button>
                  <Button
                    size="sm"
                    className="h-8 text-xs px-3"
                    onClick={() => {
                      save({ description: descriptionDraft.trim() || null })
                      setIsEditingDescription(false)
                    }}
                  >
                    {t("projects.page.save")}
                  </Button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => {
                  setDescriptionDraft(localTask.description ?? "")
                  setIsEditingDescription(true)
                }}
                className="group cursor-pointer rounded-md border border-transparent hover:border-border/30 hover:bg-muted/10 p-2 -m-2 transition-all min-h-[60px]"
              >
                {localTask.description ? (
                  <p className="text-sm leading-relaxed text-foreground/80 whitespace-pre-wrap">
                    {localTask.description}
                  </p>
                ) : (
                  <p className="text-sm leading-relaxed text-muted-foreground italic">
                    Click to add a description...
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-border">
            <div className="flex gap-4 px-5 border-b border-border/50">
              <button onClick={() => setActiveTab("subtasks")} className={cn("px-2 py-3 text-xs font-semibold border-b-2 transition-all", activeTab === "subtasks" ? "border-primary text-primary" : "border-transparent text-muted-foreground")}>
                Subtasks ({localTask.subtasks?.length || 0})
              </button>
              <button onClick={() => setActiveTab("activity")} className={cn("px-2 py-3 text-xs font-semibold border-b-2 transition-all", activeTab === "activity" ? "border-primary text-primary" : "border-transparent text-muted-foreground")}>
                Activity ({comments.length})
              </button>
            </div>
            
            <div className="p-5">
              {activeTab === "subtasks" ? (
                <SubtaskList subtasks={localTask.subtasks || []} onToggle={toggleSubtask} onAdd={() => { setSubtaskTitleInput(""); setShowSubtaskDialog(true) }} />
              ) : (
                <CommentSection comments={topLevelComments} newComment={newComment} setNewComment={setNewComment} onSubmitComment={submitComment} isSubmitting={addComment.isPending} />
              )}
            </div>
          </div>
        </div>

        <div className="w-full border-t border-border bg-muted/30 sm:w-[280px] sm:border-l sm:border-t-0 p-4 space-y-6">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t("projects.components.task.assignees")}</Label>
              <AssigneePicker assignees={currentAssignees} availableAssignees={availableAssignees} onToggle={toggleAssignee} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t("projects.components.task.priority")}</Label>
              <PriorityFlag value={localTask.priority} onChange={(priority) => save({ priority })} taskPriorities={taskPriorities} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t("projects.components.task.due_date")}</Label>
              <Input type="date" value={toDateInputValue(localTask.dueDate)} onChange={(e) => save({ dueDate: toApiDueDate(e.target.value) })} className="h-8 text-xs" />
            </div>
          </div>

          <div className="pt-4 border-t border-border space-y-4">
            {isManagerPlus && (
              <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-[11px] font-bold text-primary/80">{t("projects.components.task.manager_approval")}</Label>
                    <p className="text-[9px] text-muted-foreground">{t("projects.components.task.manager_approval_hint")}</p>
                  </div>
                  <Switch checked={localTask.requiresManagerApproval} onCheckedChange={(v) => save({ requiresManagerApproval: v })} />
                </div>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label className="text-[11px] font-bold text-primary/80">{t("projects.components.task.billing_lock")}</Label>
                    <p className="text-[9px] text-muted-foreground">{t("projects.components.task.billing_lock_hint")}</p>
                  </div>
                  <Switch checked={localTask.lockedForBilling} onCheckedChange={(v) => save({ lockedForBilling: v })} />
                </div>
              </div>
            )}
            
            <div className="text-[10px] text-muted-foreground flex flex-col gap-1">
              <span>Created: {fmtDate(localTask.createdAt)}</span>
              <span>Version: {localTask.version}</span>
              {localTask.lockedForBilling && <Badge variant="outline" className="w-fit text-[9px] text-red-500 border-red-200 bg-red-50">{t("projects.components.task.locked_billing")}</Badge>}
            </div>
          </div>
        </div>
      </SheetContent>


      <Dialog open={showTagsEditor} onOpenChange={setShowTagsEditor}>
        <DialogContent className="max-w-md">
          <DialogTitle>Edit Tags</DialogTitle>
          <Input value={tagsDraft} onChange={(e) => setTagsDraft(e.target.value)} placeholder={t("projects.components.task.tags_placeholder")} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowTagsEditor(false)}>{t("projects.page.cancel")}</Button>
            <Button onClick={() => { updateTags(tagsDraft); setShowTagsEditor(false) }}>{t("projects.page.save")}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showSubtaskDialog} onOpenChange={setShowSubtaskDialog}>
        <DialogContent className="max-w-md">
          <DialogTitle>Add Subtask</DialogTitle>
          <Input value={subtaskTitleInput} onChange={(e) => setSubtaskTitleInput(e.target.value)} placeholder={t("projects.components.task.subtask_placeholder")} autoFocus />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowSubtaskDialog(false)}>{t("projects.page.cancel")}</Button>
            <Button onClick={confirmAddSubtask}>{t("projects.page.create")}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showTitleDialog} onOpenChange={setShowTitleDialog}>
        <DialogContent className="max-w-md">
          <DialogTitle>Edit Title</DialogTitle>
          <Input value={titleEditDraft} onChange={(e) => setTitleEditDraft(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowTitleDialog(false)}>{t("projects.page.cancel")}</Button>
            <Button onClick={confirmTitleEdit}>{t("projects.page.save")}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </Sheet>
  )
}
