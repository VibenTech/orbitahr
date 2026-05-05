"use client"

import { useState, useEffect, useCallback } from "react"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Star, Share2, MoreHorizontal, Clock, CalendarIcon,
  MessageSquare, Paperclip, Trash2,
  Heart, Smile, Send, Loader2, Flag, User, Link2,
} from "lucide-react"
import { useUpdateTask, useAddComment } from "@/lib/hooks/use-tasks"
import { cn } from "@/lib/utils"

// ── Types ────────────────────────────────────────────────────────────────────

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
    parentCommentId?: string; reactions?: any[]
  }[]
  timeEstimate?: string | null
  trackedTime?: string | null
  estimatedHours?: number | null
  actualHours?: number | null
  tags?: string[]
  relationships?: any[]
  createdAt?: string
  updatedAt?: string
}

interface TaskDetailModalProps {
  task: RawTask | null
  isOpen: boolean
  onClose: () => void
  onDelete: (taskId: string) => void
  availableStatuses?: { id: string; label: string }[]
  availableAssignees?: { id: string; name: string }[]
  projectId: string
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const PRIORITY_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  urgent: { label: "Urgent", color: "text-red-600 bg-red-50 border-red-200",           dot: "bg-red-500" },
  high:   { label: "High",   color: "text-orange-600 bg-orange-50 border-orange-200",  dot: "bg-orange-400" },
  medium: { label: "Medium", color: "text-yellow-600 bg-yellow-50 border-yellow-200",  dot: "bg-yellow-400" },
  low:    { label: "Low",    color: "text-blue-600 bg-blue-50 border-blue-200",        dot: "bg-blue-400" },
  none:   { label: "None",   color: "text-gray-500 bg-gray-50 border-gray-200",        dot: "bg-gray-300" },
}

function getPriority(p: string) {
  return PRIORITY_CONFIG[(p || "none").toLowerCase()] ?? PRIORITY_CONFIG.none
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
    return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  } catch { return d }
}

function toDateInputValue(d?: string | null) {
  return d ? d.slice(0, 10) : ""
}

function toApiDueDate(dateOnly: string) {
  if (!dateOnly) return null
  // Persist a stable datetime to avoid timezone shifting on reload.
  return `${dateOnly}T12:00:00.000Z`
}

function fmtTime(ts?: string | null) {
  if (!ts) return "just now"
  try {
    return new Date(ts).toLocaleDateString("en-US", {
      month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true,
    })
  } catch { return ts }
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

function getCommentTimestamp(comment: { timestamp?: string; createdAt?: string }) {
  return comment.timestamp ?? comment.createdAt ?? null
}

const TASK_META_MARKER = "\n\n---task-meta---\n"

function parseTaskMeta(description?: string | null) {
  const raw = description ?? ""
  const markerIndex = raw.indexOf(TASK_META_MARKER)
  if (markerIndex === -1) {
    return {
      description: raw,
      meta: { tags: [] as string[], estimatedHours: null as number | null, actualHours: null as number | null },
    }
  }

  const visibleDescription = raw.slice(0, markerIndex)
  const metaRaw = raw.slice(markerIndex + TASK_META_MARKER.length).trim()

  try {
    const parsed = JSON.parse(metaRaw)
    return {
      description: visibleDescription,
      meta: {
        tags: Array.isArray(parsed.tags) ? parsed.tags.map((t: unknown) => String(t).trim()).filter(Boolean) : [],
        estimatedHours: typeof parsed.estimatedHours === "number" ? parsed.estimatedHours : null,
        actualHours: typeof parsed.actualHours === "number" ? parsed.actualHours : null,
      },
    }
  } catch {
    return {
      description: raw,
      meta: { tags: [] as string[], estimatedHours: null as number | null, actualHours: null as number | null },
    }
  }
}

function buildDescriptionWithMeta(description: string, meta: { tags: string[]; estimatedHours: number | null; actualHours: number | null }) {
  const normalizedDescription = description.trimEnd()
  const serializedMeta = JSON.stringify(meta)
  return `${normalizedDescription}${TASK_META_MARKER}${serializedMeta}`
}

// ── Inline editable title (single line) ──────────────────────────────────────

function InlineTitle({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]   = useState(value)

  useEffect(() => { setDraft(value) }, [value])

  const commit = () => {
    setEditing(false)
    if (draft.trim() && draft.trim() !== value.trim()) onSave(draft.trim())
  }

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit()
          if (e.key === "Escape") { setDraft(value); setEditing(false) }
        }}
        className="w-full text-2xl font-bold text-gray-900 dark:text-white bg-transparent border-b-2 border-blue-500 outline-none py-0.5"
      />
    )
  }

  return (
    <h2
      role="button"
      tabIndex={0}
      onClick={() => setEditing(true)}
      onKeyDown={(e) => e.key === "Enter" && setEditing(true)}
      className="text-2xl font-bold text-gray-900 dark:text-white cursor-text rounded px-1 py-0.5 -ml-1 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
    >
      {value || <span className="text-gray-400 font-normal italic">Untitled task</span>}
    </h2>
  )
}

