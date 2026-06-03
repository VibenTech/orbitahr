"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

interface ApiTask {
  id: string
  title: string
  status: string
  priority: string
  dueDate?: string
}

interface CalendarTabProps {
  tasks: ApiTask[]
}

const PRIORITY_COLOR: Record<string, string> = {
  LOW: "bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-400 border border-green-200/50 dark:border-green-800/30",
  MEDIUM: "bg-yellow-50 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-400 border border-yellow-200/50 dark:border-yellow-800/30",
  HIGH: "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200/50 dark:border-red-800/30",
  URGENT: "bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-400 border border-purple-200/50 dark:border-purple-800/30",
}

export function CalendarTab({ tasks }: CalendarTabProps) {
  const { t } = useTranslation()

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
                  className={`min-h-[90px] border-r border-b border-border p-1.5 ${
                    !day ? "bg-muted/30" : "bg-card hover:bg-muted/20"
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
                      <div className="space-y-0.5">
                        {dayTasks.slice(0, 3).map((task) => (
                          <div
                            key={task.id}
                            className={`text-[10px] px-1.5 py-0.5 rounded truncate font-medium ${PRIORITY_COLOR[task.priority]}`}
                            title={task.title}
                          >
                            {task.title}
                          </div>
                        ))}
                        {dayTasks.length > 3 && (
                          <div className="text-[10px] text-muted-foreground px-1">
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
                <Badge key={task.id} variant="outline" className="text-xs bg-muted/40 text-foreground border-border">
                  {task.title}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
