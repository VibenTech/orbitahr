"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Bell,
  CheckCheck,
  AlertCircle,
  Loader2,
  Inbox,
  RotateCcw,
} from "lucide-react"

import { ProtectedRoute } from "@/components/auth/protected-route-v2"
import { ClientOnly } from "@/components/client-only"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ListSkeleton } from "@/components/ui/skeletons"
import { cn } from "@/lib/utils"
import {
  useNotifications,
  useMarkNotificationAsRead,
  useMarkAllNotificationsAsRead,
  useDeleteNotification,
} from "@/lib/hooks/use-dashboard"
import { NotificationItem } from "@/components/notifications/notification-item"
import { toRows, type InAppNotificationRow } from "@/components/notifications/notification-utils"
import { useTranslation } from "react-i18next"

function NotificationsContent() {
  const { t } = useTranslation()
  const router = useRouter()
  const [filter, setFilter] = useState<"all" | "unread">("all")

  const { data: rawList, isLoading, isError, refetch, isFetching } = useNotifications()
  const markOneRead = useMarkNotificationAsRead()
  const markAllRead = useMarkAllNotificationsAsRead()
  const removeOne = useDeleteNotification()

  const notifications = useMemo(() => toRows(rawList), [rawList])
  const unreadCount = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications])
  const filtered = useMemo(
    () => (filter === "unread" ? notifications.filter((n) => !n.isRead) : notifications),
    [notifications, filter]
  )

  const onRowActivate = (n: InAppNotificationRow) => {
    if (!n.isRead) markOneRead.mutate(n.id)
    if (n.actionUrl) {
      router.push(n.actionUrl.startsWith("/") ? n.actionUrl : `/${n.actionUrl}`)
    }
  }

  const showList = !isLoading && !isError && filtered.length > 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold tracking-tight">{t("notifications.title")}</h1>
            {unreadCount > 0 && (
              <Badge
                variant="secondary"
                className="rounded-full border-none bg-primary/10 text-primary"
              >
                {t("notifications.unreadCount", { count: unreadCount })}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {t("notifications.subtitle")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            <RotateCcw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
            {t("notifications.refresh")}
          </Button>
          <Button
            size="sm"
            className="gap-1.5"
            disabled={unreadCount === 0 || markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            {markAllRead.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCheck className="h-3.5 w-3.5" />
            )}
            {t("notifications.markAllAsRead")}
          </Button>
        </div>
      </div>

      {/* Filter tabs */}
      <div
        role="tablist"
        aria-label={t("notifications.filterAriaLabel")}
        className="flex w-fit gap-0.5 rounded-lg border border-border/20 bg-muted/60 p-0.5"
      >
        {(["all", "unread"] as const).map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={filter === tab}
            onClick={() => setFilter(tab)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-semibold transition-all duration-200",
              filter === tab
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab === "all"
              ? t("notifications.tabAll", { count: notifications.length })
              : t("notifications.tabUnread", { count: unreadCount })}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="rounded-2xl border border-border/60 bg-card">
        {isLoading || (isFetching && !rawList) ? (
          <div className="p-3">
            <ListSkeleton rows={6} />
          </div>
        ) : isError ? (
          <div className="flex min-h-60 flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground">
            <AlertCircle className="h-10 w-10 text-rose-400" />
            <div>
              <p className="text-sm font-semibold text-foreground">{t("notifications.failedToLoadTitle")}</p>
              <p className="mt-0.5 text-xs">{t("notifications.failedToLoadDescription")}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> {t("common.retry")}
            </Button>
          </div>
        ) : !showList ? (
          <div className="flex min-h-60 flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-border bg-muted/60">
              <Inbox className="h-7 w-7 text-muted-foreground/60" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold text-foreground/80">{t("notifications.emptyTitle")}</p>
              <p className="max-w-xs text-sm text-muted-foreground">
                {filter === "unread" ? t("notifications.emptyUnread") : t("notifications.emptyAll")}
              </p>
            </div>
          </div>
        ) : (
          <ul className="py-2">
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
    </div>
  )
}

export default function NotificationsPage() {
  return (
    <ProtectedRoute>
      <ClientOnly>
        <NotificationsContent />
      </ClientOnly>
    </ProtectedRoute>
  )
}