// ── Inline editable description (multiline) ───────────────────────────────────

function InlineDescription({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft]   = useState(value)

  useEffect(() => { setDraft(value) }, [value])

  const commit = () => {
    setEditing(false)
    if (draft !== value) onSave(draft)
  }

  if (editing) {
    return (
      <div className="space-y-2">
        <textarea
          autoFocus
          value={draft}
          rows={5}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Escape") { setDraft(value); setEditing(false) }
          }}
          placeholder="Add a description..."
          className="w-full resize-none rounded-md border border-blue-400 bg-white dark:bg-gray-900 p-3 text-sm text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed"
        />
        <div className="flex gap-2">
          <Button size="sm" className="h-7 text-xs" onClick={commit}>Save</Button>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => { setDraft(value); setEditing(false) }}>
            Cancel
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => setEditing(true)}
      onKeyDown={(e) => e.key === "Enter" && setEditing(true)}
      className="min-h-15 cursor-text rounded-md border border-transparent hover:border-gray-200 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 p-3 transition-all"
    >
      {value
        ? <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">{value}</p>
        : <p className="text-sm text-gray-400 italic">No description provided — click to add</p>}
    </div>
  )
}

// ── Property row ──────────────────────────────────────────────────────────────

function PropRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-gray-100 dark:border-gray-800 last:border-0">
      <div className="flex items-center gap-2 w-28 shrink-0 text-xs text-gray-500 dark:text-gray-400 pt-0.5">
        {icon}
        <span>{label}</span>
      </div>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  )
}

// ── Status color dot ──────────────────────────────────────────────────────────

function StatusDot() {
  return <span className="w-2 h-2 rounded-full bg-yellow-400" />
}

// ── Main modal ────────────────────────────────────────────────────────────────

