"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, ChevronLeft, ChevronRight, ListTodo } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { TaskPriorityConfig, useDeleteTask } from "@/lib/hooks/use-tasks"
import { TaskDetailModal } from "./TaskDetailModal"

interface ApiTask {
  id: string
  title: string
  status: string
  priority: string
  dueDate?: string
  users?: { user: { id: string; firstName: string; lastName: string } }[]
  subtasks?: any[]
  comments?: any[]
  description?: string | null
  version: number
  lockedForBilling: boolean
  requiresManagerApproval: boolean
  createdAt?: string
}

interface CalendarTabProps {
  tasks: ApiTask[]
  projectId: string
  availableAssignees: { id: string; name: string }[]
  availableStatuses: { id: string; label: string; color: string }[]
  taskPriorities: TaskPriorityConfig[]
}

const COLOR_MAP: Record<string, string> = {
  gray: "#6B7280", blue: "#3b82f6", green: "#4CAF50", yellow: "#D4A843",
  orange: "#f97316", red: "#ef4444", purple: "#8B8FC7", pink: "#ec4899",
}

export function CalendarTab({
  tasks,
  projectId,
  availableAssignees = [],
  availableStatuses = [],
  taskPriorities = [],
}: CalendarTabProps) {
  const { t } = useTranslation()
  const deleteTask = useDeleteTask(projectId)
  const [selectedTask, setSelectedTask] = useState<ApiTask | null>(null)

  const DAYS = [
    t("common.sun", "Sun"),
    t("common.mon", "Mon"),
    t("common.tue", "Tue"),
    t("common.wed", "Wed"),
    t("common.thu", "Thu"),
    t("common.fri", "Fri"),
    t("common.sat", "Sat")
  ]

  const MONTHS = [
    t("months.1", "January"),
    t("months.2", "February"),
    t("months.3", "March"),
    t("months.4", "April"),
    t("months.5", "May"),
    t("months.6", "June"),
    t("months.7", "July"),
    t("months.8", "August"),
    t("months.9", "September"),
    t("months.10", "October"),
    t("months.11", "November"),
    t("months.12", "December"),
  ]

  const today = new Date()
  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1))

  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()

  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1))
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1))

  // Map tasks by due date (YYYY-MM-DD)
  const tasksByDate: Record<string, ApiTask[]> = {}
  for (const task of tasks) {
    if (!task.dueDate) continue
    const key = task.dueDate.slice(0, 10)
    if (!tasksByDate[key]) tasksByDate[key] = []
    tasksByDate[key].push(task)
  }

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  // Pad to full weeks
  while (cells.length % 7 !== 0) cells.push(null)

  const isToday = (day: number) =>
    day === today.getDate() && month === today.getMonth() && year === today.getFullYear()

  const dateKey = (day: number) =>
    `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`

  // Tasks with no due date
  const noDueDateTasks = tasks.filter((t) => !t.dueDate)

  const getLeftBorderColor = (priority: string) => {
    if (taskPriorities.length > 0) {
      const match = taskPriorities.find((p) => p.id.toUpperCase() === priority.toUpperCase())
      if (match) {
        return COLOR_MAP[match.color] ?? (match.color.startsWith("#") ? match.color : "#3b82f6")
      }
    }
    switch (priority.toUpperCase()) {
      case "LOW": return "#10b981"
      case "MEDIUM": return "#f59e0b"
      case "HIGH": return "#f97316"
      case "URGENT": return "#ef4444"
      default: return "#3b82f6"
    }
  }

  return (
    <div className="space-y-6">
      <Card className="bg-card border border-border rounded-xl shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-foreground">
              <Calendar className="w-5 h-5 text-primary" aria-hidden />
              <span className="sr-only">{t("projects.components.calendar.title")}</span>
              {MONTHS[month]} {year}
            </CardTitle>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={prevMonth} aria-label={t("common.previous", "Previous month")}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => setViewDate(new Date(today.getFullYear(), today.getMonth(), 1))}>
                {t("common.today", "Today")}
              </Button>
              <Button variant="outline" size="sm" onClick={nextMonth} aria-label={t("common.next", "Next month")}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* Day headers */}
          <div className="grid grid-cols-7 mb-2">
            {DAYS.map((d) => (
              <div key={d} className="text-center text-xs font-semibold text-muted-foreground py-2">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 border-l border-t border-border">
            {cells.map((day, idx) => {
              const key = day ? dateKey(day) : ""
              const dayTasks = day ? (tasksByDate[key] ?? []) : []
              return (
                <div
                  key={idx}
                  className={`min-h-[105px] border-r border-b border-border p-1.5 flex flex-col justify-between ${
                    !day ? "bg-muted/30" : "bg-card hover:bg-muted/10"
                  }`}
                >
                  {day && (
                    <>
                      <div
                        className={`w-6 h-6 flex items-center justify-center text-xs font-medium rounded-full mb-1 ${
                          isToday(day)
                            ? "bg-primary text-primary-foreground font-bold"
                            : "text-foreground"
                        }`}
                      >
                        {day}
                      </div>
                      <div className="space-y-1 flex-1 flex flex-col justify-start">
                        {dayTasks.slice(0, 3).map((task) => {
                          const assignees = task.users?.length
                            ? task.users.map((u: any) => ({
                                id: u.user.id,
                                name: `${u.user.firstName} ${u.user.lastName}`.trim(),
                                initials: `${u.user.firstName[0] ?? ""}${u.user.lastName[0] ?? ""}`.toUpperCase(),
                              }))
                            : []
                          
                          const subtasksCount = task.subtasks?.length ?? 0
                          const completedSubtasksCount = task.subtasks?.filter((s: any) => s.completed).length ?? 0

                          return (
                            <div
                              key={task.id}
                              onClick={() => setSelectedTask(task)}
                              style={{ borderLeftColor: getLeftBorderColor(task.priority) }}
                              className="border-l-[3px] border-y border-r border-border bg-card/60 hover:bg-muted/50 text-[10.5px] px-1.5 py-0.5 rounded cursor-pointer transition-all hover:translate-x-0.5 font-medium flex items-center justify-between gap-1 shadow-sm h-6 min-w-0"
                              title={task.title}
                            >
                              <span className="truncate flex-1 text-foreground font-medium">{task.title}</span>
                              
                              {subtasksCount > 0 && (
                                <span className="flex items-center gap-0.5 text-[8.5px] text-muted-foreground shrink-0" title="Subtasks">
                                  <ListTodo className="w-2.5 h-2.5" />
                                  <span>{completedSubtasksCount}/{subtasksCount}</span>
                                </span>
                              )}

                              {assignees.length > 0 && (
                                <div className="flex items-center -space-x-1 ml-1 shrink-0">
                                  {assignees.slice(0, 2).map((a: any) => (
                                    <div
                                      key={a.id}
                                      title={a.name}
                                      className="w-4 h-4 rounded-full border border-background bg-primary text-[6.5px] font-extrabold text-primary-foreground flex items-center justify-center shrink-0"
                                    >
                                      {a.initials}
                                    </div>
                                  ))}
                                  {assignees.length > 2 && (
                                    <div
                                      title={`${assignees.length - 2} more`}
                                      className="w-4 h-4 rounded-full border border-background bg-muted text-muted-foreground text-[6.5px] font-extrabold flex items-center justify-center shrink-0"
                                    >
                                      +{assignees.length - 2}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )
                        })}
                        {dayTasks.length > 3 && (
                          <div className="text-[9.5px] text-muted-foreground px-1 py-0.5">
                            {t("common.more_count", "+{{count}} more", { count: dayTasks.length - 3 })}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Tasks without due dates */}
      {noDueDateTasks.length > 0 && (
        <Card className="bg-card border border-border rounded-xl shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              {t("projects.components.calendar.no_due", { count: noDueDateTasks.length })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {noDueDateTasks.map((task) => (
                <Badge
                  key={task.id}
                  variant="outline"
                  className="text-xs bg-muted/40 text-foreground border-border hover:bg-muted cursor-pointer transition-colors"
                  onClick={() => setSelectedTask(task)}
                >
                  {task.title}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask as any}
          isOpen={!!selectedTask}
          onClose={() => setSelectedTask(null)}
          projectId={projectId}
          availableAssignees={availableAssignees}
          availableStatuses={availableStatuses.map((s) => ({ id: s.id, label: s.label }))}
          taskPriorities={taskPriorities}
          onDelete={(taskId) => {
            deleteTask.mutate(taskId)
            setSelectedTask(null)
          }}
        />
      )}
    </div>
  )
}
