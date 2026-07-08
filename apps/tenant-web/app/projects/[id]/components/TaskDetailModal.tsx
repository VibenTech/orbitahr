"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Bold,
  Check,
  ChevronRight,
  Italic,
  Link2,
  List,
  ListOrdered,
  MoreHorizontal,
  Trash2,
  X,
} from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { apiClient } from "@/lib/api"
import { TaskPriorityConfig, useAddComment, useDeleteComment, useUpdateTask } from "@/lib/hooks/use-tasks"
import { LIMITS } from "@/lib/validation/limits"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import { useTranslation } from "react-i18next"

// ── Types ─────────────────────────────────────────────────────────────────────

interface RawTask {
  id: string
  title: string
  description?: string | null
  status: string
  priority: string
  dueDate?: string | null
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
  tags?: string[]
  subtasks?: any[]
  createdAt?: string
  updatedAt?: string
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

// ── Phase 6 pill + avatar palette ─────────────────────────────────────────────

interface PillStyle { fg: string; bg: string; bd: string }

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

function pillForColor(color?: string): PillStyle {
  if (color && PILL_BY_COLOR[color]) return PILL_BY_COLOR[color]
  if (color?.startsWith("#")) return { fg: color, bg: `${color}14`, bd: `${color}40` }
  return PILL_BY_COLOR.gray
}

const DEFAULT_PRIORITY_PILLS: Record<string, PillStyle & { label: string }> = {
  URGENT: { label: "Urgent", ...PILL_BY_COLOR.red },
  HIGH:   { label: "High",   ...PILL_BY_COLOR.yellow },
  MEDIUM: { label: "Medium", ...PILL_BY_COLOR.blue },
  LOW:    { label: "Low",    ...PILL_BY_COLOR.gray },
}

function priorityPill(priorityId: string, taskPriorities: TaskPriorityConfig[]): PillStyle & { label: string } {
  const id = (priorityId ?? "").toUpperCase()
  if (taskPriorities.length > 0) {
    const match = taskPriorities.find((p) => p.id.toUpperCase() === id)
    if (match) return { label: match.label, ...pillForColor(match.color) }
  }
  return DEFAULT_PRIORITY_PILLS[id] ?? DEFAULT_PRIORITY_PILLS.MEDIUM
}

const AVATAR_PALETTE = [
  { bg: "#DBEAFE", fg: "#1D4ED8" },
  { bg: "#ECFDF5", fg: "#047857" },
  { bg: "#FEF3C7", fg: "#B45309" },
  { bg: "#F1F5F9", fg: "#475569" },
  { bg: "#FDF2F8", fg: "#BE185D" },
]

function avatarColor(seed: string) {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return AVATAR_PALETTE[h % AVATAR_PALETTE.length]
}

function nameInitials(name: string) {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
}

// ── Date helpers ──────────────────────────────────────────────────────────────

function toDateInputValue(d?: string | null) {
  return d ? d.slice(0, 10) : ""
}

function toApiDueDate(dateOnly: string) {
  if (!dateOnly) return null
  return `${dateOnly}T12:00:00.000Z`
}

function fmtDate(d?: string | null) {
  if (!d) return "—"
  try {
    return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  } catch {
    return String(d)
  }
}

function fmtTime(ts?: string | null) {
  if (!ts) return "just now"
  try {
    return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true })
  } catch {
    return String(ts)
  }
}

function dueRelative(d?: string | null) {
  if (!d) return ""
  const days = Math.round((new Date(d).getTime() - Date.now()) / 86400000)
  if (days === 0) return "Due today"
  if (days === 1) return "Due tomorrow"
  if (days > 1) return `In ${days} days`
  if (days === -1) return "1 day overdue"
  return `${Math.abs(days)} days overdue`
}

function getCommentAuthorName(user?: string | { firstName?: string; lastName?: string }) {
  if (!user) return "Unknown User"
  if (typeof user === "string") return user
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim()
  return name || "Unknown User"
}

function getCommentAuthorId(user?: string | { id?: string }) {
  if (!user || typeof user === "string") return undefined
  return user.id
}

// ── Small building blocks ─────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">{children}</span>
  )
}

