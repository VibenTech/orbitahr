"use client"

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
  Sparkles,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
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
type RowCategory = "attendance" | "leave" | "payroll" | "system" | "general" | "communication" | "interview" | "task" | "project" | "asset" | "disciplinary" | "offboarding" | "performance"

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
    case "success":
      return CheckCircle
    case "warning":
      return AlertTriangle
    case "error":
      return AlertCircle
    default:
      return Info
  }
}

function iconClass(type: RowType, category?: RowCategory) {
  if (category === "communication") {
    return "text-violet-500 bg-violet-500/10 dark:text-violet-400 dark:bg-violet-400/10 border-violet-500/20"
  }
  switch (type) {
    case "success":
      return "text-emerald-500 bg-emerald-500/10 dark:text-emerald-400 dark:bg-emerald-400/10 border-emerald-500/20"
    case "warning":
      return "text-amber-500 bg-amber-500/10 dark:text-amber-400 dark:bg-amber-400/10 border-amber-500/20"
    case "error":
      return "text-rose-500 bg-rose-500/10 dark:text-rose-400 dark:bg-rose-400/10 border-rose-500/20"
    default:
      return "text-sky-500 bg-sky-500/10 dark:text-sky-400 dark:bg-sky-400/10 border-sky-500/20"
  }
}

function rowLeftBorder(type: RowType, category?: RowCategory) {
  if (category === "communication") return "border-l-violet-500/70 shadow-[inset_3px_0_0_0_rgba(139,92,246,0.2)]"
  switch (type) {
    case "success":
      return "border-l-emerald-500/70 shadow-[inset_3px_0_0_0_rgba(16,185,129,0.2)]"
    case "warning":
      return "border-l-amber-500/70 shadow-[inset_3px_0_0_0_rgba(245,158,11,0.2)]"
    case "error":
      return "border-l-rose-500/70 shadow-[inset_3px_0_0_0_rgba(239,68,68,0.2)]"
    default:
      return "border-l-sky-500/70 shadow-[inset_3px_0_0_0_rgba(14,165,233,0.2)]"
  }
}

