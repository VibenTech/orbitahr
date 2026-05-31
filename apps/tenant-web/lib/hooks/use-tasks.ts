"use client"

import { apiClient } from "@/lib/api"
import { useIsAuthenticated } from "@/lib/stores/auth-store"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

export const taskKeys = {
  all: ["tasks"] as const,
  byProject: (projectId: string) => [...taskKeys.all, "project", projectId] as const,
  detail: (taskId: string) => [...taskKeys.all, "detail", taskId] as const,
}

// ── Queries ──────────────────────────────────────────────────────────────────

export function useProjectTasks(projectId: string) {
  const { t } = useTranslation()
  return useQuery({
    queryKey: taskKeys.byProject(projectId),
    queryFn: async () => {
      const res = await apiClient.getTasksByProject(projectId)
      if (!res.success) throw new Error(res.message || t('tasks.toast.fetchTasksError', 'Failed to fetch tasks'))
      return (res.data as any[]) ?? []
    },
    enabled: !!projectId,
    staleTime: 30 * 1000, // 30s — SSE keeps it fresh
  })
}

// ── SSE real-time hook ───────────────────────────────────────────────────────

export function useTaskStream(projectId: string) {
  const queryClient = useQueryClient()
  const isAuthenticated = useIsAuthenticated()
  const esRef = useRef<EventSource | null>(null)

  useEffect(() => {
    if (!projectId || !isAuthenticated) return

    // Same-origin SSE through the BFF proxy. The browser sends the httpOnly
    // auth_token cookie automatically; the proxy injects Authorization +
    // X-Tenant-Slug headers before streaming from tenant-api.
    const url = `/api/tasks/project/${projectId}/stream`

    const es = new EventSource(url, { withCredentials: true })
    esRef.current = es

    const invalidate = () =>
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })

    const invalidateProject = () =>
      queryClient.invalidateQueries({ queryKey: ["project", projectId] })

    // Invalidate the projects list so task completion counts refresh on space cards
    const invalidateProjectsList = () =>
      queryClient.invalidateQueries({ queryKey: ["projects"] })

    es.addEventListener("task_created", () => { invalidate(); invalidateProjectsList() })
    es.addEventListener("task_updated", () => { invalidate(); invalidateProjectsList() })
    es.addEventListener("task_deleted", () => { invalidate(); invalidateProjectsList() })
    es.addEventListener("comment_added", invalidate)
    es.addEventListener("project_updated", invalidateProject)
    es.addEventListener("columns_updated", () => {
      invalidate()
      invalidateProject()
    })
    es.addEventListener("priorities_updated", invalidateProject)

    es.onerror = () => {
      // EventSource auto-reconnects; nothing to do
    }

    return () => {
      es.close()
      esRef.current = null
    }
  }, [projectId, isAuthenticated, queryClient])
}

// ── Mutations ────────────────────────────────────────────────────────────────

export function useCreateTask(projectId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    mutationFn: (data: {
      title: string
      description?: string
      status?: string
      priority?: string
      dueDate?: string
      assignedUserIds?: string[]
      tags?: string[]
      estimatedHours?: number | null
      actualHours?: number | null
    }) => apiClient.createTask({ ...data, projectId }),
    onSuccess: (res) => {
      if (!res.success) throw new Error(res.message)
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
      toast.success(t('tasks.toast.createTaskSuccess', 'Task created'))
    },
    onError: (err: Error) => toast.error(err.message || t('tasks.toast.createTaskError', 'Failed to create task')),
  })
}

export function useUpdateTask(projectId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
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
        tags?: string[]
        subtasks?: any[]
        estimatedHours?: number | null
        actualHours?: number | null
        version?: number
        lockedForBilling?: boolean
        requiresManagerApproval?: boolean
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
    onError: (err: any, _vars, ctx) => {
      if (ctx?.previous)
        queryClient.setQueryData(taskKeys.byProject(projectId), ctx.previous)
      
      // Handle Conflict (409)
      if (err?.status === 409 || err?.response?.status === 409) {
        toast.error(t('tasks.toast.conflictError', 'Conflict: This task was updated by someone else. Please refresh.'), {
          duration: 5000,
        })
      } else {
        toast.error(err?.message || t('tasks.toast.updateTaskError', 'Failed to update task'))
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
    },
  })
}

export function useBulkMoveTasks(projectId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    mutationFn: (data: { ids: string[]; targetProjectId: string }) =>
      apiClient.request<any>('/api/tasks/bulk/move', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: (res) => {
      if (!res.success) throw new Error(res.message)
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success(res.message || t('tasks.toast.bulkMoveSuccess', 'Tasks moved successfully'))
    },
    onError: (err: Error) => toast.error(err.message || t('tasks.toast.bulkMoveError', 'Failed to move tasks')),
  })
}

export function useDeleteTask(projectId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    mutationFn: (taskId: string) => apiClient.deleteTask(taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
      toast.success(t('tasks.toast.deleteTaskSuccess', 'Task deleted'))
    },
    onError: () => toast.error(t('tasks.toast.deleteTaskError', 'Failed to delete task')),
  })
}

export function useAddComment(projectId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    mutationFn: ({ taskId, content }: { taskId: string; content: string }) =>
      apiClient.addTaskComment(taskId, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
    },
    onError: () => toast.error(t('tasks.toast.addCommentError', 'Failed to add comment')),
  })
}

export function useDeleteComment(projectId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    mutationFn: ({ taskId, commentId }: { taskId: string; commentId: string }) =>
      apiClient.deleteTaskComment(taskId, commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.byProject(projectId) })
    },
    onError: () => toast.error(t('tasks.toast.deleteCommentError', 'Failed to delete comment')),
  })
}

export interface KanbanColumn {
  id: string
  label: string
  color: string
  position: number
}

export interface TaskPriorityConfig {
  id: string
  label: string
  color: string
  position: number
}

export function useUpdateKanbanColumns(projectId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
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
      toast.error(t('tasks.toast.saveColumnsError', 'Failed to save columns'))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["project", projectId] })
    },
  })
}

export function useUpdateTaskPriorities(projectId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    mutationFn: (priorities: TaskPriorityConfig[]) =>
      apiClient.updateProjectTaskPriorities(projectId, priorities),
    onMutate: async (priorities) => {
      await queryClient.cancelQueries({ queryKey: ["project", projectId] })
      const previous = queryClient.getQueryData(["project", projectId])
      queryClient.setQueryData(["project", projectId], (old: any) =>
        old ? { ...old, taskPriorities: priorities } : old,
      )
      return { previous }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous)
        queryClient.setQueryData(["project", projectId], ctx.previous)
      toast.error(t('tasks.toast.savePrioritiesError', 'Failed to save priorities'))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["project", projectId] })
    },
  })
}
