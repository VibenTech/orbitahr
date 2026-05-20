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
  if (category === "communication") return "text-violet-500 dark:text-violet-400"
  switch (type) {
    case "success":
      return "text-green-600 dark:text-green-400"
    case "warning":
      return "text-amber-600 dark:text-amber-400"
    case "error":
      return "text-destructive"
    default:
      return "text-primary"
  }
}

export function NotificationsPopover() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const { data: rawList, isLoading, isError, refetch, isFetching } = useNotifications()
  const markOneRead = useMarkNotificationAsRead()
  const markAllRead = useMarkAllNotificationsAsRead()
  const removeOne = useDeleteNotification()

  // Open SSE stream so the badge count updates live (within 25 s)
  useNotificationStream()
  // Request browser push permission and register the subscription once.
  usePushNotifications()

  const notifications: InAppNotificationRow[] = Array.isArray(rawList)
    ? (rawList as Record<string, unknown>[]).map(mapApiToRow)
    : []

  const unreadCount = notifications.filter((n) => !n.isRead).length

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
          className="relative shrink-0"
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -right-0.5 -top-0.5 h-5 min-w-5 px-1 flex items-center justify-center p-0 text-[10px] font-semibold"
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex max-h-[min(92vh,32rem)] w-[min(100vw-2rem,22rem)] flex-col overflow-hidden p-0 shadow-lg border-border"
        sideOffset={8}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-2">
          <span className="text-sm font-semibold text-foreground">Notifications</span>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs text-muted-foreground"
                disabled={markAllRead.isPending}
                aria-label="Mark all notifications as read"
                onClick={() => markAllRead.mutate()}
              >
                {markAllRead.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <>
                    <CheckCheck className="h-3.5 w-3.5 mr-1" />
                    Mark all read
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        {/* Explicit height so Radix ScrollArea viewport gets a bounded box (flex parents alone often don't). */}
        <ScrollArea
          className="w-full min-h-0 flex-1"
          style={{ height: "min(72vh, 24rem)", maxHeight: "min(72vh, 24rem)" }}
        >
          <div className="p-1">
            {isLoading || (isFetching && !rawList) ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
                <span className="sr-only">Loading notifications</span>
              </div>
            ) : isError ? (
              <div className="px-3 py-8 text-center text-sm text-muted-foreground">
                Could not load notifications.
                <Button variant="link" className="h-auto p-0 ml-1" onClick={() => refetch()}>
                  Retry
                </Button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                You're all caught up
              </div>
            ) : (
              notifications.map((n, i) => {
                const Icon = iconFor(n.type, n.category)
                const previewLen = 80
                const previewMsg =
                  n.message && n.message.length > previewLen ? `${n.message.slice(0, previewLen)}…` : (n.message || "")
                const rowLabel = `${n.isRead ? "Read notification" : "Unread notification"}: ${n.title}. ${previewMsg}`
                return (
                  <div key={n.id}>
                    {i > 0 && <Separator className="my-0.5" />}
                    <div
                      role="button"
                      tabIndex={0}
                      className={cn(
                        "group flex gap-2 rounded-md px-2 py-2 text-left outline-none transition-colors",
                        "hover:bg-muted/80 focus-visible:bg-muted/80 cursor-pointer",
                        !n.isRead && "bg-primary/5 border-l-2 border-l-primary",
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
                      <div
                        className={cn(
                          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background",
                          iconClass(n.type, n.category),
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={cn(
                              "text-sm leading-snug line-clamp-2",
                              !n.isRead ? "font-semibold text-foreground" : "font-medium text-muted-foreground",
                            )}
                          >
                            {n.title}
                          </p>
                          <div className="flex shrink-0 items-center gap-0.5">
                            {!n.isRead && (
                              <span className="relative inline-flex shrink-0 items-center">
                                <span className="sr-only">Unread</span>
                                <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
                              </span>
                            )}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 opacity-70 hover:opacity-100 focus-visible:opacity-100 text-muted-foreground hover:text-destructive"
                              aria-label={`Delete notification: ${n.title}`}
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
                        <p className="text-xs text-muted-foreground line-clamp-3">{n.message}</p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                          <span>
                            {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                          </span>
                          <span className="text-border">·</span>
                          <span>{n.category}</span>
                          {n.actionUrl && (
                            <>
                              <span className="text-border">·</span>
                              <span className="text-primary">Open</span>
                            </>
                          )}
                        </div>
                      </div>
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
