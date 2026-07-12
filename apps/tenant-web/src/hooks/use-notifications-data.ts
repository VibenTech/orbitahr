"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";

// ── Types ────────────────────────────────────────────────────────────────────

export type AppNotification = {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  category: string;
  icon?: string | null;
  isRead: boolean;
  actionUrl?: string | null;
  archivedAt?: string | null;
  createdAt: string;
};

export type NotificationListResult = {
  items: AppNotification[];
  total: number;
  unreadCount: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type NotificationStats = {
  unread: number;
  today: number;
  week: number;
  archived: number;
};

const QK = {
  list: ["notifications-list"] as const,
  stats: ["notifications-stats"] as const,
  unread: ["notifications-unread"] as const,
};

function useInvalidate() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: QK.list });
    qc.invalidateQueries({ queryKey: QK.stats });
    qc.invalidateQueries({ queryKey: QK.unread });
  };
}

// ── Queries ──────────────────────────────────────────────────────────────────

export function useNotificationsList() {
  return useQuery<NotificationListResult>({
    queryKey: QK.list,
    queryFn: async () => {
      const res = await apiRequest<NotificationListResult>("/api/notifications?limit=100");
      return (res.data ?? { items: [], total: 0, unreadCount: 0, page: 1, limit: 100, totalPages: 0 }) as NotificationListResult;
    },
    refetchInterval: 20000,
  });
}

export function useNotificationStats() {
  return useQuery<NotificationStats>({
    queryKey: QK.stats,
    queryFn: async () => {
      const res = await apiRequest<NotificationStats>("/api/notifications/stats");
      return (res.data ?? { unread: 0, today: 0, week: 0, archived: 0 }) as NotificationStats;
    },
    refetchInterval: 30000,
  });
}

export function useUnreadCount() {
  return useQuery<number>({
    queryKey: QK.unread,
    queryFn: async () => {
      const res = await apiRequest<{ count: number }>("/api/notifications/unread-count");
      return res.data?.count ?? 0;
    },
    refetchInterval: 20000,
  });
}

// ── Mutations ────────────────────────────────────────────────────────────────

export function useMarkNotificationRead() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (id: string) => { await apiRequest(`/api/notifications/${id}/read`, { method: "PUT" }); },
    onSuccess: invalidate,
  });
}

export function useMarkAllRead() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async () => { await apiRequest("/api/notifications/read-all", { method: "PUT" }); },
    onSuccess: invalidate,
  });
}

export function useArchiveNotification() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, undo }: { id: string; undo?: boolean }) => {
      await apiRequest(`/api/notifications/${id}/archive${undo ? "?undo=1" : ""}`, { method: "PUT" });
    },
    onSuccess: invalidate,
  });
}

export function useArchiveAllRead() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async () => { await apiRequest("/api/notifications/archive-read", { method: "PUT" }); },
    onSuccess: invalidate,
  });
}

export function useDeleteNotification() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async (id: string) => { await apiRequest(`/api/notifications/${id}`, { method: "DELETE" }); },
    onSuccess: invalidate,
  });
}
