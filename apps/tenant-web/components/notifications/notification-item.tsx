"use client"

import { memo } from "react"
import { formatDistanceToNow } from "date-fns"
import { Trash2, Loader2, Eye, ArrowUpRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  iconFor,
  iconColors,
  accentColor,
  type InAppNotificationRow,
} from "./notification-utils"

export interface NotificationItemProps {
  notification: InAppNotificationRow
  onActivate: () => void
  onMarkRead: () => void
  onDelete: () => void
  isMarkingRead: boolean
  isDeleting: boolean
}

function NotificationItemImpl({
  notification: n,
  onActivate,
  onMarkRead,
  onDelete,
  isMarkingRead,
  isDeleting,
}: NotificationItemProps) {
  const Icon = iconFor(n.type, n.category)

  return (
    <li className="group relative list-none px-2 py-1">
      <div
        role="button"
        tabIndex={0}
        aria-label={`${n.isRead ? "Read" : "Unread"} notification: ${n.title}. ${n.message}`}
        onClick={onActivate}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            onActivate()
          }
        }}
        className={cn(
          "flex gap-3 overflow-hidden rounded-xl p-3 text-left outline-none cursor-pointer",
          "border transition-all duration-150",
          "hover:border-border hover:bg-muted/40 hover:shadow-sm",
          "focus-visible:ring-2 focus-visible:ring-primary/40",
          !n.isRead
            ? "border-primary/20 bg-primary/[0.04]"
            : "border-border/50 bg-card"
        )}
      >
        {/* Unread accent bar */}
        {!n.isRead && (
          <span
            aria-hidden
            className={cn(
              "absolute left-0 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r-full",
              accentColor(n.type, n.category)
            )}
          />
        )}

        {/* Icon / avatar */}
        <div
          aria-hidden
          className={cn(
            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
            iconColors(n.type, n.category)
          )}
        >
          <Icon className="h-[17px] w-[17px]" />
        </div>

        {/* Text */}
        <div className="min-w-0 flex-1 space-y-0.5 pr-16">
          <p
            className={cn(
              "text-[12.5px] leading-snug line-clamp-1",
              !n.isRead ? "font-semibold text-foreground" : "font-medium text-muted-foreground"
            )}
          >
            {n.title}
          </p>
          <p className="line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">
            {n.message}
          </p>
          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="text-[10px] text-muted-foreground/70">
              {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
            </span>
            <span className="text-[10px] text-border/60">·</span>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[9px] capitalize text-muted-foreground">
              {n.category}
            </span>
            {n.actionUrl && (
              <>
                <span className="text-[10px] text-border/60">·</span>
                <span className="inline-flex items-center gap-0.5 text-[10px] text-primary">
                  View <ArrowUpRight className="h-2.5 w-2.5" />
                </span>
              </>
            )}
          </div>
        </div>

        {/* Unread dot indicator */}
        {!n.isRead && (
          <span
            aria-hidden
            className={cn(
              "absolute right-3 top-3 h-2 w-2 rounded-full",
              accentColor(n.type, n.category)
            )}
          />
        )}
      </div>

      {/* Hover / focus actions */}
      <div className="absolute right-4 top-1/2 flex -translate-y-1/2 items-center gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
        {!n.isRead && (
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="h-7 w-7 rounded-lg border border-border/80 bg-background text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-primary"
            aria-label="Mark as read"
            disabled={isMarkingRead}
            onClick={(e) => {
              e.stopPropagation()
              onMarkRead()
            }}
          >
            {isMarkingRead ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
          </Button>
        )}
        <Button
          type="button"
          variant="secondary"
          size="icon"
          className="h-7 w-7 rounded-lg border border-border/80 bg-background text-muted-foreground shadow-sm transition-colors hover:border-rose-200/50 hover:bg-rose-500/5 hover:text-rose-500"
          aria-label="Delete notification"
          disabled={isDeleting}
          onClick={(e) => {
            e.stopPropagation()
            onDelete()
          }}
        >
          {isDeleting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>
    </li>
  )
}

export const NotificationItem = memo(NotificationItemImpl)
