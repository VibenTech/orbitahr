"use client"

import { useRef } from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { formatDistanceToNow } from "date-fns"
import {
  Bell,
  CheckCheck,
  Info,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  MessageCircle,
  Trash2,
  Loader2,
  Eye,
  Inbox,
  ArrowUpRight,
  RotateCcw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import {
  useNotifications,
  useMarkNotificationAsRead,
  useMarkAllNotificationsAsRead,
  useDeleteNotification,
  useNotificationStream,
} from "@/lib/hooks/use-dashboard"
import { usePushNotifications } from "@/lib/hooks/use-push-notifications"

type RowType = "info" | "success" | "warning" | "error"
type RowCategory =
  | "attendance"
  | "leave"
  | "payroll"
  | "system"
  | "general"
  | "communication"
  | "interview"
  | "task"
  | "project"
  | "asset"
  | "disciplinary"
  | "offboarding"
  | "performance"

export interface InAppNotificationRow {
  id: string
  title: string
  message: string
  type: RowType
  category: RowCategory
  actionUrl?: string | null
  isRead: boolean
  createdAt: string
}

function coerceType(t: string | undefined): RowType {
  if (t === "success" || t === "warning" || t === "error" || t === "info") return t
  return "info"
}

function coerceCategory(c: string | undefined): RowCategory {
  const valid: RowCategory[] = [
    "attendance", "leave", "payroll", "system", "general",
    "communication", "interview", "task", "project",
    "asset", "disciplinary", "offboarding", "performance",
  ]
  return valid.includes(c as RowCategory) ? (c as RowCategory) : "general"
}

function mapApiToRow(raw: Record<string, unknown>): InAppNotificationRow {
  const id = String(raw.id ?? "")
  const createdAt =
    typeof raw.createdAt === "string"
      ? raw.createdAt
      : raw.createdAt instanceof Date
        ? raw.createdAt.toISOString()
        : new Date().toISOString()
  return {
    id,
    title: String(raw.title ?? "Notification"),
    message: String(raw.message ?? ""),
    type: coerceType(raw.type as string | undefined),
    category: coerceCategory(raw.category as string | undefined),
    actionUrl: (raw.actionUrl as string | null | undefined) ?? undefined,
    isRead: Boolean(raw.isRead),
    createdAt,
  }
}

function iconFor(type: RowType, category?: RowCategory) {
  if (category === "communication") return MessageCircle
  switch (type) {
    case "success": return CheckCircle
    case "warning": return AlertTriangle
    case "error": return AlertCircle
    default: return Info
  }
}

function iconColors(type: RowType, category?: RowCategory) {
  if (category === "communication")
    return "text-violet-500 bg-violet-500/10 border-violet-500/20"
  switch (type) {
    case "success": return "text-emerald-500 bg-emerald-500/10 border-emerald-500/20"
    case "warning": return "text-amber-500 bg-amber-500/10 border-amber-500/20"
    case "error":   return "text-rose-500 bg-rose-500/10 border-rose-500/20"
    default:        return "text-sky-500 bg-sky-500/10 border-sky-500/20"
  }
}

function accentBorder(type: RowType, category?: RowCategory) {
  if (category === "communication") return "border-l-violet-500"
  switch (type) {
    case "success": return "border-l-emerald-500"
    case "warning": return "border-l-amber-500"
    case "error":   return "border-l-rose-500"
    default:        return "border-l-sky-500"
  }
}

// ── Single notification row ───────────────────────────────────────────────────
function NotificationRow({
  n,
  onActivate,
  onMarkRead,
  onDelete,
  isMarkingRead,
  isDeleting,
}: {
  n: InAppNotificationRow
  onActivate: () => void
  onMarkRead: () => void
  onDelete: () => void
  isMarkingRead: boolean
  isDeleting: boolean
}) {
  const Icon = iconFor(n.type, n.category)

  return (
    <div className="relative group px-2 py-0.5">
      <div
        role="button"
        tabIndex={0}
        aria-label={`${n.isRead ? "Read" : "Unread"}: ${n.title}`}
        onClick={onActivate}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onActivate() }
        }}
        className={cn(
          "flex gap-3 rounded-xl p-3 text-left outline-none transition-all duration-150 cursor-pointer",
          "border border-transparent hover:border-border/40 hover:bg-muted/50 focus-visible:bg-muted/50",
          !n.isRead
            ? cn("border-l-[3px] bg-primary/[0.025]", accentBorder(n.type, n.category))
            : "border-l-[3px] border-l-transparent opacity-70 hover:opacity-100"
        )}
      >
        {/* Icon */}
        <div
          className={cn(
            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
            iconColors(n.type, n.category)
          )}
        >
          <Icon className="h-[17px] w-[17px]" />
        </div>

        {/* Text */}
        <div className="min-w-0 flex-1 space-y-0.5 pr-16">
          <p className={cn(
            "text-[12.5px] leading-snug line-clamp-1",
            !n.isRead ? "font-semibold text-foreground" : "font-medium text-muted-foreground"
          )}>
            {n.title}
          </p>
          <p className="text-[11.5px] text-muted-foreground leading-relaxed line-clamp-2">
            {n.message}
          </p>
          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="text-[10px] text-muted-foreground/70">
              {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
            </span>
            <span className="text-border/60 text-[10px]">·</span>
            <span className="text-[9px] bg-muted px-1.5 py-0.5 rounded-md text-muted-foreground capitalize">
              {n.category}
            </span>
            {n.actionUrl && (
              <>
                <span className="text-border/60 text-[10px]">·</span>
                <span className="text-[10px] text-primary inline-flex items-center gap-0.5">
                  View <ArrowUpRight className="h-2.5 w-2.5" />
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Hover action buttons */}
      <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
        {!n.isRead && (
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="h-7 w-7 rounded-lg bg-background border border-border/80 shadow-sm text-muted-foreground hover:text-primary hover:bg-muted transition-colors"
            aria-label="Mark as read"
            disabled={isMarkingRead}
            onClick={(e) => { e.stopPropagation(); onMarkRead() }}
          >
            {isMarkingRead ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
          </Button>
        )}
        <Button
          type="button"
          variant="secondary"
          size="icon"
          className="h-7 w-7 rounded-lg bg-background border border-border/80 shadow-sm text-muted-foreground hover:text-rose-500 hover:border-rose-200/50 hover:bg-rose-500/5 transition-colors"
          aria-label="Delete notification"
          disabled={isDeleting}
          onClick={(e) => { e.stopPropagation(); onDelete() }}
        >
          {isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
        </Button>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export function NotificationsPopover() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<"all" | "unread">("all")
  const listRef = useRef<HTMLDivElement>(null)

  const { data: rawList, isLoading, isError, refetch, isFetching } = useNotifications()
  const markOneRead = useMarkNotificationAsRead()
  const markAllRead = useMarkAllNotificationsAsRead()
  const removeOne = useDeleteNotification()

  useNotificationStream()
  usePushNotifications()

  const notifications: InAppNotificationRow[] = Array.isArray(rawList)
    ? (rawList as Record<string, unknown>[]).map(mapApiToRow)
    : []

  const unreadCount = notifications.filter((n) => !n.isRead).length
  const filteredNotifications = filter === "unread"
    ? notifications.filter((n) => !n.isRead)
    : notifications

  const handleOpenChange = (o: boolean) => {
    setOpen(o)
    if (o) void refetch()
  }

  const onRowActivate = (n: InAppNotificationRow) => {
    if (!n.isRead) markOneRead.mutate(n.id)
    setOpen(false)
    if (n.actionUrl) {
      router.push(n.actionUrl.startsWith("/") ? n.actionUrl : `/${n.actionUrl}`)
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      {/* ── Bell trigger ── */}
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative shrink-0 rounded-full hover:bg-muted/80 focus-visible:bg-muted/80 focus-visible:ring-2 focus-visible:ring-primary/20 transition-all duration-200"
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        >
          <Bell className="h-[21px] w-[21px] text-muted-foreground hover:text-foreground transition-colors duration-200" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground ring-2 ring-background animate-pulse shadow-sm">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      {/*
        ── Panel ──
        Key layout rule:
          PopoverContent → flex flex-col, fixed height (h-[32rem] clamped to viewport)
          ├─ Header      → shrink-0
          ├─ Filter bar  → shrink-0
          └─ List        → flex-1 min-h-0 overflow-y-auto   ← THE key line
        
        `flex-1 min-h-0` lets the list grow into whatever space the header/filter
        leave behind; `min-h-0` overrides the default min-height:auto so the browser
        can actually shrink it and enable the scrollbar.
      */}
      <PopoverContent
        align="end"
        sideOffset={8}
        className={cn(
          // Fixed max height — panel won't grow beyond this
          "h-[min(88vh,34rem)] w-[min(100vw-1rem,26rem)]",
          // Flex column — children stack vertically
          "flex flex-col",
          // No internal padding (each section handles its own)
          "p-0 overflow-hidden",
          // Aesthetics
          "rounded-2xl border border-border/70 shadow-2xl bg-popover/98 backdrop-blur-md",
        )}
      >
        {/* ── Sticky Header ─────────────────────────────────────────────── */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-border/50 bg-muted/20">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-muted-foreground" />
            <span className="text-[14px] font-semibold text-foreground tracking-tight">Notifications</span>
            {unreadCount > 0 && (
              <Badge
                variant="secondary"
                className="px-2 py-0 text-[10px] font-bold bg-primary/10 text-primary border-none rounded-full"
              >
                {unreadCount}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            {/* Refresh */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80"
              aria-label="Refresh notifications"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              <RotateCcw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
            </Button>
            {/* Mark all read */}
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2.5 text-[11px] font-medium text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/80"
                disabled={markAllRead.isPending}
                onClick={() => markAllRead.mutate()}
              >
                {markAllRead.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <span className="flex items-center gap-1.5">
                    <CheckCheck className="h-3.5 w-3.5" />
                    All read
                  </span>
                )}
              </Button>
            )}
          </div>
        </div>

        {/* ── Filter Tab Bar ─────────────────────────────────────────────── */}
        <div className="shrink-0 px-3 py-2 border-b border-border/40 bg-muted/10">
          <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/20 gap-0.5">
            {(["all", "unread"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={cn(
                  "flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[11.5px] font-semibold rounded-md transition-all duration-200 cursor-pointer",
                  filter === tab
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab === "all" ? (
                  <>All <span className="text-muted-foreground font-normal">({notifications.length})</span></>
                ) : (
                  <>
                    Unread
                    {unreadCount > 0 && (
                      <span className={cn(
                        "inline-flex items-center justify-center px-1.5 py-0 rounded-full text-[9px] font-bold leading-5",
                        filter === "unread" ? "bg-primary text-primary-foreground" : "bg-muted-foreground/20 text-muted-foreground"
                      )}>
                        {unreadCount}
                      </span>
                    )}
                  </>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── Scrollable List ────────────────────────────────────────────────
            flex-1      → take all remaining vertical space
            min-h-0     → allow shrinking below natural height (enables scroll)
            overflow-y-auto → show scrollbar when content overflows
        ──────────────────────────────────────────────────────────────────── */}
        <div
          ref={listRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
        >
          {/* Loading */}
          {(isLoading || (isFetching && !rawList)) ? (
            <div className="flex flex-col items-center justify-center h-full min-h-40 gap-3 text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
              <span className="text-xs font-medium">Loading notifications…</span>
            </div>
          ) : isError ? (
            /* Error */
            <div className="flex flex-col items-center justify-center h-full min-h-40 gap-3 text-muted-foreground text-center px-6">
              <AlertCircle className="h-9 w-9 text-rose-400" />
              <div>
                <p className="text-sm font-semibold text-foreground">Failed to load</p>
                <p className="text-xs mt-0.5">Could not fetch notifications.</p>
              </div>
              <Button variant="outline" size="sm" className="h-8 border-border/80 text-xs" onClick={() => refetch()}>
                <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Retry
              </Button>
            </div>
          ) : filteredNotifications.length === 0 ? (
            /* Empty */
            <div className="flex flex-col items-center justify-center h-full min-h-40 gap-3 text-muted-foreground text-center px-6">
              <div className="h-14 w-14 rounded-2xl bg-muted/60 flex items-center justify-center border border-dashed border-border">
                <Inbox className="h-6 w-6 text-muted-foreground/60" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground/80">All caught up!</p>
                <p className="text-xs text-muted-foreground max-w-[200px]">
                  {filter === "unread" ? "No unread notifications." : "No notifications yet."}
                </p>
              </div>
            </div>
          ) : (
            /* Notification rows */
            <div className="py-1.5 space-y-0.5">
              {filteredNotifications.map((n) => (
                <NotificationRow
                  key={n.id}
                  n={n}
                  onActivate={() => onRowActivate(n)}
                  onMarkRead={() => markOneRead.mutate(n.id)}
                  onDelete={() => removeOne.mutate(n.id)}
                  isMarkingRead={markOneRead.isPending && markOneRead.variables === n.id}
                  isDeleting={removeOne.isPending && removeOne.variables === n.id}
                />
              ))}
              {/* Bottom padding so last item isn't flush against edge */}
              <div className="h-2" />
            </div>
          )}
        </div>

        {/* ── Footer ──────────────────────────────────────────────────────── */}
        {filteredNotifications.length > 0 && (
          <div className="shrink-0 border-t border-border/40 px-4 py-2.5 bg-muted/10 flex items-center justify-between gap-2">
            <span className="text-[10.5px] text-muted-foreground">
              {filteredNotifications.length} notification{filteredNotifications.length !== 1 ? "s" : ""}
            </span>
            {notifications.some((n) => n.isRead) && (
              <button
                className="text-[10.5px] text-muted-foreground hover:text-rose-500 transition-colors font-medium flex items-center gap-1"
                onClick={() => {
                  // delete all read ones
                  notifications.filter((n) => n.isRead).forEach((n) => removeOne.mutate(n.id))
                }}
              >
                <Trash2 className="h-3 w-3" /> Clear read
              </button>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