export function NotificationsPopover() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<"all" | "unread">("all")
  
  const { data: rawList, isLoading, isError, refetch, isFetching } = useNotifications()
  const markOneRead = useMarkNotificationAsRead()
  const markAllRead = useMarkAllNotificationsAsRead()
  const removeOne = useDeleteNotification()

  // Open SSE stream so the badge count updates live
  useNotificationStream()
  // Request browser push permission and register the subscription
  usePushNotifications()

  const notifications: InAppNotificationRow[] = Array.isArray(rawList)
    ? (rawList as Record<string, unknown>[]).map(mapApiToRow)
    : []

  const unreadCount = notifications.filter((n) => !n.isRead).length

  const filteredNotifications = notifications.filter((n) => {
    if (filter === "unread") return !n.isRead
    return true
  })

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
            <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground ring-2 ring-background animate-pulse shadow-sm">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex max-h-[min(92vh,36rem)] w-[min(100vw-1.5rem,24rem)] flex-col overflow-hidden p-0 shadow-2xl border border-border/80 rounded-2xl backdrop-blur-md bg-popover/95"
        sideOffset={8}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/60 px-4 py-3 bg-muted/20">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold text-foreground tracking-tight">Notifications</span>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="px-2 py-0.5 text-[10px] font-semibold bg-primary/10 text-primary hover:bg-primary/25 border-none rounded-full">
                {unreadCount} unread
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/80 transition-all duration-200"
                disabled={markAllRead.isPending}
                onClick={() => markAllRead.mutate()}
              >
                {markAllRead.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <div className="flex items-center gap-1.5 font-medium">
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Mark all read</span>
                  </div>
                )}
              </Button>
            )}
          </div>
        </div>

        {/* Custom Segmented Sliders/Filters */}
        <div className="px-4 py-2 border-b border-border/40 bg-muted/10 shrink-0">
          <div className="flex bg-muted/50 p-0.5 rounded-lg border border-border/20">
            <button
              onClick={() => setFilter("all")}
              className={cn(
                "flex-1 text-center py-1.5 text-xs font-semibold rounded-md transition-all duration-200 cursor-pointer",
                filter === "all"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              All ({notifications.length})
            </button>
            <button
              onClick={() => setFilter("unread")}
              className={cn(
                "flex-1 text-center py-1.5 text-xs font-semibold rounded-md transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5",
                filter === "unread"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span className={cn(
                  "inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-[9px] font-bold",
                  filter === "unread" ? "bg-primary text-primary-foreground" : "bg-muted-foreground/20 text-muted-foreground"
                )}>
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Scrollable Container */}
        <ScrollArea
          className="w-full min-h-0 flex-1 notification-scroll-area"
          style={{ height: "min(68vh, 26rem)", maxHeight: "min(68vh, 26rem)" }}
        >
          <div className="p-2 space-y-1">
            {isLoading || (isFetching && !rawList) ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
                <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden />
                <span className="text-xs font-medium tracking-wide">Loading your updates...</span>
              </div>
            ) : isError ? (
              <div className="px-4 py-12 text-center text-sm text-muted-foreground flex flex-col items-center gap-3">
                <AlertCircle className="h-8 w-8 text-rose-400" />
                <p>Could not load notifications.</p>
                <Button variant="outline" size="sm" className="h-8 mt-1 border-border/80" onClick={() => refetch()}>
                  Retry
                </Button>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="py-16 text-center text-sm text-muted-foreground flex flex-col items-center justify-center gap-3">
                <div className="h-12 w-12 rounded-full bg-muted/60 flex items-center justify-center border border-dashed border-border animate-pulse">
                  <Inbox className="h-6 w-6 text-muted-foreground/80" />
                </div>
                <div className="space-y-0.5">
                  <p className="font-semibold text-foreground/80 text-[13.5px]">All caught up!</p>
                  <p className="text-xs text-muted-foreground max-w-[200px]">
                    {filter === "unread" ? "You have no unread notifications." : "No new notifications found at this time."}
                  </p>
                </div>
              </div>
            ) : (
              filteredNotifications.map((n, i) => {
                const Icon = iconFor(n.type, n.category)
                const previewLen = 95
                const previewMsg =
                  n.message && n.message.length > previewLen ? `${n.message.slice(0, previewLen)}…` : (n.message || "")
                const rowLabel = `${n.isRead ? "Read notification" : "Unread notification"}: ${n.title}. ${previewMsg}`
                
                return (
                  <div key={n.id} className="relative group">
                    <div
                      role="button"
                      tabIndex={0}
                      className={cn(
                        "flex gap-3 rounded-xl p-3 text-left outline-none transition-all duration-200 border border-transparent",
                        "hover:bg-muted/50 focus-visible:bg-muted/50 cursor-pointer relative",
                        !n.isRead 
                          ? "bg-primary/[0.02] dark:bg-primary/[0.01] border-l-[3.5px] border-y-border/20 border-r-border/20" 
                          : "opacity-75 hover:opacity-100 border-l-[3.5px] border-l-transparent",
                        !n.isRead && rowLeftBorder(n.type, n.category)
                      )}
                      aria-label={rowLabel}
                      onClick={() => onRowActivate(n)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault()
                          onRowActivate(n)
                        }
                      }}
                    >
                      {/* Icon Container with soft gradient background */}
                      <div
                        className={cn(
                          "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all duration-200",
                          iconClass(n.type, n.category),
                        )}
                      >
                        <Icon className="h-[17px] w-[17px]" />
                      </div>

                      {/* Text details */}
                      <div className="min-w-0 flex-1 space-y-1 pr-6">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={cn(
                              "text-xs leading-snug tracking-tight line-clamp-2",
                              !n.isRead ? "font-semibold text-foreground" : "font-medium text-muted-foreground/90",
                            )}
                          >
                            {n.title}
                          </p>
                        </div>
                        
                        <p className="text-xs text-muted-foreground/85 leading-relaxed line-clamp-2">{n.message}</p>
                        
                        {/* Footer row */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 text-[10px] uppercase font-semibold tracking-wide text-muted-foreground/60">
                          <span>
                            {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                          </span>
                          <span className="text-border/60">·</span>
                          <span className="text-[9px] bg-muted px-1.5 py-0.5 rounded-md text-muted-foreground">{n.category}</span>
                          {n.actionUrl && (
                            <>
                              <span className="text-border/60">·</span>
                              <span className="text-primary hover:underline inline-flex items-center gap-0.5">
                                View <ArrowUpRight className="h-2.5 w-2.5" />
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Translucent Hover Quick Action Overlay */}
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200 pr-1">
                      {!n.isRead && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="icon"
                          className="h-7 w-7 rounded-lg bg-background border border-border/80 shadow-sm text-muted-foreground hover:text-primary transition-colors hover:bg-muted duration-150"
                          aria-label="Mark as read"
                          onClick={(e) => {
                            e.stopPropagation()
                            markOneRead.mutate(n.id)
                          }}
                          disabled={markOneRead.isPending}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        className="h-7 w-7 rounded-lg bg-background border border-border/80 shadow-sm text-muted-foreground hover:text-rose-500 hover:border-rose-200/50 transition-colors hover:bg-rose-500/5 duration-150"
                        aria-label={`Delete notification`}
                        onClick={(e) => {
                          e.stopPropagation()
                          removeOne.mutate(n.id)
                        }}
                        disabled={removeOne.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
