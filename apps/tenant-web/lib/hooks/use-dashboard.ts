"use client"

import { apiClient } from "@/lib/api"
import { useEffect } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

// Query Keys
export const dashboardKeys = {
  all: ['dashboard'] as const,
  admin: () => [...dashboardKeys.all, 'admin'] as const,
  hr: () => [...dashboardKeys.all, 'hr'] as const,
  manager: () => [...dashboardKeys.all, 'manager'] as const,
  employee: () => [...dashboardKeys.all, 'employee'] as const,
  stats: () => [...dashboardKeys.all, 'stats'] as const,
  recentActivities: () => [...dashboardKeys.all, 'recentActivities'] as const,
  upcomingEvents: () => [...dashboardKeys.all, 'upcomingEvents'] as const,
  notifications: () => [...dashboardKeys.all, 'notifications'] as const,
}

// Admin Dashboard Hooks
export function useAdminDashboard() {
  const { t } = useTranslation()
  return useQuery({
    queryKey: dashboardKeys.admin(),
    queryFn: async () => {
      const response = await apiClient.getAdminDashboard()
      if (!response.success) {
        throw new Error(response.message || t("dashboard.failed_fetch_admin", "Failed to fetch admin dashboard data"))
      }
      return response.data
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchOnWindowFocus: true,
  })
}

// HR Dashboard Hooks
export function useHRDashboard() {
  const { t } = useTranslation()
  return useQuery({
    queryKey: dashboardKeys.hr(),
    queryFn: async () => {
      const response = await apiClient.getHRDashboard()
      if (!response.success) {
        throw new Error(response.message || t("dashboard.failed_fetch_hr", "Failed to fetch HR dashboard data"))
      }
      return response.data
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchOnWindowFocus: true,
  })
}

// Manager Dashboard Hooks
export function useManagerDashboard() {
  const { t } = useTranslation()
  return useQuery({
    queryKey: dashboardKeys.manager(),
    queryFn: async () => {
      const response = await apiClient.getManagerDashboard()
      if (!response.success) {
        throw new Error(response.message || t("dashboard.failed_fetch_manager", "Failed to fetch manager dashboard data"))
      }
      return response.data
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchOnWindowFocus: true,
  })
}

// Employee Dashboard Hooks
export function useEmployeeDashboard() {
  const { t } = useTranslation()
  return useQuery({
    queryKey: dashboardKeys.employee(),
    queryFn: async () => {
      const response = await apiClient.getEmployeeDashboard()
      if (!response.success) {
        throw new Error(response.message || t("dashboard.failed_fetch_employee", "Failed to fetch employee dashboard data"))
      }
      return response.data
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    refetchOnWindowFocus: true,
  })
}

// General Dashboard Stats
export function useDashboardStats() {
  const { t } = useTranslation()
  return useQuery({
    queryKey: dashboardKeys.stats(),
    queryFn: async () => {
      const response = await apiClient.getDashboardStats()
      if (!response.success) {
        throw new Error(response.message || t("dashboard.failed_fetch_stats", "Failed to fetch dashboard stats"))
      }
      return response.data
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Recent Activities
export function useRecentActivities() {
  const { t } = useTranslation()
  return useQuery({
    queryKey: dashboardKeys.recentActivities(),
    queryFn: async () => {
      const response = await apiClient.getRecentActivities()
      if (!response.success) {
        throw new Error(response.message || t("dashboard.failed_fetch_activities", "Failed to fetch recent activities"))
      }
      return response.data || []
    },
    staleTime: 1 * 60 * 1000, // 1 minute
  })
}

// Upcoming Events
export function useUpcomingEvents() {
  const { t } = useTranslation()
  return useQuery({
    queryKey: dashboardKeys.upcomingEvents(),
    queryFn: async () => {
      const response = await apiClient.getUpcomingEvents()
      if (!response.success) {
        throw new Error(response.message || t("dashboard.failed_fetch_events", "Failed to fetch upcoming events"))
      }
      return response.data || []
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Notifications
export function useNotifications() {
  const { t } = useTranslation()
  return useQuery({
    queryKey: dashboardKeys.notifications(),
    queryFn: async () => {
      const response = await apiClient.getNotifications()
      if (!response.success) {
        throw new Error(response.message || t("notifications.failed_fetch", "Failed to fetch notifications"))
      }
      // The API returns { items: [...], total, unreadCount, ... } — extract the array.
      const data = response.data as any
      return (Array.isArray(data) ? data : (data?.items ?? [])) as Record<string, unknown>[]
    },
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  })
}

/**
 * useNotificationStream — subscribes to the SSE `/api/notifications/stream`
 * endpoint, invalidates the notification query, and shows an in-app toast
 * whenever a new unread count arrives that is higher than the current cached value.
 */
export function useNotificationStream() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  useEffect(() => {
    let es: EventSource | null = null
    let retryDelay = 3000
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let destroyed = false

    function connect() {
      if (destroyed) return
      es = new EventSource('/api/notifications/stream')

      es.onmessage = (event) => {
        retryDelay = 3000 // reset backoff on successful message
        try {
          const { count } = JSON.parse(event.data) as { count: number }
          const cached = queryClient.getQueryData<Record<string, unknown>[]>(dashboardKeys.notifications())
          const cachedUnread = Array.isArray(cached)
            ? cached.filter((n: any) => !n.isRead).length
            : -1
          if (count > cachedUnread) {
            const newCount = count - Math.max(0, cachedUnread)
            toast(t("notifications.new_count", { defaultValue: "{{count}} new notification(s)", count: newCount }), {
              description: t("notifications.click_bell", "Click the bell icon to view your notifications."),
            })
            queryClient.invalidateQueries({ queryKey: dashboardKeys.notifications() })
          }
        } catch { /* ignore malformed messages */ }
      }

      es.onerror = () => {
        es?.close()
        es = null
        if (!destroyed) {
          retryTimer = setTimeout(() => {
            retryDelay = Math.min(retryDelay * 2, 60_000)
            connect()
          }, retryDelay)
        }
      }
    }

    connect()

    return () => {
      destroyed = true
      if (retryTimer) clearTimeout(retryTimer)
      es?.close()
    }
  }, [queryClient, t])
}

// Notification Mutations
export function useMarkNotificationAsRead() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (notificationId: string) => {
      const response = await apiClient.markNotificationAsRead(notificationId)
      if (!response.success) {
        throw new Error(response.message || t("notifications.failed_mark_read", "Failed to mark notification as read"))
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dashboardKeys.notifications() })
    },
    onError: (error: Error) => {
      toast.error(error.message || t("notifications.failed_mark_read", "Failed to mark notification as read"))
    },
  })
}

export function useDeleteNotification() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (notificationId: string) => {
      const response = await apiClient.deleteNotification(notificationId)
      if (!response.success) {
        throw new Error(response.message || t("notifications.failed_delete", "Failed to delete notification"))
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dashboardKeys.notifications() })
      toast.success(t("notifications.delete_success", "Notification deleted successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("notifications.failed_delete", "Failed to delete notification"))
    },
  })
}

export function useMarkAllNotificationsAsRead() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  return useMutation({
    mutationFn: async () => {
      const response = await apiClient.markAllNotificationsAsRead()
      if (!response.success) {
        throw new Error(response.message || t("notifications.failed_mark_all_read", "Failed to mark all as read"))
      }
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dashboardKeys.notifications() })
    },
    onError: (error: Error) => {
      toast.error(error.message || t("notifications.failed_mark_all_read", "Failed to mark all as read"))
    },
  })
}

// Attendance Mutations
export function useCheckIn() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (data: { location?: string; notes?: string }) => {
      const response = await apiClient.checkIn(data)
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_check_in", "Failed to check in"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all dashboard queries to refresh data
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
      toast.success(t("attendance.toast.check_in_success", "Checked in successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("attendance.failed_check_in", "Failed to check in"))
    },
  })
}

export function useCheckOut() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (data: { location?: string; notes?: string }) => {
      const response = await apiClient.checkOut(data)
      if (!response.success) {
        throw new Error(response.message || t("attendance.failed_check_out", "Failed to check out"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all dashboard queries to refresh data
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
      toast.success(t("attendance.toast.check_out_success", "Checked out successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("attendance.failed_check_out", "Failed to check out"))
    },
  })
}

// Leave Request Mutations
export function useCreateLeaveRequest() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  
  return useMutation({
    mutationFn: async (data: {
      leaveType: string
      startDate: string
      endDate: string
      reason: string
      isHalfDay?: boolean
    }) => {
      const response = await apiClient.createLeaveRequest(data)
      if (!response.success) {
        throw new Error(response.message || t("leave.toast.create_failed", "Failed to create leave request"))
      }
      return response.data
    },
    onSuccess: () => {
      // Invalidate all dashboard queries to refresh data
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
      toast.success(t("leave.toast.create_success", "Leave request created successfully!"))
    },
    onError: (error: Error) => {
      toast.error(error.message || t("leave.toast.create_failed", "Failed to create leave request"))
    },
  })
}

// Utility function to invalidate all dashboard data
export function useInvalidateDashboard() {
  const queryClient = useQueryClient()
  
  return () => {
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all })
  }
}

// My Tasks hook (tasks assigned to the current employee)
export function useMyTasks(status?: string) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: ['my-tasks', status],
    queryFn: async () => {
      const response = await apiClient.getMyTasks({ status, limit: 10 })
      if (!response.success) {
        throw new Error(response.message || t("tasks.failed_fetch", "Failed to fetch tasks"))
      }
      return (response.data as any[]) || []
    },
    staleTime: 2 * 60 * 1000,
  })
}

// Upcoming public holidays hook
export function useUpcomingHolidays(limit = 5) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: ['upcoming-holidays', limit],
    queryFn: async () => {
      const response = await apiClient.getUpcomingHolidays(limit)
      if (!response.success) {
        throw new Error(response.message || t("settings.holidays.failed_fetch", "Failed to fetch upcoming holidays"))
      }
      return (response.data as any[]) || []
    },
    staleTime: 60 * 60 * 1000, // 1 hour — holidays don't change often
  })
}
