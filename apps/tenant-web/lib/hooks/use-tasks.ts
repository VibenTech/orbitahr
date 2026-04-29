"use client"

import { apiClient } from "@/lib/api"
import { useAuthStore } from "@/lib/stores/auth-store"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"
import { toast } from "sonner"

export const taskKeys = {
  all: ["tasks"] as const,
  byProject: (projectId: string) => [...taskKeys.all, "project", projectId] as const,
  detail: (taskId: string) => [...taskKeys.all, "detail", taskId] as const,
}

// ── Queries ──────────────────────────────────────────────────────────────────

export function useProjectTasks(projectId: string) {
  return useQuery({
    queryKey: taskKeys.byProject(projectId),
    queryFn: async () => {
      const res = await apiClient.getTasksByProject(projectId)
      if (!res.success) throw new Error(res.message || "Failed to fetch tasks")
      return (res.data as any[]) ?? []
    },
    enabled: !!projectId,
    staleTime: 30 * 1000, // 30s — SSE keeps it fresh
  })
}

// ── SSE real-time hook ───────────────────────────────────────────────────────

export function useTaskStream(projectId: string) {
  const queryClient = useQueryClient()
  const { getToken } = useAuthStore()
  const esRef = useRef<EventSource | null>(null)

  useEffect(() => {
    if (!projectId) return

    const token = getToken()
    if (!token) return

    // Build SSE URL — same base-URL logic as ApiClient
    const hostname = typeof window !== "undefined" ? window.location.hostname : ""
    const parts = hostname.split(".")
    const apiBase =
      parts.length >= 3
        ? window.location.origin
        : process.env["NEXT_PUBLIC_API_URL"] || "http://localhost:4002"

    // We can't set Authorization header on EventSource, so pass token as query param
    const url = `${apiBase}/api/tasks/project/${projectId}/stream?token=${encodeURIComponent(token)}`

    const es = new EventSource(url)
    esRef.current = es

    const invalidate = () =>
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })

    const invalidateProject = () =>
      queryClient.invalidateQueries({ queryKey: ["project", projectId] })

    es.addEventListener("task_created", invalidate)
    es.addEventListener("task_updated", invalidate)
    es.addEventListener("task_deleted", invalidate)
    es.addEventListener("comment_added", invalidate)
    es.addEventListener("columns_updated", () => {
      invalidate()
      invalidateProject()
    })

    es.onerror = () => {
      // EventSource auto-reconnects; nothing to do
    }

    return () => {
      es.close()
      esRef.current = null
    }
  }, [projectId, getToken, queryClient])
}

// ── Mutations ────────────────────────────────────────────────────────────────

export function useCreateTask(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: {
      title: string
      description?: string
      status?: string
      priority?: string
      dueDate?: string
      assignedUserIds?: string[]
    }) => apiClient.createTask({ ...data, projectId }),
    onSuccess: (res) => {
      if (!res.success) throw new Error(res.message)
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
      toast.success("Task created")
    },
    onError: (err: Error) => toast.error(err.message || "Failed to create task"),
  })
}

export function useUpdateTask(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      taskId,
      data,
    }: {
      taskId: string
      data: {
        title?: string
        description?: string
        status?: string
        priority?: string
        dueDate?: string | null
        assignedUserIds?: string[]
      }
    }) => apiClient.updateTask(taskId, data),
    onMutate: async ({ taskId, data }) => {
      // Optimistic update for instant Kanban feel
      await queryClient.cancelQueries({ queryKey: taskKeys.byProject(projectId) })
      const previous = queryClient.getQueryData(taskKeys.byProject(projectId))
      queryClient.setQueryData(taskKeys.byProject(projectId), (old: any[]) =>
        (old ?? []).map((t) => (t.id === taskId ? { ...t, ...data } : t)),
      )
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous)
        queryClient.setQueryData(taskKeys.byProject(projectId), ctx.previous)
      toast.error("Failed to update task")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
    },
  })
}

export function useDeleteTask(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (taskId: string) => apiClient.deleteTask(taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
      toast.success("Task deleted")
    },
    onError: () => toast.error("Failed to delete task"),
  })
}

export function useAddComment(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ taskId, content }: { taskId: string; content: string }) =>
      apiClient.addTaskComment(taskId, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
    },
    onError: () => toast.error("Failed to add comment"),
  })
}

export function useDeleteComment(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ taskId, commentId }: { taskId: string; commentId: string }) =>
      apiClient.deleteTaskComment(taskId, commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
    },
    onError: () => toast.error("Failed to delete comment"),
  })
}

export interface KanbanColumn {
  id: string
  label: string
  color: string
  position: number
}

export function useUpdateKanbanColumns(projectId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (columns: KanbanColumn[]) =>
      apiClient.updateProjectKanbanColumns(projectId, columns),
    onMutate: async (columns) => {
      // Optimistic update on the project cache
      await queryClient.cancelQueries({ queryKey: ["project", projectId] })
      const previous = queryClient.getQueryData(["project", projectId])
      queryClient.setQueryData(["project", projectId], (old: any) =>
        old ? { ...old, kanbanColumns: columns } : old,
      )
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous)
        queryClient.setQueryData(["project", projectId], ctx.previous)
      toast.error("Failed to save columns")
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["project", projectId] })
    },
  })
}
