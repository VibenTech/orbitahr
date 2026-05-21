"use client"

import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Bell,
  CheckCheck,
  AlertCircle,
  Loader2,
  Inbox,
  RotateCcw,
  ArrowRight,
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
import { NotificationItem } from "@/components/notifications/notification-item"
import { toRows, type InAppNotificationRow } from "@/components/notifications/notification-utils"

export function NotificationsPopover() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<"all" | "unread">("all")
  const scrollRef = useRef<HTMLDivElement>(null)

  const { data: rawList, isLoading, isError, refetch, isFetching } = useNotifications()
  const markOneRead = useMarkNotificationAsRead()
  const markAllRead = useMarkAllNotificationsAsRead()
  const removeOne = useDeleteNotification()

  useNotificationStream()
  usePushNotifications()

  const notifications = useMemo<InAppNotificationRow[]>(() => toRows(rawList), [rawList])
  const unreadCount = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications])
  const filtered = useMemo(
    () => (filter === "unread" ? notifications.filter((n) => !n.isRead) : notifications),
    [notifications, filter]
  )

  const loading = isLoading || (isFetching && !rawList)
  const errored = isError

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

  const goToAll = () => {
    setOpen(false)
    router.push("/notifications")
  }

  const showList = !loading && !errored && filtered.length > 0

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative shrink-0 rounded-full transition-all duration-200 hover:bg-muted/80 focus-visible:bg-muted/80 focus-visible:ring-2 focus-visible:ring-primary/20"
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        >
          <Bell className="h-[21px] w-[21px] text-muted-foreground transition-colors duration-200 hover:text-foreground" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 animate-pulse items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground shadow-sm ring-2 ring-background">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className={cn(
          // Cap overall height to the viewport; the list itself has an explicit
          // max-height so it always overflows + scrolls (no flex-height guesswork).
          "flex max-h-[85vh] w-[min(100vw-1rem,32rem)] flex-col",
          "overflow-hidden p-0",
          "rounded-2xl border border-border/70 bg-popover shadow-2xl",
        )}
      >
        {/* ── Fixed header ── */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/50 bg-muted px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-[14px] font-semibold tracking-tight text-foreground">Notifications</h2>
            {unreadCount > 0 && (
              <Badge
                variant="secondary"
                className="rounded-full border-none bg-primary/10 px-2 py-0 text-[10px] font-bold text-primary"
              >
                {unreadCount}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 rounded-lg text-muted-foreground hover:bg-muted/80 hover:text-foreground"
              aria-label="Refresh notifications"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              <RotateCcw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
            </Button>
          </div>
        </div>

        {/* ── Fixed filter tabs ── */}
        <div className="shrink-0 border-b border-border/40 bg-muted px-3 py-2">
          <div
            role="tablist"
            aria-label="Filter notifications"
            className="flex gap-0.5 rounded-lg border border-border/20 bg-muted/60 p-0.5"
          >
            {(["all", "unread"] as const).map((tab) => (
              <button
                key={tab}
                role="tab"
                aria-selected={filter === tab}
                onClick={() => setFilter(tab)}
                className={cn(
                  "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md py-1.5 text-[11.5px] font-semibold transition-all duration-200",
                  filter === tab
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab === "all" ? (
                  <>All <span className="font-normal text-muted-foreground">({notifications.length})</span></>
                ) : (
                  <>
                    Unread
                    {unreadCount > 0 && (
                      <span
                        className={cn(
                          "inline-flex items-center justify-center rounded-full px-1.5 py-0 text-[9px] font-bold leading-5",
                          filter === "unread"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted-foreground/20 text-muted-foreground"
                        )}
                      >
                        {unreadCount}
                      </span>
                    )}
                  </>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── Scrollable, virtualized list ── */}
        <div
          ref={scrollRef}
          role="feed"
          aria-busy={loading}
          aria-label="Notifications list"
          className="notif-scroll bg-card"
        >
          {loading ? (
            <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
              <span className="text-xs font-medium">Loading notifications…</span>
            </div>
          ) : errored ? (
            <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground">
              <AlertCircle className="h-9 w-9 text-rose-400" />
              <div>
                <p className="text-sm font-semibold text-foreground">Failed to load</p>
                <p className="mt-0.5 text-xs">Could not fetch notifications.</p>
              </div>
              <Button variant="outline" size="sm" className="h-8 border-border/80 text-xs" onClick={() => refetch()}>
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Retry
              </Button>
            </div>
          ) : !showList ? (
            <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-dashed border-border bg-muted/60">
                <Inbox className="h-6 w-6 text-muted-foreground/60" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground/80">All caught up!</p>
                <p className="max-w-[200px] text-xs text-muted-foreground">
                  {filter === "unread" ? "No unread notifications." : "No notifications yet."}
                </p>
              </div>
            </div>
          ) : (
            <ul className="w-full py-1.5">
              {filtered.map((n) => (
                <NotificationItem
                  key={n.id}
                  notification={n}
                  onActivate={() => onRowActivate(n)}
                  onMarkRead={() => markOneRead.mutate(n.id)}
                  onDelete={() => removeOne.mutate(n.id)}
                  isMarkingRead={markOneRead.isPending && markOneRead.variables === n.id}
                  isDeleting={removeOne.isPending && removeOne.variables === n.id}
                />
              ))}
            </ul>
          )}
        </div>

        {/* ── Sticky footer actions ── */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border/40 bg-muted px-3 py-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2.5 text-[11.5px] font-medium text-muted-foreground hover:text-foreground disabled:opacity-40"
            disabled={unreadCount === 0 || markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            {markAllRead.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCheck className="h-3.5 w-3.5" />
            )}
            Mark all as read
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1 px-2.5 text-[11.5px] font-semibold text-primary hover:bg-primary/10 hover:text-primary"
            onClick={goToAll}
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
