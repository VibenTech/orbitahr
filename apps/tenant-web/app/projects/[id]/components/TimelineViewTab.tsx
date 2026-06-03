"use client"

import { useMemo } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Calendar, Clock, GitCommit, ListTodo } from "lucide-react"

interface ApiTask {
  id: string
  title: string
  status: string
  priority: string
  dueDate?: string
}

interface TimelineViewTabProps {
  tasks: ApiTask[]
}

export function TimelineViewTab({ tasks }: TimelineViewTabProps) {
  // Generate list of days (next 14 days starting from today)
  const timelineDays = useMemo(() => {
    const days = []
    const start = new Date()
    for (let i = -2; i < 12; i++) {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      days.push(d)
    }
    return days
  }, [])

  // Position tasks on the grid
  const formattedTasks = useMemo(() => {
    return tasks.map((task, idx) => {
      let offsetDays = (idx % 4) + 1
      let spanDays = (idx % 3) + 2

      // If dueDate is present, attempt to align roughly
      if (task.dueDate) {
        try {
          const due = new Date(task.dueDate)
          const today = new Date()
          const diffTime = due.getTime() - today.getTime()
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
          if (diffDays >= -2 && diffDays <= 12) {
            offsetDays = diffDays + 2
            spanDays = Math.max(1, 4 - (idx % 3))
          }
        } catch {}
      }

      return {
        ...task,
        offset: Math.min(Math.max(0, offsetDays), 10),
        span: Math.min(spanDays, 4),
      }
    })
  }, [tasks])

  return (
    <Card className="border border-border/60 bg-white/40 dark:bg-zinc-950/20 backdrop-blur-sm shadow-sm overflow-hidden">
      <CardContent className="p-4 overflow-x-auto scrollbar-thin">
        <div className="min-w-[700px] select-none">
          {/* Header Row: Days */}
          <div className="grid grid-cols-16 border-b border-border/40 pb-2 text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-4">
            <div className="col-span-4 flex items-center gap-1.5"><ListTodo className="h-3.5 w-3.5" /> Task Label</div>
            {timelineDays.map((day, idx) => (
              <div key={idx} className="col-span-1 text-center flex flex-col items-center">
                <span>{day.toLocaleDateString("en-US", { weekday: "narrow" })}</span>
                <span className="text-foreground font-semibold mt-0.5">{day.getDate()}</span>
              </div>
            ))}
          </div>

          {/* Task Timeline Rows */}
          <div className="space-y-3">
            {formattedTasks.map((task, idx) => {
              // Priority colors
              const priorityColors: Record<string, string> = {
                URGENT: "from-red-500 to-rose-600",
                HIGH: "from-orange-500 to-amber-500",
                MEDIUM: "from-blue-500 to-indigo-500",
                LOW: "from-zinc-400 to-zinc-500",
              }
              const colorClass = priorityColors[task.priority] || "from-indigo-500 to-purple-500"

              return (
                <div key={task.id} className="grid grid-cols-16 items-center text-xs h-9">
                  {/* Task Name */}
                  <div className="col-span-4 pr-4 truncate font-medium text-foreground" title={task.title}>
                    {task.title}
                  </div>

                  {/* Visual Timeline Bar */}
                  <div className="col-span-12 relative h-full w-full bg-muted/10 dark:bg-zinc-900/10 rounded-lg flex items-center border border-border/30">
                    <div 
                      className={`absolute h-6 rounded-md bg-gradient-to-r ${colorClass} text-white font-medium text-[10px] px-2 flex items-center truncate shadow-sm transition-all hover:scale-[1.02] cursor-pointer`}
                      style={{ 
                        left: `${(task.offset / 12) * 100}%`, 
                        width: `${(task.span / 12) * 100}%` 
                      }}
                    >
                      <span className="truncate">{task.status}</span>
                    </div>

                    {/* Dependency connectors visualization mockup */}
                    {idx > 0 && idx % 2 === 0 && (
                      <div 
                        className="absolute h-0.5 border-t border-dashed border-indigo-400/50" 
                        style={{
                          left: `${((task.offset - 2) / 12) * 100}%`,
                          width: `12%`,
                          top: "-4px"
                        }}
                      >
                        <span className="absolute -top-1 left-1/2 w-2 h-2 rounded-full bg-indigo-400 animate-ping" />
                      </div>
                    )}
                  </div>
                </div>
              )
            })}

            {tasks.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-xs italic">
                No tasks available for timeline mapping.
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
