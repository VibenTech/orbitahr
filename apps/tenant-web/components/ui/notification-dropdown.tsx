"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Bell,
  X,
  Clock,
  Calendar,
  DollarSign,
  AlertCircle,
  CheckCircle,
  Info,
  AlertTriangle,
} from "lucide-react"
import { cn } from "@/lib/utils"

export interface Notification {
  id: string
  title: string
  message: string
  type: "info" | "success" | "warning" | "error"
  timestamp: string
  isRead: boolean
  category: "attendance" | "leave" | "payroll" | "system" | "general"
  actionUrl?: string
}

interface NotificationDropdownProps {
  notifications: Notification[]
  onMarkAsRead: (id: string) => void
  onMarkAllAsRead: () => void
  onDelete: (id: string) => void
  unreadCount: number
}

const mockNotifications: Notification[] = [
  {
    id: "1",
    title: "Leave Request Approved",
    message: "Your leave request for Dec 25-27 has been approved by your manager.",
    type: "success",
    timestamp: "2 hours ago",
    isRead: false,
    category: "leave",
    actionUrl: "/leave/requests",
  },
  {
    id: "2",
    title: "Payroll Processed",
    message: "Your December payroll has been processed and will be deposited within 2 business days.",
    type: "info",
    timestamp: "4 hours ago",
    isRead: false,
    category: "payroll",
    actionUrl: "/payroll",
  },
  {
    id: "3",
    title: "Attendance Reminder",
    message: "You have not checked in today. Please check in if you are working.",
    type: "warning",
    timestamp: "6 hours ago",
    isRead: true,
    category: "attendance",
    actionUrl: "/attendance/check-in",
  },
  {
    id: "4",
    title: "System Maintenance",
    message: "Scheduled maintenance will occur tonight from 11 PM to 1 AM.",
    type: "info",
    timestamp: "1 day ago",
    isRead: true,
    category: "system",
  },
  {
    id: "5",
    title: "Performance Review Due",
    message: "Your quarterly performance review is due next week. Please complete it by Friday.",
    type: "warning",
    timestamp: "2 days ago",
    isRead: true,
    category: "general",
    actionUrl: "/reviews",
  },
  {
    id: "6",
    title: "New Project Assignment",
    message: 'You have been assigned to the new client project "E-commerce Platform".',
    type: "info",
    timestamp: "3 days ago",
    isRead: false,
    category: "general",
    actionUrl: "/projects",
  },
  {
    id: "7",
    title: "Team Meeting Reminder",
    message: "Weekly team standup is scheduled for tomorrow at 10:00 AM.",
    type: "info",
    timestamp: "4 days ago",
    isRead: true,
    category: "general",
  },
  {
    id: "8",
    title: "Payroll Processing Complete",
    message: "Your salary for this month has been processed.",
    type: "success",
    timestamp: "5 days ago",
    isRead: true,
    category: "payroll",
  },
  {
    id: "9",
    title: "Training Session Available",
    message: 'A new training session on "Advanced React Patterns" is now available.',
    type: "info",
    timestamp: "1 week ago",
    isRead: false,
    category: "general",
    actionUrl: "/training",
  },
  {
    id: "10",
    title: "Office Equipment Update",
    message: "New ergonomic chairs have been installed in the office.",
    type: "info",
    timestamp: "1 week ago",
    isRead: true,
    category: "system",
  },
]

function getNotificationIcon(type: Notification["type"], category: Notification["category"]) {
  if (category === "attendance") return <Clock className="h-4 w-4" />
  if (category === "leave") return <Calendar className="h-4 w-4" />
  if (category === "payroll") return <DollarSign className="h-4 w-4" />
  if (category === "system") return <AlertCircle className="h-4 w-4" />
  switch (type) {
    case "success": return <CheckCircle className="h-4 w-4" />
    case "warning": return <AlertTriangle className="h-4 w-4" />
    case "error": return <AlertCircle className="h-4 w-4" />
    default: return <Info className="h-4 w-4" />
  }
}

function getNotificationColor(type: Notification["type"]) {
  switch (type) {
    case "success": return "text-green-600"
    case "warning": return "text-yellow-600"
    case "error": return "text-red-600"
    default: return "text-blue-600"
  }
}

export function NotificationDropdown({
  notifications = mockNotifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onDelete,
  unreadCount,
}: NotificationDropdownProps) {
  const [open, setOpen] = useState(false)

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.isRead) {
      onMarkAsRead(notification.id)
    }
    if (notification.actionUrl) {
      window.location.href = notification.actionUrl
    }
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative hover:bg-emerald-50 hover:text-emerald-600 transition-all duration-200 group"
        >
          <Bell className="h-5 w-5 group-hover:scale-110 transition-transform duration-200" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center rounded-full bg-emerald-500 text-white text-xs font-medium animate-pulse">
              {unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-80 sm:w-96 p-0 shadow-lg"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-muted-foreground" />
            <span className="font-semibold text-sm">Notifications</span>
            {unreadCount > 0 && (
              <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-xs px-1.5 py-0">
                {unreadCount} new
              </Badge>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              onClick={onMarkAllAsRead}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Mark all read
            </button>
          )}
        </div>

        <Separator />

        {/* Notification List */}
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center px-4">
            <Bell className="h-10 w-10 text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">No notifications</p>
            <p className="text-xs text-muted-foreground/70 mt-1">
              You&apos;re all caught up
            </p>
          </div>
        ) : (
          <div className="overflow-y-auto max-h-[420px]">
            {notifications.map((notification, index) => (
              <div key={notification.id}>
                <div
                  className={cn(
                    "flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors hover:bg-muted/50 group",
                    !notification.isRead && "bg-emerald-50/60 dark:bg-emerald-950/20"
                  )}
                  onClick={() => handleNotificationClick(notification)}
                >
                  {/* Icon */}
                  <div
                    className={cn(
                      "flex-shrink-0 mt-0.5",
                      !notification.isRead
                        ? getNotificationColor(notification.type)
                        : "text-muted-foreground"
                    )}
                  >
                    {getNotificationIcon(notification.type, notification.category)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1">
                      <p
                        className={cn(
                          "text-sm leading-tight",
                          !notification.isRead ? "font-semibold" : "font-medium text-muted-foreground"
                        )}
                      >
                        {notification.title}
                      </p>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {!notification.isRead && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                        )}
                        <button
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:text-destructive"
                          onClick={(e) => {
                            e.stopPropagation()
                            onDelete(notification.id)
                          }}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                      {notification.message}
                    </p>

                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-xs text-muted-foreground/70">
                        {notification.timestamp}
                      </span>
                      <Badge variant="outline" className="text-xs capitalize py-0 h-4">
                        {notification.category}
                      </Badge>
                    </div>
                  </div>
                </div>
                {index < notifications.length - 1 && (
                  <Separator className="mx-4 w-auto opacity-50" />
                )}
              </div>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

// Hook for managing notifications
export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>(mockNotifications)

  const markAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    )
  }

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
  }

  const deleteNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length

  return { notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification }
}