export function TaskDetailModal({
  task,
  isOpen,
  onClose,
  onDelete,
  availableStatuses,
  availableAssignees = [],
  projectId,
}: TaskDetailModalProps) {
  const updateTask = useUpdateTask(projectId)
  const addComment = useAddComment(projectId)

  const [localTask, setLocalTask] = useState<RawTask | null>(task)
  const [taskMeta, setTaskMeta] = useState<{ tags: string[]; estimatedHours: number | null; actualHours: number | null }>({
    tags: [],
    estimatedHours: null,
    actualHours: null,
  })
  const [newComment, setNewComment] = useState("")
  const [replyTo, setReplyTo]     = useState<{ id: string; user: string } | null>(null)
  const [replyText, setReplyText] = useState("")
  const [saving, setSaving]       = useState(false)

  // Sync from parent (SSE / cache refresh)
  useEffect(() => {
    if (task) {
      const parsed = parseTaskMeta(task.description)
      setLocalTask({
        ...task,
        description: parsed.description,
        tags: task.tags?.length ? task.tags : parsed.meta.tags,
        estimatedHours: task.estimatedHours ?? parsed.meta.estimatedHours,
        actualHours: task.actualHours ?? parsed.meta.actualHours,
      })
      setTaskMeta({
        tags: task.tags?.length ? task.tags : parsed.meta.tags,
        estimatedHours: task.estimatedHours ?? parsed.meta.estimatedHours,
        actualHours: task.actualHours ?? parsed.meta.actualHours,
      })
    }
  }, [task])

  // ── Auto-save ─────────────────────────────────────────────────────────────

  const save = useCallback(
    (patch: {
      title?: string; description?: string; status?: string
      priority?: string; dueDate?: string | null
      assignedUserIds?: string[]
      taskMeta?: { tags: string[]; estimatedHours: number | null; actualHours: number | null }
    }) => {
      if (!localTask) return
      setLocalTask((prev) => (prev ? { ...prev, ...patch } : prev))
      setSaving(true)

      const apiPatch: Record<string, any> = {}
      if (patch.title       !== undefined) apiPatch.title       = patch.title
      const nextDescriptionBase = patch.description !== undefined ? patch.description : (localTask.description ?? "")
      const nextMeta = patch.taskMeta ?? taskMeta

      if (patch.description !== undefined || patch.taskMeta !== undefined) {
        apiPatch.description = buildDescriptionWithMeta(nextDescriptionBase, nextMeta)
      }
      if (patch.status      !== undefined) apiPatch.status      = patch.status
      if (patch.priority    !== undefined) apiPatch.priority    = patch.priority.toUpperCase()
      if ("dueDate" in patch)              apiPatch.dueDate     = patch.dueDate || null
      if (patch.assignedUserIds !== undefined) apiPatch.assignedUserIds = patch.assignedUserIds
      if (patch.taskMeta !== undefined) setTaskMeta(patch.taskMeta)

      updateTask.mutate(
        { taskId: localTask.id, data: apiPatch },
        {
          onSuccess: () => setSaving(false),
          onError:   () => { setSaving(false); setLocalTask(task) },
        },
      )
    },
    [localTask, task, taskMeta, updateTask],
  )

  // ── Comments ──────────────────────────────────────────────────────────────

  const submitComment = () => {
    if (!newComment.trim() || !localTask) return
    addComment.mutate(
      { taskId: localTask.id, content: newComment.trim() },
      { onSuccess: () => setNewComment("") },
    )
  }

  const submitReply = () => {
    if (!replyText.trim() || !replyTo || !localTask) return
    addComment.mutate(
      { taskId: localTask.id, content: replyText.trim() },
      { onSuccess: () => { setReplyText(""); setReplyTo(null) } },
    )
  }

  if (!localTask) return null

  const priority     = getPriority(localTask.priority)
  const assignees    = localTask.assignees ?? []
  const topComments  = (localTask.comments ?? []).filter((c) => !c.parentCommentId)
  const getReplies   = (id: string) => (localTask.comments ?? []).filter((c) => c.parentCommentId === id)
  const currentAssigneeIds = (localTask.users ?? []).map((u) => u.user.id)

  const handleToggleAssignee = (userId: string) => {
    const nextAssigneeIds = currentAssigneeIds.includes(userId)
      ? currentAssigneeIds.filter((id) => id !== userId)
      : [...currentAssigneeIds, userId]

    const nextUsers = nextAssigneeIds
      .map((id) => {
        const option = availableAssignees.find((a) => a.id === id)
        if (!option) return null
        const [firstName, ...rest] = option.name.split(" ")
        return { user: { id, firstName: firstName || option.name, lastName: rest.join(" ") } }
      })
      .filter(Boolean) as { user: { firstName: string; lastName: string; id: string } }[]

    setLocalTask((prev) => (prev
      ? { ...prev, users: nextUsers, assignees: nextUsers.map((u) => `${u.user.firstName} ${u.user.lastName}`.trim()) }
      : prev))
    save({ assignedUserIds: nextAssigneeIds })
  }

  const updateTags = (value: string) => {
    const nextTags = value
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean)
    setLocalTask((prev) => (prev ? { ...prev, tags: nextTags } : prev))
    save({ taskMeta: { ...taskMeta, tags: nextTags } })
  }

  const estimateValue = localTask.timeEstimate ?? (localTask.estimatedHours != null ? `${localTask.estimatedHours}` : "")
  const trackedValue = localTask.trackedTime ?? (localTask.actualHours != null ? `${localTask.actualHours}` : "")

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[1200px] w-[96vw] max-h-[92vh] p-0 overflow-hidden flex flex-col gap-0"
      >
        {/* Visually hidden title for screen-reader accessibility */}
        <DialogTitle className="sr-only">Task: {localTask.title}</DialogTitle>

        {/* ── Top bar ────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-5 py-2.5 border-b border-gray-200 dark:border-gray-700 shrink-0">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <Badge variant="outline" className="text-xs font-normal px-1.5 py-0">Task</Badge>
            <span className="font-mono opacity-50 text-[11px]">#{localTask.id.slice(0, 8)}</span>
            {saving && (
              <span className="flex items-center gap-1 text-blue-500">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span className="text-[11px]">Saving…</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1.5 text-gray-600">
              <Star className="w-3.5 h-3.5" /> Star
            </Button>
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1.5 text-gray-600">
              <Share2 className="w-3.5 h-3.5" /> Share
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-gray-600">
              <MoreHorizontal className="w-4 h-4" />
            </Button>
            <div className="w-px h-4 bg-gray-200 dark:bg-gray-700 mx-1" />
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-red-400 hover:text-red-600 hover:bg-red-50"
              onClick={() => { onDelete(localTask.id); onClose() }}
              title="Delete task"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-gray-500 hover:text-gray-900"
              onClick={onClose}
              title="Close"
            >
              ✕
            </Button>
          </div>
        </div>

        {/* ── Body ───────────────────────────────────────────────────── */}
        <div className="flex flex-1 overflow-hidden min-h-0">

          {/* Left: main content */}
          <div className="flex-1 overflow-y-auto px-7 py-6 space-y-5 min-w-0">

            {/* Title */}
            <InlineTitle value={localTask.title} onSave={(v) => save({ title: v })} />

            {/* Ask Brain banner */}
            <div className="rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-800 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-300">
                <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                Ask Brain
              </div>
              <p className="mt-1 text-sm text-blue-600 dark:text-blue-400">
                "How can I improve the performance of this task?"
              </p>
            </div>

            {/* Quick-access status + priority row */}
            <div className="flex flex-wrap items-center gap-2">
              <Select value={localTask.status} onValueChange={(v) => save({ status: v })}>
                <SelectTrigger className="h-7 text-xs font-semibold w-auto gap-1.5 border-0 bg-yellow-100 text-yellow-800 hover:bg-yellow-200 px-2.5 rounded-md shadow-none focus:ring-0">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(availableStatuses ?? []).length > 0
                    ? availableStatuses!.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)
                    : <>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                      </>}
                </SelectContent>
              </Select>

              <span className="text-gray-300 text-sm">·</span>

              <Select value={localTask.priority.toLowerCase()} onValueChange={(v) => save({ priority: v })}>
                <SelectTrigger className={cn("h-7 text-xs font-semibold w-auto gap-1.5 border px-2.5 rounded-md shadow-none focus:ring-0", priority.color)}>
                  <Flag className="w-3 h-3" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["urgent", "high", "medium", "low", "none"].map((p) => (
                    <SelectItem key={p} value={p} className="text-xs">
                      <div className="flex items-center gap-2">
                        <span className={cn("w-2 h-2 rounded-full", getPriority(p).dot)} />
                        {getPriority(p).label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Description */}
            <div>
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                Description
              </p>
              <InlineDescription
                value={localTask.description ?? ""}
                onSave={(v) => save({ description: v })}
              />
            </div>

            {/* Comments */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700 pb-3">
                <MessageSquare className="w-4 h-4 text-gray-500" />
                <span className="font-semibold text-sm text-gray-800 dark:text-gray-200">Comments</span>
                <span className="text-xs text-gray-400 bg-gray-100 dark:bg-gray-800 px-1.5 rounded-full">
                  {topComments.length}
                </span>
              </div>

              {/* New comment */}
              <div className="flex gap-3 items-start">
                <Avatar className="w-8 h-8 shrink-0">
                  <AvatarFallback className="bg-blue-100 text-blue-700 text-xs font-bold">Me</AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-2">
                  <Textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Share your thoughts... (Ctrl+Enter to post)"
                    rows={2}
                    className="resize-none text-sm border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-blue-500"
                    onKeyDown={(e) => { if (e.key === "Enter" && e.ctrlKey) submitComment() }}
                  />
                  <div className="flex items-center justify-between">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-gray-400 hover:text-gray-600">
                        <Paperclip className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-gray-400 hover:text-gray-600">
                        <Smile className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      className="h-7 px-3 text-xs bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
                      onClick={submitComment}
                      disabled={!newComment.trim() || addComment.isPending}
                    >
                      {addComment.isPending
                        ? <Loader2 className="w-3 h-3 animate-spin" />
                        : <Send className="w-3 h-3" />}
                      Post Comment
                    </Button>
                  </div>
                </div>
              </div>

              {/* Comment list */}
              <div className="space-y-5">
                {topComments.length === 0 ? (
                  <div className="text-center py-8 text-gray-400 text-sm">
                    No comments yet — be the first!
                  </div>
                ) : topComments.map((comment) => (
                  <div key={comment.id} className="space-y-3">
                    <div className="group flex gap-3 items-start">
                      <Avatar className="w-8 h-8 shrink-0">
                        <AvatarFallback className="bg-green-100 text-green-700 text-xs font-bold">
                          {getCommentAuthorName(comment.user).split(" ").map((n) => n[0]).join("")}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-2 mb-1">
                          <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">{getCommentAuthorName(comment.user)}</span>
                          <span className="text-xs text-gray-400">{fmtTime(getCommentTimestamp(comment))}</span>
                        </div>
                        <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap wrap-break-word">
                          {getCommentMessage(comment)}
                        </p>
                        <div className="flex items-center gap-3 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            className="text-xs text-gray-500 hover:text-blue-600 flex items-center gap-1"
                            onClick={() => setReplyTo({ id: comment.id, user: getCommentAuthorName(comment.user) })}
                          >
                            <MessageSquare className="w-3 h-3" /> Reply
                          </button>
                          <button className="text-xs text-gray-500 hover:text-red-500 flex items-center gap-1">
                            <Heart className="w-3 h-3" /> Like
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Replies */}
                    {getReplies(comment.id).length > 0 && (
                      <div className="ml-11 pl-4 border-l-2 border-gray-200 dark:border-gray-700 space-y-3">
                        {getReplies(comment.id).map((r) => (
                          <div key={r.id} className="flex gap-2 items-start">
                            <Avatar className="w-6 h-6 shrink-0">
                              <AvatarFallback className="bg-purple-100 text-purple-700 text-[10px]">
                                {getCommentAuthorName(r.user).split(" ").map((n) => n[0]).join("")}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="flex items-baseline gap-2 mb-0.5">
                                <span className="text-xs font-semibold text-gray-900 dark:text-gray-100">{getCommentAuthorName(r.user)}</span>
                                <span className="text-xs text-gray-400">{fmtTime(getCommentTimestamp(r))}</span>
                              </div>
                              <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap wrap-break-word">
                                {getCommentMessage(r)}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Reply input */}
                    {replyTo?.id === comment.id && (
                      <div className="ml-11 flex gap-2 items-start">
                        <Avatar className="w-6 h-6 shrink-0">
                          <AvatarFallback className="bg-blue-100 text-blue-700 text-[10px]">Me</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 space-y-1.5">
                          <Textarea
                            autoFocus
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder={`Reply to ${comment.user}…`}
                            rows={2}
                            className="resize-none text-xs border-gray-200"
                          />
                          <div className="flex gap-2 justify-end">
                            <Button size="sm" variant="ghost" className="h-6 text-xs"
                              onClick={() => { setReplyTo(null); setReplyText("") }}>
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              className="h-6 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                              onClick={submitReply}
                              disabled={!replyText.trim()}
                            >
                              Reply
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── Right sidebar: properties ─────────────────────────────── */}
          <div className="w-72 shrink-0 border-l border-gray-200 dark:border-gray-700 overflow-y-auto px-4 py-5 bg-gray-50/50 dark:bg-gray-900/20">
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
              Properties
            </p>

            {/* Status */}
            <PropRow icon={<StatusDot />} label="Status">
              <Select value={localTask.status} onValueChange={(v) => save({ status: v })}>
                <SelectTrigger className="h-7 text-xs border-0 bg-transparent px-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded shadow-none focus:ring-0 font-medium -ml-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(availableStatuses ?? []).length > 0
                    ? availableStatuses!.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)
                    : <>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                      </>}
                </SelectContent>
              </Select>
            </PropRow>

            {/* Priority */}
            <PropRow icon={<Flag className="w-3 h-3" />} label="Priority">
              <Select value={localTask.priority.toLowerCase()} onValueChange={(v) => save({ priority: v })}>
                <SelectTrigger className="h-7 text-xs border-0 bg-transparent px-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded shadow-none focus:ring-0 -ml-1">
                  <div className="flex items-center gap-1.5">
                    <span className={cn("w-2 h-2 rounded-full shrink-0", priority.dot)} />
                    <span className="font-medium">{priority.label}</span>
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {["urgent", "high", "medium", "low", "none"].map((p) => (
                    <SelectItem key={p} value={p} className="text-xs">
                      <div className="flex items-center gap-2">
                        <span className={cn("w-2 h-2 rounded-full", getPriority(p).dot)} />
                        {getPriority(p).label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </PropRow>

            {/* Assignees */}
            <PropRow icon={<User className="w-3 h-3" />} label="Assignees">
              <div className="space-y-2">
                {availableAssignees.length === 0 ? (
                  <span className="text-xs text-gray-400">No project members available</span>
                ) : (
                  <div className="space-y-1.5">
                    {availableAssignees.map((assignee) => {
                      const checked = currentAssigneeIds.includes(assignee.id)
                      return (
                        <label key={assignee.id} className="flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleAssignee(assignee.id)}
                            className="h-3.5 w-3.5 rounded border-gray-300"
                          />
                          <span className={checked ? "font-medium text-gray-800 dark:text-gray-200" : "text-gray-600 dark:text-gray-400"}>
                            {assignee.name}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                )}
                {assignees.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {assignees.map((a, i) => (
                      <Badge key={`${a}-${i}`} variant="secondary" className="text-xs px-1.5 py-0">{a}</Badge>
                    ))}
                  </div>
                )}
              </div>
            </PropRow>

            {/* Due Date */}
            <PropRow icon={<CalendarIcon className="w-3 h-3" />} label="Due Date">
              <label className="flex items-center gap-1.5 cursor-pointer group/date -ml-1">
                <span className="text-xs font-medium text-gray-700 dark:text-gray-300 group-hover/date:text-blue-600 transition-colors">
                  {fmtDate(localTask.dueDate) ?? <span className="text-gray-400 font-normal">No date</span>}
                </span>
                <input
                  type="date"
                  value={toDateInputValue(localTask.dueDate)}
                  onChange={(e) => save({ dueDate: toApiDueDate(e.target.value) })}
                  className="w-5 h-5 opacity-0 absolute cursor-pointer"
                />
                <span className="text-[10px] text-gray-400 group-hover/date:text-blue-500">✎</span>
              </label>
            </PropRow>

            {/* Time estimate */}
            <PropRow icon={<Clock className="w-3 h-3" />} label="Estimate">
              <input
                type="number"
                min="0"
                step="0.5"
                defaultValue={estimateValue}
                placeholder="Hours"
                onBlur={(e) => {
                  const raw = e.target.value.trim()
                  const next = raw === "" ? null : Number(raw)
                  if (raw !== "" && Number.isNaN(next)) return
                  setLocalTask((prev) => (prev ? { ...prev, timeEstimate: raw || null, estimatedHours: next } : prev))
                  save({ taskMeta: { ...taskMeta, estimatedHours: next } })
                }}
                className="h-7 w-20 rounded border border-gray-300 bg-white px-2 text-xs"
              />
            </PropRow>

            {/* Tracked time */}
            <PropRow icon={<Clock className="w-3 h-3 opacity-40" />} label="Tracked">
              <input
                type="number"
                min="0"
                step="0.5"
                defaultValue={trackedValue}
                placeholder="Hours"
                onBlur={(e) => {
                  const raw = e.target.value.trim()
                  const next = raw === "" ? null : Number(raw)
                  if (raw !== "" && Number.isNaN(next)) return
                  setLocalTask((prev) => (prev ? { ...prev, trackedTime: raw || null, actualHours: next } : prev))
                  save({ taskMeta: { ...taskMeta, actualHours: next } })
                }}
                className="h-7 w-20 rounded border border-gray-300 bg-white px-2 text-xs"
              />
            </PropRow>

            {/* Tags */}
            <PropRow icon={<span className="text-[11px] font-bold text-gray-500">#</span>} label="Tags">
              <div className="space-y-2">
                <input
                  type="text"
                  defaultValue={(localTask.tags ?? []).join(", ")}
                  placeholder="tag1, tag2"
                  onBlur={(e) => updateTags(e.target.value)}
                  className="h-7 w-full rounded border border-gray-300 bg-white px-2 text-xs"
                />
                {(localTask.tags ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {(localTask.tags ?? []).map((tag, i) => (
                      <Badge key={i} variant="secondary" className="text-xs px-1.5 py-0">{tag}</Badge>
                    ))}
                  </div>
                )}
              </div>
            </PropRow>

            {/* Relationships */}
            <PropRow icon={<Link2 className="w-3 h-3" />} label="Related">
              <span className="text-xs text-gray-500">
                {(localTask.relationships ?? []).length} linked
              </span>
            </PropRow>

            {/* Activity */}
            <div className="pt-4 mt-2">
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                Activity
              </p>
              <div className="flex items-start gap-2">
                <Avatar className="w-5 h-5 shrink-0">
                  <AvatarFallback className="text-[9px] bg-gray-200 text-gray-600">?</AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-xs text-gray-600 dark:text-gray-400">Task created</p>
                  <p className="text-xs text-gray-400">{fmtTime(localTask.createdAt)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