function PillDropdown({
  value,
  pill,
  options,
  onChange,
  disabled,
}: {
  value: string
  pill: PillStyle & { label: string }
  options: { id: string; label: string; pill: PillStyle }[]
  onChange: (id: string) => void
  disabled?: boolean
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <span
          className={`rounded-full border px-2.5 py-[3px] text-xs font-semibold ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
          style={{ color: pill.fg, backgroundColor: pill.bg, borderColor: pill.bd }}
        >
          {pill.label}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {options.map((o) => (
          <DropdownMenuItem key={o.id} onClick={() => onChange(o.id)}>
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: o.pill.fg }} />
              {o.label}
              {o.id === value && <Check className="h-3.5 w-3.5 text-primary" />}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ── Component ─────────────────────────────────────────────────────────────────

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
  const deleteComment = useDeleteComment(projectId)
  const hasPermission = useHasPermission()
  const isManagerPlus = hasPermission("projects:edit")

  const { data: project } = useQuery({
    queryKey: ["project", projectId],
    queryFn: async () => {
      const res = await apiClient.getProject(projectId)
      if (!res.success) throw new Error(res.message || "Project not found")
      return res.data as any
    },
    enabled: !!projectId && isOpen,
    staleTime: 60_000,
  })

  const [activeTab, setActiveTab] = useState<"overview" | "subtasks" | "comments">("overview")
  const [saving, setSaving] = useState(false)
  const [newComment, setNewComment] = useState("")
  const [subtaskDraft, setSubtaskDraft] = useState("")
  const [tagDraft, setTagDraft] = useState("")
  const [activityPanelOpen, setActivityPanelOpen] = useState(true)
  const descRef = useRef<HTMLTextAreaElement | null>(null)

  const hydrateTask = useCallback((incoming: RawTask | null) => {
    if (!incoming) return null
    return {
      ...incoming,
      tags: incoming.tags || [],
      subtasks: Array.isArray(incoming.subtasks) ? incoming.subtasks : [],
      version: incoming.version ?? 1,
      lockedForBilling: !!incoming.lockedForBilling,
      requiresManagerApproval: !!incoming.requiresManagerApproval,
      assignedUserIds: incoming.assignedUserIds || (incoming.users ?? []).map((u) => u.user.id),
    }
  }, [])

  const [localTask, setLocalTask] = useState<RawTask | null>(() => hydrateTask(task))
  const [descDraft, setDescDraft] = useState<string>(task?.description ?? "")

  useEffect(() => {
    setLocalTask(hydrateTask(task))
    setDescDraft(task?.description ?? "")
  }, [task?.id, hydrateTask]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Keep non-edited fields fresh when SSE refreshes the task
    setLocalTask(hydrateTask(task))
  }, [task, hydrateTask])

  useEffect(() => {
    if (isOpen) setActiveTab("overview")
  }, [isOpen, task?.id])

  const save = useCallback(
    (patch: Partial<RawTask>) => {
      if (!localTask) return
      setSaving(true)
      setLocalTask((prev) => (prev ? { ...prev, ...patch } : prev))
      const apiPatch: any = { ...patch, version: localTask.version }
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

  // ── Derived data ────────────────────────────────────────────────────────────

  const effectiveStatuses = useMemo(
    () =>
      availableStatuses.length > 0
        ? availableStatuses
        : [
            { id: "TODO", label: "To do" },
            { id: "IN_PROGRESS", label: "In progress" },
            { id: "REVIEW", label: "In review" },
            { id: "COMPLETED", label: "Done" },
            { id: "CANCELLED", label: "Closed" },
          ],
    [availableStatuses],
  )

  const statusColorById = useMemo(() => {
    const map = new Map<string, PillStyle>()
    const columns: any[] = project?.kanbanColumns ?? []
    for (const c of columns) map.set(c.id, pillForColor(c.color))
    map.set("TODO", map.get("TODO") ?? PILL_BY_COLOR.gray)
    map.set("IN_PROGRESS", map.get("IN_PROGRESS") ?? PILL_BY_COLOR.blue)
    map.set("REVIEW", map.get("REVIEW") ?? PILL_BY_COLOR.yellow)
    map.set("COMPLETED", map.get("COMPLETED") ?? PILL_BY_COLOR.green)
    map.set("CANCELLED", map.get("CANCELLED") ?? PILL_BY_COLOR.gray)
    return map
  }, [project?.kanbanColumns])

  const statusPill = useMemo(() => {
    const label = effectiveStatuses.find((s) => s.id === localTask?.status)?.label ?? localTask?.status ?? ""
    return { label, ...(statusColorById.get(localTask?.status ?? "") ?? PILL_BY_COLOR.blue) }
  }, [effectiveStatuses, localTask?.status, statusColorById])

  const prioPill = priorityPill(localTask?.priority ?? "", taskPriorities)

  const priorityOptions = useMemo(
    () =>
      taskPriorities.length > 0
        ? taskPriorities.slice().sort((a, b) => a.position - b.position).map((p) => ({ id: p.id, label: p.label, pill: pillForColor(p.color) }))
        : Object.entries(DEFAULT_PRIORITY_PILLS).map(([id, v]) => ({ id, label: v.label, pill: v })),
    [taskPriorities],
  )

  const statusOptions = useMemo(
    () => effectiveStatuses.map((s) => ({ id: s.id, label: s.label, pill: statusColorById.get(s.id) ?? PILL_BY_COLOR.gray })),
    [effectiveStatuses, statusColorById],
  )

  const currentAssignees = useMemo(() => {
    if (!localTask) return []
    if (localTask.assignedUserIds) {
      return localTask.assignedUserIds.map((id) => {
        const found = availableAssignees.find((a) => a.id === id)
        return { id, name: found ? found.name : "Unknown User" }
      })
    }
    return (localTask.users ?? []).map((u) => ({ id: u.user.id, name: `${u.user.firstName} ${u.user.lastName}`.trim() }))
  }, [localTask, availableAssignees])

  const currentAssigneeIds = useMemo(() => currentAssignees.map((u) => u.id), [currentAssignees])

  const comments = useMemo(
    () =>
      (localTask?.comments ?? [])
        .filter((c) => !c.parentCommentId)
        .map((c) => ({
          id: c.id,
          authorId: getCommentAuthorId(c.user),
          author: getCommentAuthorName(c.user),
          text: c.message ?? c.content ?? "",
          time: fmtTime(c.timestamp ?? c.createdAt),
        })),
    [localTask?.comments],
  )

  const subtasks = localTask?.subtasks ?? []
  const subDone = subtasks.filter((s: any) => s.completed).length
  const subPct = subtasks.length > 0 ? Math.round((subDone / subtasks.length) * 100) : 0

  // ── Actions ─────────────────────────────────────────────────────────────────

  const submitComment = () => {
    if (!localTask) return
    const trimmed = newComment.trim()
    if (!trimmed) return
    if (trimmed.length > LIMITS.BODY) {
      toast.error(`Comment must be at most ${LIMITS.BODY} characters`)
      return
    }
    addComment.mutate({ taskId: localTask.id, content: trimmed }, { onSuccess: () => setNewComment("") })
  }

  const toggleAssignee = (userId: string) => {
    const nextIds = currentAssigneeIds.includes(userId)
      ? currentAssigneeIds.filter((id) => id !== userId)
      : [...currentAssigneeIds, userId]
    save({ assignedUserIds: nextIds })
  }

  const toggleSubtask = (subtaskId: string) => {
    if (!localTask) return
    save({ subtasks: subtasks.map((s: any) => (s.id === subtaskId ? { ...s, completed: !s.completed } : s)) })
  }

  const removeSubtask = (subtaskId: string) => {
    if (!localTask) return
    save({ subtasks: subtasks.filter((s: any) => s.id !== subtaskId) })
  }

  const addSubtask = () => {
    const title = subtaskDraft.trim()
    if (!localTask || !title) return
    save({ subtasks: [...subtasks, { id: crypto.randomUUID(), title, completed: false }] })
    setSubtaskDraft("")
  }

  const addTag = () => {
    const tag = tagDraft.trim()
    if (!localTask || !tag) return
    if (tag.length > LIMITS.TINY) {
      toast.error(`Each tag must be at most ${LIMITS.TINY} characters`)
      return
    }
    const next = Array.from(new Set([...(localTask.tags ?? []), tag]))
    if (next.length > 20) {
      toast.error("At most 20 tags are allowed")
      return
    }
    save({ tags: next })
    setTagDraft("")
  }

  const removeTag = (tag: string) => {
    if (!localTask) return
    save({ tags: (localTask.tags ?? []).filter((x) => x !== tag) })
  }

  const saveDescription = () => {
    if (!localTask) return
    const next = descDraft.trim()
    if ((localTask.description ?? "") === next) return
    save({ description: next || null })
  }

  const wrapSelection = (before: string, after = before) => {
    const el = descRef.current
    if (!el) return
    const { selectionStart: s, selectionEnd: e, value } = el
    const next = value.slice(0, s) + before + value.slice(s, e) + after + value.slice(e)
    setDescDraft(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(s + before.length, e + before.length)
    })
  }

  const prefixLines = (prefix: (i: number) => string) => {
    const el = descRef.current
    if (!el) return
    const { selectionStart: s, selectionEnd: e, value } = el
    const start = value.lastIndexOf("\n", s - 1) + 1
    const end = value.indexOf("\n", e) === -1 ? value.length : value.indexOf("\n", e)
    const block = value.slice(start, end).split("\n").map((line, i) => prefix(i) + line).join("\n")
    setDescDraft(value.slice(0, start) + block + value.slice(end))
    requestAnimationFrame(() => el.focus())
  }

  const statusLocked = !!localTask?.requiresManagerApproval && !isManagerPlus

  if (!localTask) return null

  const dueDayNum = localTask.dueDate ? new Date(localTask.dueDate).getDate() : null
  const dueMonth = localTask.dueDate
    ? new Date(localTask.dueDate).toLocaleDateString("en-US", { month: "short" }).toUpperCase()
    : null

  const toolbarBtn =
    "flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-md text-foreground hover:bg-muted"

  const drawerTabs: { key: typeof activeTab; label: string }[] = [
    { key: "overview", label: t("projects.components.task.tab_overview", { defaultValue: "Overview" }) },
    { key: "subtasks", label: `${t("projects.components.task.tab_subtasks", { defaultValue: "Subtasks" })} (${subtasks.length})` },
    { key: "comments", label: `${t("projects.components.task.tab_comments", { defaultValue: "Comments" })} (${comments.length})` },
  ]

  return (
    <Sheet open={isOpen} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <SheetContent className="flex h-full w-full flex-col gap-0 overflow-hidden border-l border-border bg-card p-0 shadow-2xl sm:max-w-[96vw] xl:max-w-[1250px]">
        <SheetTitle className="sr-only">{localTask.title}</SheetTitle>

        {/* ── Header bar ─────────────────────────────────────────────────── */}
        <div className="flex h-12 flex-none items-center gap-2 border-b border-border pl-5 pr-3">
          <span className="flex min-w-0 items-center gap-1.5 truncate text-[12.5px] text-muted-foreground">
            <span className="cursor-pointer hover:text-foreground hover:underline" onClick={onClose}>
              {project?.space?.name ?? t("projects.detail.breadcrumb_projects", { defaultValue: "Projects" })}
            </span>
            <span>/</span>
            <span className="cursor-pointer truncate hover:text-foreground hover:underline" onClick={onClose}>
              {project?.name ?? "…"}
            </span>
            <span>/</span>
            <span className="font-mono font-semibold text-foreground">{String(localTask.id).slice(0, 8).toUpperCase()}</span>
          </span>
          <span className="flex-1" />
          <span className="flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold" style={{ color: saving ? "#B45309" : "#059669" }}>
            {saving ? (
              t("projects.components.task.saving")
            ) : (
              <>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 6L9 17l-5-5" />
                </svg>
                {t("projects.components.task.saved", { defaultValue: "Saved" })}
              </>
            )}
          </span>
          <span className="flex h-[30px] w-[30px] flex-none cursor-pointer items-center justify-center rounded-[7px] text-muted-foreground hover:bg-muted" title="Copy link" onClick={copyTaskLink}>
            <Link2 className="h-3.5 w-3.5" />
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <span className="flex h-[30px] w-[30px] flex-none cursor-pointer items-center justify-center rounded-[7px] text-muted-foreground hover:bg-muted" title="More">
                <MoreHorizontal className="h-4 w-4" />
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={copyTaskLink}>
                <Link2 className="mr-2 h-4 w-4" /> Copy link
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={() => onDelete(localTask.id)}>
                <Trash2 className="mr-2 h-4 w-4" /> Delete task
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <span
            className="flex h-[30px] w-[30px] flex-none cursor-pointer items-center justify-center rounded-[7px] text-base text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onClose}
            title="Close (Esc)"
          >
            ✕
          </span>
        </div>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* ── Main column ─────────────────────────────────────────────── */}
          <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto px-7 pb-12 pt-[22px]">
            {/* Title */}
            <div className="flex items-start gap-2.5">
              <span
                className="mt-[3px] flex h-[26px] w-[26px] flex-none items-center justify-center rounded-[7px] text-[11px] font-bold"
                style={{ color: "#1D4ED8", backgroundColor: "#EFF6FF" }}
                title="Task"
              >
                T
              </span>
              <div
                contentEditable
                suppressContentEditableWarning
                onBlur={(e) => {
                  const next = (e.currentTarget.textContent ?? "").trim()
                  if (next && next !== localTask.title) save({ title: next })
                  else e.currentTarget.textContent = localTask.title
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    ;(e.currentTarget as HTMLElement).blur()
                  }
                }}
                className="-mx-1.5 min-w-0 flex-1 rounded-md px-1.5 py-0.5 text-[23px] font-bold leading-[1.28] tracking-[-0.01em] outline-none hover:bg-muted/40"
                title="Click to edit title"
              >
                {localTask.title}
              </div>
            </div>

            {/* Pills row */}
            <div className="flex flex-wrap items-center gap-2">
              <PillDropdown
                value={localTask.status}
                pill={statusPill}
                options={statusOptions}
                onChange={(status) => save({ status })}
                disabled={statusLocked}
              />
              <PillDropdown
                value={(localTask.priority ?? "").toUpperCase()}
                pill={prioPill}
                options={priorityOptions}
                onChange={(priority) => save({ priority })}
              />
              {(localTask.tags ?? []).map((tag) => (
                <span key={tag} className="group flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-[3px] text-xs font-medium text-muted-foreground">
                  {tag}
                  <X className="h-2.5 w-2.5 cursor-pointer opacity-0 transition-opacity group-hover:opacity-100" onClick={() => removeTag(tag)} />
                </span>
              ))}
              <input
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") addTag() }}
                placeholder="+ Tag"
                className="w-14 border-none bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
              />
            </div>

            <div className="text-xs text-muted-foreground">
              Created {fmtDate(localTask.createdAt)} · Updated {fmtDate(localTask.updatedAt ?? localTask.createdAt)}
              {project?.name ? ` · ${project.name}` : ""}
            </div>

            {/* Description editor */}
            <div className="rounded-[10px] border border-border">
              <div className="flex flex-wrap items-center gap-0.5 border-b border-border/60 px-2 py-1.5">
                <span className={toolbarBtn} title="Bold" onClick={() => wrapSelection("**")}><Bold className="h-3.5 w-3.5" /></span>
                <span className={toolbarBtn} title="Italic" onClick={() => wrapSelection("_")}><Italic className="h-3.5 w-3.5" /></span>
                <span className="mx-1 h-4 w-px bg-border" />
                <span className={toolbarBtn} title="Bulleted list" onClick={() => prefixLines(() => "- ")}><List className="h-3.5 w-3.5" /></span>
                <span className={toolbarBtn} title="Numbered list" onClick={() => prefixLines((i) => `${i + 1}. `)}><ListOrdered className="h-3.5 w-3.5" /></span>
                <span className={toolbarBtn} title="Checklist" onClick={() => prefixLines(() => "- [ ] ")}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                  </svg>
                </span>
                <span className={`${toolbarBtn} font-mono text-xs`} title="Code" onClick={() => wrapSelection("`")}>{"</>"}</span>
                <span className="flex-1" />
                <span className="pr-1 text-[11px] font-semibold text-muted-foreground/50">
                  {t("projects.components.task.description_hint", { defaultValue: "Autosaves on blur" })}
                </span>
              </div>
              <textarea
                ref={descRef}
                value={descDraft}
                onChange={(e) => setDescDraft(e.target.value)}
                onBlur={saveDescription}
                placeholder={t("projects.components.task.description_placeholder", { defaultValue: "Add a detailed description…" })}
                className="min-h-[110px] w-full resize-y border-none bg-transparent px-3.5 py-3 text-[13.5px] leading-[1.7] text-foreground outline-none placeholder:text-muted-foreground/70"
              />
            </div>

            {/* Tabs */}
            <div className="sticky -top-[22px] z-[2] flex overflow-x-auto border-b border-border bg-card">
              {drawerTabs.map((tab) => (
                <span
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`mr-[26px] cursor-pointer select-none whitespace-nowrap px-0.5 py-[13px] text-[13.5px] ${
                    activeTab === tab.key
                      ? "border-b-2 border-primary font-semibold text-foreground"
                      : "border-b-2 border-transparent font-medium text-muted-foreground"
                  }`}
                >
                  {tab.label}
                </span>
              ))}
            </div>

            {/* ── Overview tab ──────────────────────────────────────────── */}
            {activeTab === "overview" && (
              <div className="flex flex-col gap-3.5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-[10px] border border-border bg-muted/30 p-3.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
                      {t("projects.components.task.subtasks", { defaultValue: "Subtasks" })}
                    </div>
                    <div className="mt-1 text-[19px] font-bold">{subDone}/{subtasks.length}</div>
                  </div>
                  <div className="rounded-[10px] border border-border bg-muted/30 p-3.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
                      {t("projects.components.task.comments", { defaultValue: "Comments" })}
                    </div>
                    <div className="mt-1 text-[19px] font-bold">{comments.length}</div>
                  </div>
                  <div className="rounded-[10px] border border-border bg-muted/30 p-3.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
                      {t("projects.components.task.assignees", { defaultValue: "Assignees" })}
                    </div>
                    <div className="mt-1 text-[19px] font-bold">{currentAssignees.length}</div>
                  </div>
                  <div className="rounded-[10px] border border-border bg-muted/30 p-3.5">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-muted-foreground">
                      {t("projects.components.task.due_date", { defaultValue: "Due" })}
                    </div>
                    <div className="mt-1 text-[15px] font-bold">{localTask.dueDate ? fmtDate(localTask.dueDate) : "—"}</div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 rounded-[10px] border border-border p-3.5">
                  <div className="flex items-center justify-between">
                    <SectionLabel>{t("projects.components.task.recent_activity", { defaultValue: "Recent activity" })}</SectionLabel>
                    <span className="cursor-pointer text-xs font-semibold text-primary" onClick={() => setActiveTab("comments")}>
                      {t("projects.components.task.view_all", { defaultValue: "View all" })}
                    </span>
                  </div>
                  {comments.length === 0 ? (
                    <span className="text-[12.5px] text-muted-foreground">
                      {t("projects.components.task.no_comments", { defaultValue: "No comments yet — start the conversation." })}
                    </span>
                  ) : (
                    comments.slice(-3).reverse().map((c) => (
                      <div key={c.id} className="flex gap-2 text-[12.5px] leading-normal text-foreground">
                        <span className="mt-[6px] h-1.5 w-1.5 flex-none rounded-full bg-primary" />
                        <span className="flex-1"><strong>{c.author}</strong> commented: {c.text.slice(0, 90)}{c.text.length > 90 ? "…" : ""}</span>
                        <span className="flex-none text-muted-foreground">{c.time}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ── Subtasks tab ──────────────────────────────────────────── */}
            {activeTab === "subtasks" && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-[13px] font-semibold">
                    {subDone} / {subtasks.length} {t("projects.components.task.complete", { defaultValue: "Complete" })}
                  </span>
                  <div className="h-1.5 max-w-[220px] flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${subPct}%` }} />
                  </div>
                </div>
                <div className="overflow-hidden rounded-xl border border-border bg-card">
                  {subtasks.length === 0 && (
                    <div className="flex flex-col items-center gap-2.5 p-9 text-center text-[13px] text-muted-foreground">
                      {t("projects.components.task.no_subtasks", { defaultValue: "No subtasks yet." })}
                    </div>
                  )}
                  {subtasks.map((s: any) => (
                    <div key={s.id} className="flex items-center gap-2.5 border-t border-border/60 px-4 py-[11px] first:border-t-0 hover:bg-muted/40">
                      <span
                        className="inline-flex h-[17px] w-[17px] flex-none cursor-pointer items-center justify-center rounded-[5px]"
                        style={s.completed ? { background: "#2563EB" } : { border: "1.5px solid #CBD5E1" }}
                        onClick={() => toggleSubtask(s.id)}
                      >
                        {s.completed && (
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20 6L9 17l-5-5" />
                          </svg>
                        )}
                      </span>
                      <span className={`min-w-0 flex-1 truncate text-[13.5px] font-medium ${s.completed ? "text-muted-foreground line-through" : "text-foreground"}`}>
                        {s.title}
                      </span>
                      <span className="flex-none cursor-pointer text-xs text-border hover:text-destructive" onClick={() => removeSubtask(s.id)}>
                        ✕
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center gap-2.5 border-t border-border/60 px-4 py-[11px]">
                    <span className="text-sm text-muted-foreground">+</span>
                    <input
                      value={subtaskDraft}
                      onChange={(e) => setSubtaskDraft(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") addSubtask() }}
                      placeholder={t("projects.components.task.subtask_placeholder", { defaultValue: "Add subtask…" })}
                      className="flex-1 border-none bg-transparent text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground/70"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ── Comments tab ──────────────────────────────────────────── */}
            {activeTab === "comments" && (
              <div className="flex flex-col gap-3.5">
                {comments.length === 0 && (
                  <div className="text-[13px] text-muted-foreground">
                    {t("projects.components.task.no_comments", { defaultValue: "No comments yet — start the conversation." })}
                  </div>
                )}
                {comments.map((c) => {
                  const av = avatarColor(c.authorId ?? c.author)
                  const isOwn = c.authorId && c.authorId === user?.id
                  return (
                    <div key={c.id} className="flex gap-2.5">
                      <div
                        className="flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full text-[10px] font-bold"
                        style={{ backgroundColor: av.bg, color: av.fg }}
                      >
                        {nameInitials(c.author)}
                      </div>
                      <div className="flex-1 rounded-[10px] border border-border bg-muted/20 px-3 py-2.5">
                        <div className="flex items-center gap-1.5 text-[12.5px]">
                          <strong>{c.author}</strong>
                          <span className="font-normal text-muted-foreground">{c.time}</span>
                          <span className="flex-1" />
                          {(isOwn || isManagerPlus) && (
                            <span
                              className="cursor-pointer text-[11px] text-muted-foreground hover:text-destructive"
                              onClick={() => deleteComment.mutate({ taskId: localTask.id, commentId: c.id })}
                            >
                              {t("projects.components.list.delete", { defaultValue: "Delete" })}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 whitespace-pre-wrap text-[13px] leading-normal text-foreground">{c.text}</div>
                      </div>
                    </div>
                  )
                })}
                <div className="flex flex-col gap-2 rounded-[10px] border border-border p-2.5">
                  <input
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") submitComment() }}
                    placeholder={t("projects.components.task.comment_placeholder", { defaultValue: "Add a comment…" })}
                    className="border-none bg-transparent px-1 text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground/70"
                  />
                  <div className="flex items-center gap-2.5">
                    <span className="flex-1" />
                    <button
                      className="h-8 cursor-pointer rounded-lg border-none bg-primary px-4 text-[12.5px] font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                      onClick={submitComment}
                      disabled={!newComment.trim() || addComment.isPending}
                    >
                      {t("projects.components.task.post", { defaultValue: "Post" })}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── Properties column ────────────────────────────────────────── */}
          <div className="hidden w-[290px] flex-none flex-col overflow-y-auto border-l border-border/60 bg-card px-4 pb-10 pt-3.5 md:flex">
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.05em] text-muted-foreground">
              {t("projects.components.task.details", { defaultValue: "Details" })}
            </div>

            <div className="flex flex-col gap-[5px] border-b border-border/60 py-[9px]">
              <SectionLabel>{t("projects.components.list.col_status", { defaultValue: "Status" })}</SectionLabel>
              <div>
                <PillDropdown
                  value={localTask.status}
                  pill={statusPill}
                  options={statusOptions}
                  onChange={(status) => save({ status })}
                  disabled={statusLocked}
                />
              </div>
            </div>

            <div className="flex flex-col gap-[5px] border-b border-border/60 py-[9px]">
              <SectionLabel>{t("projects.components.task.priority", { defaultValue: "Priority" })}</SectionLabel>
              <div>
                <PillDropdown
                  value={(localTask.priority ?? "").toUpperCase()}
                  pill={prioPill}
                  options={priorityOptions}
                  onChange={(priority) => save({ priority })}
                />
              </div>
            </div>

            <div className="flex flex-col gap-[5px] border-b border-border/60 py-[9px]">
              <SectionLabel>{t("projects.components.task.assignees", { defaultValue: "Assignees" })}</SectionLabel>
              <div className="flex flex-wrap items-center gap-1.5">
                {currentAssignees.map((a) => {
                  const av = avatarColor(a.id)
                  return (
                    <span key={a.id} className="group flex items-center gap-1.5 rounded-full bg-muted py-0.5 pl-1 pr-2 text-[11.5px] font-medium text-foreground">
                      <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full text-[8px] font-bold" style={{ backgroundColor: av.bg, color: av.fg }}>
                        {nameInitials(a.name)}
                      </span>
                      {a.name.split(" ")[0]}
                      <X className="h-2.5 w-2.5 cursor-pointer opacity-40 hover:opacity-100" onClick={() => toggleAssignee(a.id)} />
                    </span>
                  )
                })}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <span className="cursor-pointer rounded-full border border-dashed border-border px-2 py-0.5 text-[11.5px] text-muted-foreground hover:border-primary hover:text-primary">
                      + Add
                    </span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="max-h-56 w-56 overflow-y-auto">
                    {availableAssignees.length === 0 ? (
                      <p className="px-3 py-2 text-xs text-muted-foreground">{t("projects.components.task.no_members")}</p>
                    ) : (
                      availableAssignees.map((a) => (
                        <DropdownMenuItem key={a.id} onSelect={(e) => { e.preventDefault(); toggleAssignee(a.id) }}>
                          <span className="flex w-full items-center gap-2">
                            <span
                              className="flex h-5 w-5 items-center justify-center rounded-full text-[8px] font-bold"
                              style={{ backgroundColor: avatarColor(a.id).bg, color: avatarColor(a.id).fg }}
                            >
                              {nameInitials(a.name)}
                            </span>
                            <span className="flex-1 truncate">{a.name}</span>
                            {currentAssigneeIds.includes(a.id) && <Check className="h-3.5 w-3.5 text-primary" />}
                          </span>
                        </DropdownMenuItem>
                      ))
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <div className="flex flex-col gap-[5px] border-b border-border/60 py-[9px]">
              <SectionLabel>{t("projects.components.task.due_date", { defaultValue: "Due date" })}</SectionLabel>
              <input
                type="date"
                value={toDateInputValue(localTask.dueDate)}
                onChange={(e) => save({ dueDate: toApiDueDate(e.target.value) })}
                className="h-[30px] w-full cursor-pointer rounded-[7px] border border-border bg-transparent px-2 text-[12.5px] text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-[5px] border-b border-border/60 py-[9px]">
              <SectionLabel>{t("projects.components.task.tags", { defaultValue: "Tags" })}</SectionLabel>
              <div className="flex flex-wrap items-center gap-1.5">
                {(localTask.tags ?? []).map((tag) => (
                  <span key={tag} className="flex items-center gap-1.5 rounded-full bg-muted py-0.5 pl-2.5 pr-1.5 text-[11.5px] font-medium text-muted-foreground">
                    {tag}
                    <X className="h-2.5 w-2.5 cursor-pointer" onClick={() => removeTag(tag)} />
                  </span>
                ))}
                <input
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") addTag() }}
                  placeholder="+ Add"
                  className="w-14 border-none bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground/70"
                />
              </div>
            </div>

            {isManagerPlus && (
              <div className="mt-3 flex flex-col gap-3 rounded-[10px] border border-primary/20 bg-primary/5 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-primary/80">{t("projects.components.task.manager_approval")}</div>
                    <p className="text-[9px] text-muted-foreground">{t("projects.components.task.manager_approval_hint")}</p>
                  </div>
                  <Switch checked={localTask.requiresManagerApproval} onCheckedChange={(v) => save({ requiresManagerApproval: v })} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-primary/80">{t("projects.components.task.billing_lock")}</div>
                    <p className="text-[9px] text-muted-foreground">{t("projects.components.task.billing_lock_hint")}</p>
                  </div>
                  <Switch checked={localTask.lockedForBilling} onCheckedChange={(v) => save({ lockedForBilling: v })} />
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-[5px] py-[9px]">
              <SectionLabel>{t("projects.components.task.created", { defaultValue: "Created" })}</SectionLabel>
              <div className="text-[13px] text-muted-foreground">{fmtDate(localTask.createdAt)}</div>
            </div>
            <div className="flex flex-col gap-[5px] py-[9px]">
              <SectionLabel>{t("projects.components.task.version", { defaultValue: "Version" })}</SectionLabel>
              <div className="text-[13px] text-muted-foreground">v{localTask.version}</div>
            </div>
          </div>

          {/* ── Right activity panel ─────────────────────────────────────── */}
          {activityPanelOpen ? (
            <div className="hidden w-[260px] flex-none flex-col gap-4 overflow-y-auto border-l border-border/60 bg-card px-4 pb-10 pt-3.5 xl:flex">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-[0.05em] text-muted-foreground">
                  {t("projects.components.task.activity_panel", { defaultValue: "Activity panel" })}
                </span>
                <span
                  className="flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                  title="Collapse"
                  onClick={() => setActivityPanelOpen(false)}
                >
                  <ChevronRight className="h-3 w-3" />
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <SectionLabel>{t("projects.components.task.recent_activity", { defaultValue: "Recent activity" })}</SectionLabel>
                {comments.length === 0 ? (
                  <span className="text-xs text-muted-foreground">—</span>
                ) : (
                  comments.slice(-3).reverse().map((c) => (
                    <div key={c.id} className="flex gap-2 text-xs leading-normal text-foreground">
                      <span className="mt-[6px] h-[5px] w-[5px] flex-none rounded-full bg-primary" />
                      <span className="flex-1"><strong>{c.author}</strong>: {c.text.slice(0, 60)}{c.text.length > 60 ? "…" : ""}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-col gap-2">
                <SectionLabel>{t("projects.components.task.assignees", { defaultValue: "Assignees" })}</SectionLabel>
                <div className="flex flex-wrap gap-1.5">
                  {currentAssignees.length === 0 ? (
                    <span className="text-xs text-muted-foreground">{t("projects.components.list.unassigned", { defaultValue: "Unassigned" })}</span>
                  ) : (
                    currentAssignees.map((a) => {
                      const av = avatarColor(a.id)
                      return (
                        <div
                          key={a.id}
                          className="flex h-6 w-6 items-center justify-center rounded-full text-[9.5px] font-bold"
                          style={{ backgroundColor: av.bg, color: av.fg }}
                          title={a.name}
                        >
                          {nameInitials(a.name)}
                        </div>
                      )
                    })
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <SectionLabel>{t("projects.components.task.due_date", { defaultValue: "Due" })}</SectionLabel>
                {localTask.dueDate ? (
                  <div className="flex items-center gap-2.5 rounded-[10px] border border-border px-3 py-2.5">
                    <div
                      className="flex h-[34px] w-[34px] flex-none flex-col items-center justify-center rounded-lg text-[11px] font-bold leading-[1.1]"
                      style={{ backgroundColor: "#EFF6FF", color: "#1D4ED8" }}
                    >
                      {dueDayNum}
                      <span className="text-[8px]">{dueMonth}</span>
                    </div>
                    <div>
                      <div className="text-[12.5px] font-semibold text-foreground">{fmtDate(localTask.dueDate)}</div>
                      <div className="text-[11px] text-muted-foreground">{dueRelative(localTask.dueDate)}</div>
                    </div>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">{t("projects.components.list.no_due", { defaultValue: "No due date" })}</span>
                )}
              </div>
            </div>
          ) : (
            <div
              className="hidden w-8 flex-none cursor-pointer flex-col items-center border-l border-border/60 bg-card pt-3.5 xl:flex"
              onClick={() => setActivityPanelOpen(true)}
              title="Expand activity panel"
            >
              <ChevronRight className="h-3 w-3 rotate-180 text-muted-foreground" />
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
